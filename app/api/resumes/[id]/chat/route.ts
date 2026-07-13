import { runAgent, loadHistory, clearHistory } from '@/lib/ai-agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// GET → chat history
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return Response.json(loadHistory(id));
}

// DELETE → clear chat history
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  clearHistory(id);
  return Response.json({ ok: true });
}

// POST → run the agent, stream NDJSON events
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { message } = await req.json();
  if (!message?.trim()) return Response.json({ error: 'message required' }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of runAgent(id, message.trim())) {
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
        }
      } catch (e) {
        controller.enqueue(
          encoder.encode(
            JSON.stringify({ type: 'error', message: e instanceof Error ? e.message : String(e) }) + '\n',
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
