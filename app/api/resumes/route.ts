import { getDataStore } from '@/lib/store';
import { APP_MODE } from '@/lib/config';
import { getCurrentUserId } from '@/lib/auth';
import { getEntitlements } from '@/lib/billing';

export async function GET() {
  return Response.json(await getDataStore().listResumes());
}

export async function POST(req: Request) {
  const { name, template } = await req.json();
  if (!name?.trim()) return Response.json({ error: 'name required' }, { status: 400 });

  const store = getDataStore();

  // Free tier caps resume count (SaaS only; solo is unlimited).
  if (APP_MODE === 'saas') {
    const ent = await getEntitlements(await getCurrentUserId());
    if (ent.resumeLimit != null && (await store.listResumes()).length >= ent.resumeLimit) {
      return Response.json(
        { error: `Free plan is limited to ${ent.resumeLimit} resume. Upgrade for unlimited.`, code: 'UPGRADE' },
        { status: 402 },
      );
    }
  }

  return Response.json(await store.createResume(name.trim(), typeof template === 'string' ? template : undefined));
}
