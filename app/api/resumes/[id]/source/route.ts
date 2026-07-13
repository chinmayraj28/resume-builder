import { getDataStore } from '@/lib/store';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = getDataStore();
  if (!(await store.getResume(id))) return new Response('Not found', { status: 404 });
  const md = await store.getContent(id, 'content');
  return new Response(md, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  if (!body) return Response.json({ error: 'empty body' }, { status: 400 });
  await getDataStore().setContent(id, 'content', body);
  return Response.json({ ok: true });
}
