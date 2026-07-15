import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Two products, one codebase. Solo = self-host, filesystem storage, single user,
// no auth. Hosted = multi-user, Google sign-in (Auth.js) + per-user Postgres.
// Both are bring-your-own-key: the AI provider key is always the user's own.
export type AppMode = 'solo' | 'hosted';

export const APP_MODE: AppMode = process.env.APP_MODE === 'hosted' ? 'hosted' : 'solo';

// Directory for local app state that must NOT be committed (encrypted keys, etc.).
export const DATA_DIR = path.join(process.cwd(), '.data');

function ensureDataDir(): string {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  return DATA_DIR;
}

/**
 * Secret used to derive the AES key that encrypts stored API keys (solo mode).
 *
 * Priority:
 *  1. APP_SECRET env var (recommended for real deploys).
 *  2. A random secret generated once and persisted to .data/machine.secret.
 *
 * This is machine/instance-local — copying config.json to another machine without
 * the matching secret will not decrypt the stored key. That is intentional.
 */
export function getMachineSecret(): string {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;

  const secretPath = path.join(ensureDataDir(), 'machine.secret');
  try {
    if (fs.existsSync(secretPath)) return fs.readFileSync(secretPath, 'utf8').trim();
  } catch {
    /* fall through to regenerate */
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, secret, { mode: 0o600 });
  return secret;
}

// Bind the derived key to this host so a leaked config.json is useless elsewhere.
export function machineBinding(): string {
  return `${os.hostname()}:${os.platform()}`;
}
