import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { RateLimitError } from '../lib/errors';
import { checkRateLimit } from '../lib/rate-limiter';

interface AuthRateLimitConfig {
  endpoint: string;
  limit: number;
  windowSeconds: number;
}

/**
 * IP-based rate limiter for public auth endpoints.
 * Uses Durable Objects for atomic counter storage.
 */
export function authRateLimit({ endpoint, limit, windowSeconds }: AuthRateLimitConfig) {
  return createMiddleware<AppEnv>(async (c, next) => {
    // Allow staging tests to bypass rate limiting with a shared secret
    if (
      c.env.ENVIRONMENT === 'staging' &&
      c.env.STAGING_TEST_SECRET &&
      c.req.header('X-Staging-Test-Secret') === c.env.STAGING_TEST_SECRET
    ) {
      return next();
    }

    const ip =
      c.req.header('CF-Connecting-IP') ??
      c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
      'unknown';

    const result = await checkRateLimit(c.env.RATE_LIMITER, `auth:${ip}`, [
      { key: endpoint, limit, windowSeconds },
    ]);

    if (!result.allowed) {
      throw new RateLimitError(result.retryAfter);
    }

    await next();
  });
}
