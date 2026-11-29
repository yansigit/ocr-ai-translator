import { createMiddleware } from 'hono/factory';
import { sql } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { GuestQuotaExceededError } from '../lib/errors';

const GUEST_DAILY_LIMIT = 5;

/**
 * Guest usage enforcement middleware.
 * Checks daily quota for anonymous users via D1 rate_limit_counters.
 * Sets guestUsageCount on context for the route handler.
 */
export const guestUsageMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const deviceId = c.get('guestDeviceId');
  if (!deviceId) {
    throw new GuestQuotaExceededError();
  }

  const db = c.get('db');
  const now = Math.floor(Date.now() / 1000);
  const dayWindow = Math.floor(now / 86400);
  const key = `guest-usage:${deviceId}:daily`;

  const rows = await db.all<{ count: number }>(sql`
    SELECT count FROM rate_limit_counters
    WHERE "key" = ${key} AND "window" = ${dayWindow}
  `);

  const count = rows[0]?.count ?? 0;

  if (count >= GUEST_DAILY_LIMIT) {
    throw new GuestQuotaExceededError();
  }

  c.set('guestUsageCount', count);

  c.header('X-Usage-Daily', String(count));
  c.header('X-Guest-Daily-Limit', String(GUEST_DAILY_LIMIT));

  await next();
});
