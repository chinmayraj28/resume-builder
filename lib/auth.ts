// Auth boundary for SaaS mode. Clerk is imported dynamically so it is never loaded
// (nor required to be configured) in solo self-host mode.

export class UnauthenticatedError extends Error {
  constructor() {
    super('UNAUTHENTICATED');
    this.name = 'UnauthenticatedError';
  }
}

// Current Clerk user id, or throw. Callable from route handlers / server components.
export async function getCurrentUserId(): Promise<string> {
  const { auth } = await import('@clerk/nextjs/server');
  const { userId } = await auth();
  if (!userId) throw new UnauthenticatedError();
  return userId;
}
