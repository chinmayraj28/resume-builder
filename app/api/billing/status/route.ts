import { APP_MODE } from '@/lib/config';
import { getCurrentUserId } from '@/lib/auth';
import { getEntitlements } from '@/lib/billing';

export const dynamic = 'force-dynamic';

// Entitlements for the current user, for the UI to show upgrade / manage state.
export async function GET() {
  if (APP_MODE !== 'saas') {
    return Response.json({ pro: true, status: 'solo', resumeLimit: null, mode: 'solo' });
  }
  const userId = await getCurrentUserId();
  return Response.json({ ...(await getEntitlements(userId)), mode: 'saas' });
}
