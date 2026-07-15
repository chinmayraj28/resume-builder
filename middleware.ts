import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';

const IS_HOSTED = process.env.APP_MODE === 'hosted';

// Everything that touches a user's data requires a session in hosted mode.
// /api/auth/* is Auth.js itself and must stay open.
const PROTECTED = [/^\/editor(\/|$)/, /^\/api\/resumes(\/|$)/, /^\/api\/keys(\/|$)/];

function isProtected(pathname: string): boolean {
  return PROTECTED.some((re) => re.test(pathname));
}

const hostedMiddleware = auth((req) => {
  const { pathname } = req.nextUrl;
  if (!isProtected(pathname) || req.auth) return NextResponse.next();

  // Unauthenticated: APIs get 401 JSON, page requests bounce to sign-in.
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHENTICATED' }, { status: 401 });
  }
  const url = new URL('/login', req.nextUrl.origin);
  return NextResponse.redirect(url);
});

// In solo mode there is no auth — pass everything through untouched.
const soloMiddleware = (_req: NextRequest) => NextResponse.next();

export default IS_HOSTED ? hostedMiddleware : soloMiddleware;

export const config = {
  matcher: [
    // Skip Next internals and static files unless referenced in search params.
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
