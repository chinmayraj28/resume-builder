import fs from 'fs';
import path from 'path';

export const TEMPLATES_DIR = path.join(process.cwd(), 'templates');

export interface Template {
  id: string;
  name: string;
  description: string;
}

// Ordered as shown in the "New Resume" picker. Each id maps to templates/<id>/.
export const TEMPLATES: Template[] = [
  { id: 'classic', name: 'Classic', description: 'Academic serif (Computer Modern). Dense and traditional.' },
  { id: 'modern',  name: 'Modern',  description: 'Clean Inter sans-serif with a blue accent. Spacious.' },
  { id: 'minimal', name: 'Minimal', description: 'Understated Garamond serif. No rules, lots of whitespace.' },
  { id: 'blank',   name: 'Blank',   description: 'A bare structure to build from scratch.' },
];

export const DEFAULT_TEMPLATE = 'classic';

export function isTemplate(id: string): boolean {
  return TEMPLATES.some((t) => t.id === id);
}

export function templateDir(id: string): string {
  return path.join(TEMPLATES_DIR, isTemplate(id) ? id : DEFAULT_TEMPLATE);
}

// Read a template's seed files from disk (templates/ is a bundled read-only asset,
// so this works for both the filesystem and database stores).
export function readTemplateFiles(template: string = DEFAULT_TEMPLATE): {
  content: string;
  css: string;
  settings: string;
} {
  const dir = templateDir(template);
  const read = (file: string) => {
    const fp = path.join(dir, file);
    return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
  };
  return { content: read('resume.md'), css: read('resume.css'), settings: read('settings.css') };
}
