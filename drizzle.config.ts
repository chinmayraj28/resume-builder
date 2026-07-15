import type { Config } from 'drizzle-kit';

// Hosted-mode only. Migrations live in ./drizzle. Generate with `npm run db:generate`,
// apply with `npm run db:migrate` (needs DATABASE_URL set to your Neon connection).
export default {
  schema: './lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL || '' },
} satisfies Config;
