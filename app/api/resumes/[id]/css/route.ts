import fs from 'fs';
import { getResumePaths, touchResume } from '@/lib/db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { css } = getResumePaths(id);
  if (!fs.existsSync(css)) return new Response('', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(fs.readFileSync(css, 'utf8'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  const { css } = getResumePaths(id);
  fs.writeFileSync(css, body, 'utf8');
  touchResume(id);
  return Response.json({ ok: true });
}
