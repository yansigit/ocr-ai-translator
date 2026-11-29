import { DurableObject } from 'cloudflare:workers';

interface WindowConfig {
  key: string;
  limit: number;
  windowSeconds: number;
}

interface CounterValue {
  count: number;
  expiresAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfter: number;
}

/**
 * Durable Object for rate limiting.
 * Each entity (user, device, IP) maps to its own DO instance.
 * Single-threaded execution guarantees atomic counter updates.
 * Uses SQLite-backed storage (free tier).
 */
export class RateLimiterDO extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    const { windows } = (await request.json()) as { windows: WindowConfig[] };
    const now = Math.floor(Date.now() / 1000);

    // Build storage keys for all windows
    const entries = windows.map((w) => {
      const windowNum = Math.floor(now / w.windowSeconds);
      return {
        ...w,
        windowNum,
        storageKey: `${w.key}:${windowNum}`,
        expiresAt: (windowNum + 2) * w.windowSeconds,
      };
    });

    // Batch read all counters
    const stored = await this.ctx.storage.get<CounterValue>(
      entries.map((e) => e.storageKey),
    );

    // Compute new counts
    const updates: Record<string, CounterValue> = {};
    const counts: number[] = [];

    for (const e of entries) {
      const current = stored.get(e.storageKey)?.count ?? 0;
      const newCount = current + 1;
      updates[e.storageKey] = { count: newCount, expiresAt: e.expiresAt };
      counts.push(newCount);
    }

    // Batch write all updates
    await this.ctx.storage.put(updates);

    // Schedule cleanup alarm if not already set
    if (!(await this.ctx.storage.getAlarm())) {
      await this.ctx.storage.setAlarm(Date.now() + 3600_000);
    }

    // Check each window against its limit
    for (let i = 0; i < entries.length; i++) {
      if (counts[i] > entries[i].limit) {
        const e = entries[i];
        const retryAfter = ((e.windowNum + 1) * e.windowSeconds) - now;
        return Response.json({
          allowed: false,
          remaining: 0,
          limit: e.limit,
          retryAfter,
        } satisfies RateLimitResult);
      }
    }

    // Return broadest window info for headers
    const last = entries[entries.length - 1];
    const lastCount = counts[counts.length - 1];

    return Response.json({
      allowed: true,
      remaining: Math.max(0, last.limit - lastCount),
      limit: last.limit,
      retryAfter: ((last.windowNum + 1) * last.windowSeconds) - now,
    } satisfies RateLimitResult);
  }

  /**
   * Hourly cleanup of expired window entries.
   */
  async alarm(): Promise<void> {
    const now = Math.floor(Date.now() / 1000);
    const all = await this.ctx.storage.list<CounterValue>();
    const toDelete: string[] = [];

    for (const [key, val] of all) {
      if (val?.expiresAt && val.expiresAt < now) {
        toDelete.push(key);
      }
    }

    if (toDelete.length) {
      await this.ctx.storage.delete(toDelete);
    }

    // Reschedule if entries remain
    if (all.size - toDelete.length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 3600_000);
    }
  }
}
