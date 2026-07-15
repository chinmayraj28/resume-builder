import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db/client';
import { resumes } from '../db/schema';
import { getCurrentUserId } from '../auth';
import { readTemplateFiles } from '../templates';
import { DEFAULT_TEMPLATE } from '../templates';
import type { ChatMessage, ContentBundle, DataStore, FileKey, ResumeRecord } from './types';

const COL = {
  content: 'contentMd',
  css: 'contentCss',
  settings: 'contentSettings',
} as const;

type Row = typeof resumes.$inferSelect;

function toRecord(r: Row): ResumeRecord {
  return { id: r.id, name: r.name, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() };
}

// SaaS storage: Neon Postgres, every row scoped by the authenticated Clerk userId.
// A user can only ever read or write their own resumes — the userId is taken from
// the session, never from the client, so there is no cross-tenant access path.
export class PostgresDataStore implements DataStore {
  private async uid(): Promise<string> {
    return getCurrentUserId();
  }

  // Fetch a row the current user owns, or undefined.
  private async ownedRow(id: string): Promise<Row | undefined> {
    const db = getDb();
    const userId = await this.uid();
    const rows = await db.select().from(resumes).where(and(eq(resumes.id, id), eq(resumes.userId, userId))).limit(1);
    return rows[0];
  }

  // ── Records ──
  async listResumes(): Promise<ResumeRecord[]> {
    const db = getDb();
    const userId = await this.uid();
    const rows = await db.select().from(resumes).where(eq(resumes.userId, userId)).orderBy(desc(resumes.updatedAt));
    return rows.map(toRecord);
  }

  async getResume(id: string): Promise<ResumeRecord | undefined> {
    const row = await this.ownedRow(id);
    return row ? toRecord(row) : undefined;
  }

  async createResume(name: string, template: string = DEFAULT_TEMPLATE): Promise<ResumeRecord> {
    const db = getDb();
    const userId = await this.uid();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'resume';
    const id = `${slug}-${Date.now()}`;
    const seed = readTemplateFiles(template);
    const [row] = await db
      .insert(resumes)
      .values({
        id,
        userId,
        name,
        contentMd: seed.content,
        contentCss: seed.css,
        contentSettings: seed.settings,
        chat: [],
      })
      .returning();
    return toRecord(row);
  }

  async renameResume(id: string, name: string): Promise<void> {
    const db = getDb();
    const userId = await this.uid();
    await db.update(resumes).set({ name, updatedAt: new Date() }).where(and(eq(resumes.id, id), eq(resumes.userId, userId)));
  }

  async deleteResume(id: string): Promise<void> {
    const db = getDb();
    const userId = await this.uid();
    await db.delete(resumes).where(and(eq(resumes.id, id), eq(resumes.userId, userId)));
  }

  async touchResume(id: string): Promise<void> {
    const db = getDb();
    const userId = await this.uid();
    await db.update(resumes).set({ updatedAt: new Date() }).where(and(eq(resumes.id, id), eq(resumes.userId, userId)));
  }

  // ── Content ──
  async getContent(id: string, file: FileKey): Promise<string> {
    const row = await this.ownedRow(id);
    return row ? (row[COL[file]] as string) : '';
  }

  async setContent(id: string, file: FileKey, value: string): Promise<void> {
    const db = getDb();
    const userId = await this.uid();
    await db
      .update(resumes)
      .set({ [COL[file]]: value, updatedAt: new Date() })
      .where(and(eq(resumes.id, id), eq(resumes.userId, userId)));
  }

  async getBundle(id: string): Promise<ContentBundle> {
    const row = await this.ownedRow(id);
    return {
      content: row?.contentMd ?? '',
      css: row?.contentCss ?? '',
      settings: row?.contentSettings ?? '',
    };
  }

  // ── Chat history ──
  async loadHistory(id: string): Promise<ChatMessage[]> {
    const row = await this.ownedRow(id);
    return row?.chat ?? [];
  }

  async saveHistory(id: string, messages: ChatMessage[]): Promise<void> {
    const db = getDb();
    const userId = await this.uid();
    await db.update(resumes).set({ chat: messages }).where(and(eq(resumes.id, id), eq(resumes.userId, userId)));
  }

  async clearHistory(id: string): Promise<void> {
    await this.saveHistory(id, []);
  }
}
