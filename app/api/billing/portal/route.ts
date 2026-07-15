import { getCurrentUserId } from '@/lib/auth';
import { appUrl, getCustomerId, getStripe } from '@/lib/billing';

// Stripe-hosted billing portal to manage / cancel the subscription.
export async function POST() {
  const userId = await getCurrentUserId();
  const customer = await getCustomerId(userId);
  if (!customer) return Response.json({ error: 'No billing account yet.' }, { status: 400 });

  const session = await getStripe().billingPortal.sessions.create({
    customer,
    return_url: `${appUrl()}/editor`,
  });
  return Response.json({ url: session.url });
}
