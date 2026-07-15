import { redirect } from 'next/navigation';
import { auth, signIn } from '@/lib/auth';

// Google sign-in. Server action calls Auth.js signIn, which redirects through the
// OAuth flow and back to /editor. Already-authenticated users skip straight in.
export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect('/editor');

  return (
    <main
      className="flex flex-col items-center justify-center px-6"
      style={{ minHeight: '100svh', background: 'var(--ink)' }}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-8 text-center"
        style={{ background: 'var(--surface)', border: '1px solid var(--border-2)' }}
      >
        <h1
          className="font-display"
          style={{ fontSize: '1.9rem', fontWeight: 300, color: 'var(--text)', lineHeight: 1.1 }}
        >
          Sign in
        </h1>
        <p className="mt-3 text-sm" style={{ color: 'var(--text-2)' }}>
          Your resumes and settings sync across every device. You bring your own AI provider key.
        </p>

        <form
          action={async () => {
            'use server';
            await signIn('google', { redirectTo: '/editor' });
          }}
          className="mt-8"
        >
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-3 py-3 rounded-lg text-sm font-semibold transition-all hover:scale-[1.02]"
            style={{ background: '#fff', color: '#1a1a1a', border: 'none', cursor: 'pointer' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
            </svg>
            Continue with Google
          </button>
        </form>
      </div>
    </main>
  );
}
