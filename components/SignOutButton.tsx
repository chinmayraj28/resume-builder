import { signOut } from '@/lib/auth';

// Server-action sign-out. Rendered from a server component and slotted into the
// (client) dashboard nav, so no client-side SessionProvider is required.
export default function SignOutButton() {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: '/' });
      }}
    >
      <button
        type="submit"
        className="text-xs px-3 py-1.5 rounded-full transition-colors"
        style={{
          background: 'var(--surface-2)',
          border: '1px solid var(--border-2)',
          color: 'var(--muted)',
          cursor: 'pointer',
          fontFamily: 'var(--font-mono)',
        }}
      >
        Sign out
      </button>
    </form>
  );
}
