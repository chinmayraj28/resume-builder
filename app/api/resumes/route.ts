import { getDataStore } from '@/lib/store';

export async function GET() {
  return Response.json(await getDataStore().listResumes());
}

export async function POST(req: Request) {
  const { name, template } = await req.json();
  if (!name?.trim()) return Response.json({ error: 'name required' }, { status: 400 });
  const store = getDataStore();
  return Response.json(await store.createResume(name.trim(), typeof template === 'string' ? template : undefined));
}
