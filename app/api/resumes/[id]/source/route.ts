import fs from 'fs';
import { getResumePaths, touchResume } from '@/lib/db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { md } = getResumePaths(id);
  if (!fs.existsSync(md)) return new Response('Not found', { status: 404 });
  return new Response(fs.readFileSync(md, 'utf8'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  if (!body) return Response.json({ error: 'empty body' }, { status: 400 });
  const { md } = getResumePaths(id);
  fs.writeFileSync(md, body, 'utf8');
  touchResume(id);
  return Response.json({ ok: true });
}
