import { listResumes, createResume } from '@/lib/db';

export async function GET() {
  return Response.json(listResumes());
}

export async function POST(req: Request) {
  const { name } = await req.json();
  if (!name?.trim()) return Response.json({ error: 'name required' }, { status: 400 });
  return Response.json(createResume(name.trim()));
}
