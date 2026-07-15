import { handlers } from '@/lib/auth';

// Auth.js mounts all of its endpoints (sign-in, callback, sign-out, session)
// under /api/auth/* through these handlers.
export const { GET, POST } = handlers;
