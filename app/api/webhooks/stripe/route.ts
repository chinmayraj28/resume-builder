import type Stripe from 'stripe';
import { getStripe, syncSubscription } from '@/lib/billing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Stripe webhook. Public (no auth) — authenticity is the signature check.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response('STRIPE_WEBHOOK_SECRET not set', { status: 500 });

  const sig = req.headers.get('stripe-signature');
  if (!sig) return new Response('Missing signature', { status: 400 });

  const body = await req.text(); // raw body required for signature verification
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, sig, secret);
  } catch (e) {
    return new Response(`Webhook Error: ${e instanceof Error ? e.message : 'invalid'}`, { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const s = event.data.object;
      const userId = s.metadata?.userId ?? s.client_reference_id ?? undefined;
      if (userId && s.subscription) {
        const subId = typeof s.subscription === 'string' ? s.subscription : s.subscription.id;
        const sub = await stripe.subscriptions.retrieve(subId);
        await syncSubscription(userId, sub);
      }
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const userId = sub.metadata?.userId;
      if (userId) await syncSubscription(userId, sub);
      break;
    }
  }

  return Response.json({ received: true });
}
