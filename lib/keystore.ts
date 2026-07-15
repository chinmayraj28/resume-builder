import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { APP_MODE, DATA_DIR, getMachineSecret, machineBinding } from './config';
import type { ModelConfig, ProviderId } from './ai/providers';
import { defaultModelFor, isProviderId } from './ai/providers';

// What the UI is allowed to see. NEVER the raw key.
export interface KeyStatus {
  configured: boolean;
  provider?: ProviderId;
  model?: string;
  last4?: string;
}

// Full credential — server-only. Returned by getCredential(), never serialized to a client.
export type Credential = ModelConfig;

// Swappable storage seam. Solo = encrypted file. Hosted = encrypted per-user DB row.
export interface KeyStore {
  getStatus(): Promise<KeyStatus>;
  getCredential(): Promise<Credential | null>;
  save(provider: ProviderId, apiKey: string, model?: string): Promise<KeyStatus>;
  clear(): Promise<void>;
}

// ── AES-256-GCM at rest ──────────────────────────────────────────────────────
// Solo key = HKDF(machineSecret, salt=machineBinding) — bound to this host, so a
// leaked config.json is useless elsewhere.
function deriveSoloKey(): Buffer {
  return crypto.hkdfSync('sha256', getMachineSecret(), Buffer.from(machineBinding()), Buffer.from('resume-builder:keystore'), 32) as unknown as Buffer;
}

// Hosted key = HKDF(APP_SECRET, fixed salt) — NOT machine-bound, because any
// serverless instance must be able to decrypt. APP_SECRET is mandatory in hosted
// mode and should be a KMS-managed 32+ byte secret.
function deriveHostedKey(): Buffer {
  const master = process.env.APP_SECRET;
  if (!master) throw new Error('APP_SECRET is required for APP_MODE=hosted (master encryption secret).');
  return crypto.hkdfSync('sha256', master, Buffer.from('resume-builder:hosted'), Buffer.from('resume-builder:keystore'), 32) as unknown as Buffer;
}

function encrypt(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join('.');
}

function decrypt(blob: string, key: Buffer): string {
  const [ivB64, tagB64, dataB64] = blob.split('.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
}

// ── Solo (self-host) implementation: single encrypted config file ────────────
interface StoredConfig {
  provider: ProviderId;
  model: string;
  keyEnc: string; // encrypt(apiKey)
  last4: string;
}

const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

class SoloFileKeyStore implements KeyStore {
  private read(): StoredConfig | null {
    try {
      if (!fs.existsSync(CONFIG_PATH)) return null;
      const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      if (!isProviderId(raw?.provider) || typeof raw?.keyEnc !== 'string') return null;
      return raw as StoredConfig;
    } catch {
      return null;
    }
  }

  async getStatus(): Promise<KeyStatus> {
    const c = this.read();
    if (!c) return { configured: false };
    return { configured: true, provider: c.provider, model: c.model, last4: c.last4 };
  }

  async getCredential(): Promise<Credential | null> {
    const c = this.read();
    if (!c) return null;
    try {
      return { provider: c.provider, model: c.model, apiKey: decrypt(c.keyEnc, deriveSoloKey()) };
    } catch {
      // Wrong machine secret / corrupted blob — treat as unconfigured, never crash with key material.
      return null;
    }
  }

  async save(provider: ProviderId, apiKey: string, model?: string): Promise<KeyStatus> {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const cfg: StoredConfig = {
      provider,
      model: model || defaultModelFor(provider),
      keyEnc: encrypt(apiKey, deriveSoloKey()),
      last4: apiKey.slice(-4),
    };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
    return { configured: true, provider: cfg.provider, model: cfg.model, last4: cfg.last4 };
  }

  async clear(): Promise<void> {
    if (fs.existsSync(CONFIG_PATH)) fs.rmSync(CONFIG_PATH);
  }
}

// ── Hosted implementation: encrypted per-user row in Postgres ────────────────
// Keyed by the authenticated user id (from the session, never the client). The
// raw key is decrypted only server-side to make provider calls; never to the UI.
class PostgresKeyStore implements KeyStore {
  private async row() {
    const { getDb } = await import('./db/client');
    const { apiKeys } = await import('./db/schema');
    const { eq } = await import('drizzle-orm');
    const { getCurrentUserId } = await import('./auth');
    const userId = await getCurrentUserId();
    const rows = await getDb().select().from(apiKeys).where(eq(apiKeys.userId, userId)).limit(1);
    return { userId, row: rows[0], apiKeys };
  }

  async getStatus(): Promise<KeyStatus> {
    const { row } = await this.row();
    if (!row || !isProviderId(row.provider)) return { configured: false };
    return { configured: true, provider: row.provider, model: row.model, last4: row.last4 };
  }

  async getCredential(): Promise<Credential | null> {
    const { row } = await this.row();
    if (!row || !isProviderId(row.provider)) return null;
    try {
      return { provider: row.provider, model: row.model, apiKey: decrypt(row.keyEnc, deriveHostedKey()) };
    } catch {
      return null;
    }
  }

  async save(provider: ProviderId, apiKey: string, model?: string): Promise<KeyStatus> {
    const { getDb } = await import('./db/client');
    const { apiKeys } = await import('./db/schema');
    const { getCurrentUserId } = await import('./auth');
    const userId = await getCurrentUserId();
    const record = {
      userId,
      provider,
      model: model || defaultModelFor(provider),
      keyEnc: encrypt(apiKey, deriveHostedKey()),
      last4: apiKey.slice(-4),
      updatedAt: new Date(),
    };
    await getDb()
      .insert(apiKeys)
      .values(record)
      .onConflictDoUpdate({ target: apiKeys.userId, set: record });
    return { configured: true, provider: record.provider, model: record.model, last4: record.last4 };
  }

  async clear(): Promise<void> {
    const { getDb } = await import('./db/client');
    const { apiKeys } = await import('./db/schema');
    const { eq } = await import('drizzle-orm');
    const { getCurrentUserId } = await import('./auth');
    const userId = await getCurrentUserId();
    await getDb().delete(apiKeys).where(eq(apiKeys.userId, userId));
  }
}

let store: KeyStore | null = null;

export function getKeyStore(): KeyStore {
  if (store) return store;
  store = APP_MODE === 'hosted' ? new PostgresKeyStore() : new SoloFileKeyStore();
  return store;
}
