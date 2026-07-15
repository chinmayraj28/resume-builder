import { getDataStore } from '@/lib/store';

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await getDataStore().deleteResume(id);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 400 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { name } = await req.json();
  if (!name?.trim()) return Response.json({ error: 'name required' }, { status: 400 });
  try {
    const store = getDataStore();
    await store.renameResume(id, name.trim());
    return Response.json(await store.getResume(id));
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 400 });
  }
}
