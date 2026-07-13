import fs from 'fs';
import { RESUME_PATH } from '@/lib/watcher';

export async function POST(req: Request) {
  const body = await req.text();
  if (!body) return Response.json({ error: 'empty body' }, { status: 400 });
  try {
    fs.writeFileSync(RESUME_PATH, body, 'utf8');
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
}
