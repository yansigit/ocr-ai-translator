import { createMiddleware } from 'hono/factory';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { verifyAccessToken } from '../lib/jwt';
import { hashApiKey } from '../lib/hash';
import { users, apiKeys } from '../db/schema';
import { UnauthorizedError, ForbiddenError } from '../lib/errors';

/**
 * Auth middleware — supports both JWT Bearer tokens and API keys.
 * Sets userId, userRole, userPlanId, and apiKeyId on context variables.
 */
export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const db = c.get('db');

  // Try API key first (preferred for extension background requests)
  const apiKeyHeader = c.req.header('X-Api-Key');
  if (apiKeyHeader) {
    const keyHash = await hashApiKey(apiKeyHeader);
    const keyRow = await db.query.apiKeys.findFirst({
      where: eq(apiKeys.keyHash, keyHash),
      with: { },
    });

    if (!keyRow || keyRow.isRevoked) {
      throw new UnauthorizedError('Invalid or revoked API key');
    }

    // Look up user
    const user = await db.query.users.findFirst({
      where: eq(users.id, keyRow.userId),
    });

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    if (user.isBanned) {
      throw new ForbiddenError('Account suspended');
    }

    // Update last used (fire-and-forget)
    c.executionCtx.waitUntil(
      db.update(apiKeys)
        .set({ lastUsedAt: Math.floor(Date.now() / 1000) })
        .where(eq(apiKeys.id, keyRow.id))
        .run()
    );

    c.set('userId', user.id);
    c.set('userRole', user.role as 'user' | 'admin');
    c.set('userPlanId', user.planId || 'free');
    c.set('apiKeyId', keyRow.id);
    return next();
  }

  // Try Bearer JWT
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing authentication');
  }

  const token = authHeader.slice(7);
  try {
    const payload = await verifyAccessToken(token, c.env.JWT_SECRET);

    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub),
    });

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    if (user.isBanned) {
      throw new ForbiddenError('Account suspended');
    }

    c.set('userId', user.id);
    c.set('userRole', user.role as 'user' | 'admin');
    c.set('userPlanId', user.planId || 'free');
    c.set('apiKeyId', null);
    return next();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
});

/**
 * Admin-only middleware. Must be used after authMiddleware.
 */
export const adminMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get('userRole') !== 'admin') {
    throw new ForbiddenError('Admin access required');
  }
  return next();
});
