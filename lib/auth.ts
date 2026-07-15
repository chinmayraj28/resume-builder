// Auth boundary. Hosted mode = Google sign-in via Auth.js (NextAuth v5) with a
// Drizzle/Postgres adapter and database-backed sessions. Solo self-host has no
// auth and never provisions a DB, so the adapter is only built when DATABASE_URL
// is present — importing this module in solo mode must not touch Postgres.

import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { getDb } from './db/client';
import { users, accounts, sessions, verificationTokens } from './db/schema';

const hasDb = !!process.env.DATABASE_URL;

const adapter = hasDb
  ? DrizzleAdapter(getDb(), {
      usersTable: users,
      accountsTable: accounts,
      sessionsTable: sessions,
      verificationTokensTable: verificationTokens,
    })
  : undefined;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  providers: [Google],
  // Database sessions when the adapter exists; JWT otherwise (solo never authenticates).
  session: { strategy: adapter ? 'database' : 'jwt' },
  trustHost: true, // required behind Vercel's proxy / custom domain
  pages: { signIn: '/login' },
  callbacks: {
    // Expose the DB user id on the session so app code can scope rows to it.
    session({ session, user }) {
      if (session.user && user) session.user.id = user.id;
      return session;
    },
  },
});

export class UnauthenticatedError extends Error {
  constructor() {
    super('UNAUTHENTICATED');
    this.name = 'UnauthenticatedError';
  }
}

// Current authenticated user id, or throw. Callable from route handlers / server
// components. Only reached in hosted mode — solo never calls it.
export async function getCurrentUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new UnauthenticatedError();
  return session.user.id;
}
