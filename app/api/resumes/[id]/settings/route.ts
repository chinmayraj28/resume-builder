import { getDataStore } from '@/lib/store';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const settings = await getDataStore().getContent(id, 'settings');
  return new Response(settings, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.text();
  await getDataStore().setContent(id, 'settings', body);
  return Response.json({ ok: true });
}
