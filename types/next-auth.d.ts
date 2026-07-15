import type { DefaultSession } from 'next-auth';

// Add the DB user id onto the session user (populated by the session callback).
declare module 'next-auth' {
  interface Session {
    user: { id: string } & DefaultSession['user'];
  }
}
