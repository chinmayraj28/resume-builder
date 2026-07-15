import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

type Db = ReturnType<typeof drizzle<typeof schema>>;

let db: Db | null = null;

// Lazily create the Neon-backed Drizzle client. Only reached in hosted mode, so
// solo self-hosters never need DATABASE_URL.
export function getDb(): Db {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set (required for APP_MODE=hosted).');
  db = drizzle(url, { schema });
  return db;
}
