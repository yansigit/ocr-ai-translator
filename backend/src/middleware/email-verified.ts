import { createMiddleware } from 'hono/factory';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { users } from '../db/schema';
import { ForbiddenError } from '../lib/errors';

/**
 * Middleware that requires email verification.
 * Must be used after authMiddleware (needs userId on context).
 */
export const emailVerifiedMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  // Allow staging tests to bypass email verification with a shared secret
  if (
    c.env.ENVIRONMENT === 'staging' &&
    c.env.STAGING_TEST_SECRET &&
    c.req.header('X-Staging-Test-Secret') === c.env.STAGING_TEST_SECRET
  ) {
    return next();
  }

  const userId = c.get('userId');
  const db = c.get('db');

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { emailVerified: true, role: true },
  });

  // Skip check for admins (created via /auth/setup without email flow)
  if (user?.role === 'admin') {
    return next();
  }

  if (!user?.emailVerified) {
    throw new ForbiddenError('Email not verified. Please check your inbox and verify your email address.');
  }

  return next();
});
