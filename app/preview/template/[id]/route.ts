import fs from 'fs';
import path from 'path';
import { renderResumeDoc } from '@/lib/render-resume';
import { templateDir, isTemplate } from '@/lib/templates';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isTemplate(id)) return new Response('Not found', { status: 404 });

  const dir = templateDir(id);
  const read = (f: string) => {
    const p = path.join(dir, f);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  };

  const html = renderResumeDoc({
    raw: read('resume.md'),
    resumeCss: read('resume.css'),
    settingsCss: read('settings.css'),
  });
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
