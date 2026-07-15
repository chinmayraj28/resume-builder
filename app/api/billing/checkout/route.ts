import { getCurrentUserId } from '@/lib/auth';
import { appUrl, getCustomerId, getStripe } from '@/lib/billing';

// Create a hosted Stripe Checkout session for the paid subscription.
export async function POST() {
  const price = process.env.STRIPE_PRICE_ID;
  if (!price) return Response.json({ error: 'STRIPE_PRICE_ID is not set.' }, { status: 500 });

  const userId = await getCurrentUserId();
  const customer = await getCustomerId(userId);

  const session = await getStripe().checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price, quantity: 1 }],
    success_url: `${appUrl()}/editor?upgraded=1`,
    cancel_url: `${appUrl()}/editor`,
    client_reference_id: userId,
    metadata: { userId },
    subscription_data: { metadata: { userId } },
    allow_promotion_codes: true,
    ...(customer ? { customer } : {}),
  });

  return Response.json({ url: session.url });
}
