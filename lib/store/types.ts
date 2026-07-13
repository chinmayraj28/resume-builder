// Storage seam. Solo = filesystem (resumes/<id>/*, resumes.json). SaaS = Postgres
// + Blob scoped by userId (added later). Every method is async so a network-backed
// impl is a drop-in — nothing in the app assumes synchronous disk access.

export type FileKey = 'content' | 'css' | 'settings';

export interface ResumeRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  ts: number;
}

export interface ContentBundle {
  content: string;
  css: string;
  settings: string;
}

export interface DataStore {
  // ── Resume records ──
  listResumes(): Promise<ResumeRecord[]>;
  getResume(id: string): Promise<ResumeRecord | undefined>;
  createResume(name: string, template?: string): Promise<ResumeRecord>;
  renameResume(id: string, name: string): Promise<void>;
  deleteResume(id: string): Promise<void>;
  touchResume(id: string): Promise<void>;

  // ── File content (resume.md / resume.css / settings.css) ──
  getContent(id: string, file: FileKey): Promise<string>;
  setContent(id: string, file: FileKey, value: string): Promise<void>; // also touches updatedAt
  getBundle(id: string): Promise<ContentBundle>;

  // ── Chat history ──
  loadHistory(id: string): Promise<ChatMessage[]>;
  saveHistory(id: string, messages: ChatMessage[]): Promise<void>;
  clearHistory(id: string): Promise<void>;
}
