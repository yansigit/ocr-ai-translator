import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { RateLimitError } from '../lib/errors';
import { checkRateLimit } from '../lib/rate-limiter';

interface RateLimitConfig {
  perMinute: number;
  perHour: number;
  perDay: number;
}

const PLAN_LIMITS: Record<string, RateLimitConfig> = {
  free: { perMinute: 3, perHour: 5, perDay: 5 },
  pro: { perMinute: 6, perHour: 60, perDay: 300 },
  enterprise: { perMinute: 18, perHour: 300, perDay: 3000 },
};

const DEFAULT_LIMITS: RateLimitConfig = PLAN_LIMITS.free;

export const rateLimitMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  // Allow staging tests to bypass rate limiting with a shared secret
  if (
    c.env.ENVIRONMENT === 'staging' &&
    c.env.STAGING_TEST_SECRET &&
    c.req.header('X-Staging-Test-Secret') === c.env.STAGING_TEST_SECRET
  ) {
    return next();
  }

  const userId = c.get('userId');
  const planId = c.get('userPlanId');
  const limits = PLAN_LIMITS[planId] || DEFAULT_LIMITS;

  const result = await checkRateLimit(c.env.RATE_LIMITER, userId, [
    { key: 'min', limit: limits.perMinute, windowSeconds: 60 },
    { key: 'hr', limit: limits.perHour, windowSeconds: 3600 },
    { key: 'day', limit: limits.perDay, windowSeconds: 86400 },
  ]);

  if (!result.allowed) {
    c.header('X-RateLimit-Limit', String(result.limit));
    c.header('X-RateLimit-Remaining', '0');
    c.header('X-RateLimit-Reset', String(Math.floor(Date.now() / 1000) + result.retryAfter));
    throw new RateLimitError(result.retryAfter);
  }

  c.header('X-RateLimit-Limit', String(result.limit));
  c.header('X-RateLimit-Remaining', String(result.remaining));
  c.header('X-RateLimit-Reset', String(Math.floor(Date.now() / 1000) + result.retryAfter));

  await next();
});
