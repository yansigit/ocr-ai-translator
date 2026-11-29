import type { RateLimitResult } from '../durable-objects/rate-limiter';

export type { RateLimitResult };

export interface RateLimitWindow {
  key: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Check and increment rate limit counters via a Durable Object.
 * Routes to a DO instance identified by `entityId` (userId, deviceId, or IP).
 */
export async function checkRateLimit(
  rateLimiter: DurableObjectNamespace,
  entityId: string,
  windows: RateLimitWindow[],
): Promise<RateLimitResult> {
  const id = rateLimiter.idFromName(entityId);
  const stub = rateLimiter.get(id);
  const res = await stub.fetch('https://do/check', {
    method: 'POST',
    body: JSON.stringify({ windows }),
  });
  return res.json() as Promise<RateLimitResult>;
}
