import { addSSEClient, removeSSEClient } from '@/lib/watcher';

export async function GET() {
  const encoder = new TextEncoder();
  let controller: ReadableStreamDefaultController;

  const stream = new ReadableStream({
    start(ctrl) {
      controller = ctrl;
      ctrl.enqueue(encoder.encode(': connected\n\n'));
      addSSEClient('default', ctrl);
    },
    cancel() {
      removeSSEClient('default', controller);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
