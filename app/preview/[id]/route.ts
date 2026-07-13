import { renderResumeHTML } from '@/lib/render-resume';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fit = new URL(req.url).searchParams.get('fit') === '1';
  return new Response(await renderResumeHTML(id, { fit }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
