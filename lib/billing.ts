import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { APP_MODE } from './config';
import { getDb } from './db/client';
import { subscriptions } from './db/schema';

// Free tier: 1 resume, no AI. Paid unlocks unlimited resumes + AI chat.
export const FREE_RESUME_LIMIT = 1;
const PAID_STATUSES = new Set(['active', 'trialing']);

let stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (stripe) return stripe;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set (required for billing).');
  stripe = new Stripe(key);
  return stripe;
}

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || 'http://localhost:3000';
}

export interface Entitlements {
  pro: boolean;
  status: string | null;
  resumeLimit: number | null; // null = unlimited
}

async function subRow(userId: string) {
  const rows = await getDb().select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  return rows[0];
}

// Entitlements for a user. Solo mode is always fully unlocked (no billing).
export async function getEntitlements(userId: string): Promise<Entitlements> {
  if (APP_MODE !== 'saas') return { pro: true, status: 'solo', resumeLimit: null };
  const row = await subRow(userId);
  const pro = !!row?.status && PAID_STATUSES.has(row.status);
  return { pro, status: row?.status ?? null, resumeLimit: pro ? null : FREE_RESUME_LIMIT };
}

export async function isPro(userId: string): Promise<boolean> {
  return (await getEntitlements(userId)).pro;
}

export async function getCustomerId(userId: string): Promise<string | null> {
  return (await subRow(userId))?.stripeCustomerId ?? null;
}

// Upsert billing state from a Stripe subscription object (called by the webhook).
export async function syncSubscription(userId: string, sub: Stripe.Subscription): Promise<void> {
  const item = sub.items.data[0];
  const record = {
    userId,
    stripeCustomerId: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    stripeSubscriptionId: sub.id,
    status: sub.status,
    priceId: item?.price.id ?? null,
    currentPeriodEnd: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
    updatedAt: new Date(),
  };
  await getDb().insert(subscriptions).values(record).onConflictDoUpdate({ target: subscriptions.userId, set: record });
}
