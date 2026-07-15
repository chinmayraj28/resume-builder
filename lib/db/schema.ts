import { pgTable, text, timestamp, jsonb, index } from 'drizzle-orm/pg-core';
import type { ChatMessage } from '../store/types';

// SaaS storage schema (Neon Postgres). Everything is scoped by Clerk userId.
// Resume file content is small text, so it lives inline in Postgres — no Blob needed.
export const resumes = pgTable(
  'resumes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    name: text('name').notNull(),
    contentMd: text('content_md').notNull().default(''),
    contentCss: text('content_css').notNull().default(''),
    contentSettings: text('content_settings').notNull().default(''),
    chat: jsonb('chat').$type<ChatMessage[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('resumes_user_idx').on(t.userId)],
);

// One stored provider credential per user. keyEnc is AES-256-GCM ciphertext.
export const apiKeys = pgTable('api_keys', {
  userId: text('user_id').primaryKey(),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  keyEnc: text('key_enc').notNull(),
  last4: text('last4').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Billing state mirrored from Stripe via webhook. `status` in (active|trialing)
// means the user has unlocked the paid tier. Keyed by Clerk userId.
export const subscriptions = pgTable('subscriptions', {
  userId: text('user_id').primaryKey(),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  status: text('status'),
  priceId: text('price_id'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
