import fs from 'fs';
import path from 'path';
import {
  initDB,
  listResumes as dbList,
  getResume as dbGet,
  createResume as dbCreate,
  renameResume as dbRename,
  deleteResume as dbDelete,
  touchResume as dbTouch,
  getResumePaths,
} from '../db';
import type { ChatMessage, ContentBundle, DataStore, FileKey, ResumeRecord } from './types';

// Solo (self-host) storage: everything lives on disk under resumes/<id>/. Record
// bookkeeping is delegated to lib/db.ts; this class owns file content + chat history.
export class FilesystemDataStore implements DataStore {
  // ── Records (delegate to db.ts) ──
  async listResumes(): Promise<ResumeRecord[]> { return dbList(); }
  async getResume(id: string): Promise<ResumeRecord | undefined> { initDB(); return dbGet(id); }
  async createResume(name: string, template?: string): Promise<ResumeRecord> { return dbCreate(name, template); }
  async renameResume(id: string, name: string): Promise<void> { dbRename(id, name); }
  async deleteResume(id: string): Promise<void> { dbDelete(id); }
  async touchResume(id: string): Promise<void> { dbTouch(id); }

  // ── Content ──
  private pathFor(id: string, file: FileKey): string {
    const p = getResumePaths(id);
    return file === 'content' ? p.md : file === 'css' ? p.css : p.settings;
  }

  async getContent(id: string, file: FileKey): Promise<string> {
    const fp = this.pathFor(id, file);
    return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
  }

  async setContent(id: string, file: FileKey, value: string): Promise<void> {
    const fp = this.pathFor(id, file);
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, value, 'utf8');
    dbTouch(id);
  }

  async getBundle(id: string): Promise<ContentBundle> {
    const [content, css, settings] = await Promise.all([
      this.getContent(id, 'content'),
      this.getContent(id, 'css'),
      this.getContent(id, 'settings'),
    ]);
    return { content, css, settings };
  }

  // ── Chat history ──
  private historyPath(id: string): string {
    return path.join(getResumePaths(id).dir, 'chat.json');
  }

  async loadHistory(id: string): Promise<ChatMessage[]> {
    try {
      const fp = this.historyPath(id);
      if (!fs.existsSync(fp)) return [];
      return JSON.parse(fs.readFileSync(fp, 'utf8'));
    } catch {
      return [];
    }
  }

  async saveHistory(id: string, messages: ChatMessage[]): Promise<void> {
    fs.writeFileSync(this.historyPath(id), JSON.stringify(messages, null, 2), 'utf8');
  }

  async clearHistory(id: string): Promise<void> {
    const fp = this.historyPath(id);
    if (fs.existsSync(fp)) fs.rmSync(fp);
  }
}
