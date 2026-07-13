import { renderResumeHTML } from '@/lib/render-resume';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return new Response(renderResumeHTML(id), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
