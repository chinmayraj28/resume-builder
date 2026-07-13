import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const IS_SAAS = process.env.APP_MODE === 'saas';

// Everything that touches a user's data requires a session in SaaS mode.
// Note: /api/webhooks/* is intentionally NOT protected — Stripe calls it unauthenticated
// and it verifies its own signature.
const isProtected = createRouteMatcher(['/editor(.*)', '/api/resumes(.*)', '/api/keys(.*)', '/api/billing(.*)']);

const saasMiddleware = clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});

// In solo mode there is no auth — pass everything through untouched.
export default IS_SAAS ? saasMiddleware : () => NextResponse.next();

export const config = {
  matcher: [
    // Skip Next internals and static files unless referenced in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
