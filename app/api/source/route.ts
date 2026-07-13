import fs from 'fs';
import { RESUME_PATH } from '@/lib/watcher';

export async function GET() {
  if (!fs.existsSync(RESUME_PATH)) {
    return new Response('resume.md not found', { status: 404 });
  }
  return new Response(fs.readFileSync(RESUME_PATH, 'utf8'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
