import { getKeyStore } from '@/lib/keystore';
import { buildModel, isProviderId, PROVIDERS, defaultModelFor, type ProviderId } from '@/lib/ai/providers';
import { generateText } from 'ai';

export const dynamic = 'force-dynamic';

// GET → key status (never the raw key) + provider catalog for the settings UI.
export async function GET() {
  const status = await getKeyStore().getStatus();
  const providers = Object.values(PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    defaultModel: p.defaultModel,
    models: p.models,
    keyHint: p.keyHint,
    keyUrl: p.keyUrl,
  }));
  return Response.json({ status, providers });
}

// POST → validate with a tiny live call, then store encrypted. Returns status only.
export async function POST(req: Request) {
  let body: { provider?: unknown; apiKey?: unknown; model?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const provider = body.provider;
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : undefined;

  if (!isProviderId(provider)) return Response.json({ error: 'Unknown provider' }, { status: 400 });
  if (!apiKey) return Response.json({ error: 'API key is required' }, { status: 400 });
  if (!PROVIDERS[provider].looksLikeKey(apiKey)) {
    return Response.json({ error: `That does not look like a ${PROVIDERS[provider].label} key.` }, { status: 400 });
  }

  const testModel = model || defaultModelFor(provider as ProviderId);

  // Live validation: cheapest possible call. Fail closed with a scrubbed message.
  try {
    await generateText({
      model: buildModel({ provider: provider as ProviderId, apiKey, model: testModel }),
      prompt: 'ping',
      maxOutputTokens: 1,
    });
  } catch (e) {
    return Response.json({ error: `Key validation failed: ${scrub(e, apiKey)}` }, { status: 400 });
  }

  const status = await getKeyStore().save(provider as ProviderId, apiKey, testModel);
  return Response.json({ status });
}

// DELETE → remove stored key.
export async function DELETE() {
  await getKeyStore().clear();
  return Response.json({ ok: true });
}

// Never let the raw key leak into an error string returned to the client or logs.
function scrub(e: unknown, apiKey: string): string {
  let msg = e instanceof Error ? e.message : String(e);
  if (apiKey) msg = msg.split(apiKey).join('***');
  return msg.slice(0, 300);
}
