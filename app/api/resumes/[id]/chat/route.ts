import { runAgent } from '@/lib/ai-agent';
import { getKeyStore } from '@/lib/keystore';
import { getDataStore } from '@/lib/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// GET → chat history
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return Response.json(await getDataStore().loadHistory(id));
}

// DELETE → clear chat history
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await getDataStore().clearHistory(id);
  return Response.json({ ok: true });
}

// POST → run the agent, stream NDJSON events
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { message } = await req.json();
  if (!message?.trim()) return Response.json({ error: 'message required' }, { status: 400 });

  // AI runs on the user's OWN provider key. No key configured → prompt Settings.
  const credential = await getKeyStore().getCredential();
  if (!credential) {
    return Response.json(
      { error: 'No AI provider configured. Add your API key in Settings.', code: 'NO_KEY' },
      { status: 428 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of runAgent(id, message.trim(), credential)) {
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
