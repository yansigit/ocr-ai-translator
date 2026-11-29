import { createMiddleware } from 'hono/factory';
import { eq, sql } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { usageCounters, plans } from '../db/schema';
import { QuotaExceededError } from '../lib/errors';

/**
 * Usage enforcement middleware.
 * Checks daily and monthly quotas against the user's plan before allowing the request.
 * Also sets X-Usage-Daily and X-Usage-Monthly headers on the response.
 */
export const usageMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const userId = c.get('userId');
  const planId = c.get('userPlanId');
  const db = c.get('db');

  // Fetch plan limits (use KV cache if available)
  const cacheKey = `plan:${planId}`;
  let plan: { translationsPerDay: number; translationsPerMonth: number; maxImageSizeBytes: number; historySync: boolean } | null = null;

  const cached = await c.env.CACHE.get(cacheKey, 'json');
  if (cached) {
    plan = cached as { translationsPerDay: number; translationsPerMonth: number; maxImageSizeBytes: number; historySync: boolean };
  } else {
    const planRow = await db.query.plans.findFirst({
      where: eq(plans.id, planId),
    });
    if (planRow) {
      plan = {
        translationsPerDay: planRow.translationsPerDay,
        translationsPerMonth: planRow.translationsPerMonth,
        maxImageSizeBytes: planRow.maxImageSizeBytes,
        historySync: planRow.historySync,
      };
      c.executionCtx.waitUntil(
        c.env.CACHE.put(cacheKey, JSON.stringify(plan), { expirationTtl: 300 }),
      );
    }
  }

  if (!plan) {
    // Fallback to free tier defaults
    plan = { translationsPerDay: 5, translationsPerMonth: 150, maxImageSizeBytes: 5_242_880, historySync: false };
  }

  c.set('planMaxImageSizeBytes', plan.maxImageSizeBytes);
  c.set('planHistorySync', plan.historySync);

  // Get current usage counts
  const now = new Date();
  const dailyPeriod = `daily:${now.toISOString().slice(0, 10)}`;
  const monthlyPeriod = `monthly:${now.toISOString().slice(0, 7)}`;

  const [dailyCounter, monthlyCounter] = await Promise.all([
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${userId} AND ${usageCounters.period} = ${dailyPeriod}`,
    }),
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${userId} AND ${usageCounters.period} = ${monthlyPeriod}`,
    }),
  ]);

  const dailyCount = dailyCounter?.count ?? 0;
  const monthlyCount = monthlyCounter?.count ?? 0;

  // Check quotas
  if (dailyCount >= plan.translationsPerDay) {
    throw new QuotaExceededError('daily');
  }
  if (monthlyCount >= plan.translationsPerMonth) {
    throw new QuotaExceededError('monthly');
  }

  // Set usage headers
  c.header('X-Usage-Daily', String(dailyCount));
  c.header('X-Usage-Monthly', String(monthlyCount));

  await next();
});
