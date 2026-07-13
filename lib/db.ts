import fs from 'fs';
import path from 'path';
import { templateDir, DEFAULT_TEMPLATE } from './templates';

export const RESUMES_DIR = path.join(process.cwd(), 'resumes');
const DB_PATH = path.join(process.cwd(), 'resumes.json');

export interface ResumeRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

function readDB(): ResumeRecord[] {
  try {
    if (!fs.existsSync(DB_PATH)) return [];
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch { return []; }
}

function writeDB(records: ResumeRecord[]): void {
  fs.writeFileSync(DB_PATH, JSON.stringify(records, null, 2) + '\n', 'utf8');
}

// Ensure the default resume exists — migrates root-level files on first run
export function initDB(): void {
  fs.mkdirSync(RESUMES_DIR, { recursive: true });
  const records = readDB();
  if (records.find(r => r.id === 'default')) return;

  const defaultDir = path.join(RESUMES_DIR, 'default');
  fs.mkdirSync(defaultDir, { recursive: true });

  // Copy root-level files into resumes/default/
  for (const file of ['resume.md', 'resume.css', 'settings.css']) {
    const dest = path.join(defaultDir, file);
    if (fs.existsSync(dest)) continue;
    const src = path.join(process.cwd(), file);
    if (fs.existsSync(src)) fs.copyFileSync(src, dest);
  }

  records.unshift({ id: 'default', name: 'My Resume', createdAt: Date.now(), updatedAt: Date.now() });
  writeDB(records);
}

export function listResumes(): ResumeRecord[] {
  initDB();
  return readDB().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getResume(id: string): ResumeRecord | undefined {
  return readDB().find(r => r.id === id);
}

export function createResume(name: string, template: string = DEFAULT_TEMPLATE): ResumeRecord {
  initDB();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'resume';
  const id = `${slug}-${Date.now()}`;

  const dir = path.join(RESUMES_DIR, id);
  const srcDir = templateDir(template);
  fs.mkdirSync(dir, { recursive: true });

  for (const file of ['resume.md', 'resume.css', 'settings.css']) {
    const src = path.join(srcDir, file);
    const dest = path.join(dir, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, dest);
  }

  const record: ResumeRecord = { id, name, createdAt: Date.now(), updatedAt: Date.now() };
  const records = readDB();
  records.unshift(record);
  writeDB(records);
  return record;
}

export function renameResume(id: string, name: string): void {
  const records = readDB();
  const rec = records.find(r => r.id === id);
  if (!rec) throw new Error(`Resume "${id}" not found`);
  rec.name = name;
  rec.updatedAt = Date.now();
  writeDB(records);
}

export function deleteResume(id: string): void {
  if (id === 'default') throw new Error('Cannot delete the default resume');
  const dir = path.join(RESUMES_DIR, id);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  writeDB(readDB().filter(r => r.id !== id));
}

export function touchResume(id: string): void {
  const records = readDB();
  const rec = records.find(r => r.id === id);
  if (rec) { rec.updatedAt = Date.now(); writeDB(records); }
}

export function getResumePaths(id: string) {
  const dir = path.join(RESUMES_DIR, id);
  return {
    dir,
    md:       path.join(dir, 'resume.md'),
    css:      path.join(dir, 'resume.css'),
    settings: path.join(dir, 'settings.css'),
  };
}
