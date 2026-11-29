import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '../env';
import { ValidationError, RateLimitError } from '../lib/errors';
import { checkRateLimit } from '../lib/rate-limiter';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const GUEST_PER_MINUTE = 2;
const GUEST_IP_PER_DAY = 15;

/**
 * Guest rate-limit middleware.
 * Validates X-Device-Id header and enforces per-device and per-IP rate limits via DO.
 */
export const guestRateLimitMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const deviceId = c.req.header('X-Device-Id');
  if (!deviceId || !UUID_RE.test(deviceId)) {
    throw new ValidationError('Valid X-Device-Id header is required');
  }

  c.set('guestDeviceId', deviceId);

  // Allow staging tests to bypass rate limiting with a shared secret
  if (
    c.env.ENVIRONMENT === 'staging' &&
    c.env.STAGING_TEST_SECRET &&
    c.req.header('X-Staging-Test-Secret') === c.env.STAGING_TEST_SECRET
  ) {
    return next();
  }

  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';

  // Use device ID as DO entity — both device and IP limits checked in one call
  const result = await checkRateLimit(c.env.RATE_LIMITER, `guest:${deviceId}`, [
    { key: 'dev-min', limit: GUEST_PER_MINUTE, windowSeconds: 60 },
    { key: `ip:${ip}:day`, limit: GUEST_IP_PER_DAY, windowSeconds: 86400 },
  ]);

  if (!result.allowed) {
    throw new RateLimitError(result.retryAfter);
  }

  await next();
});
