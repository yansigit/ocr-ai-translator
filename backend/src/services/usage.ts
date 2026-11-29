import { eq, sql } from 'drizzle-orm';
import { usageCounters, usageLogs, plans } from '../db/schema';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import type * as schema from '../db/schema';
import type { UsageInfo } from '../../../shared/types';

interface LogUsageParams {
  userId: string;
  apiKeyId: string | null;
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  status: 'success' | 'error' | 'rate_limited';
  errorMessage?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  imageSizeBytes?: number;
}

/**
 * Log a usage event and increment counters.
 */
export async function logUsage(
  db: DrizzleD1Database<typeof schema>,
  params: LogUsageParams,
): Promise<void> {
  const now = new Date();
  const dailyPeriod = `daily:${now.toISOString().slice(0, 10)}`;
  const monthlyPeriod = `monthly:${now.toISOString().slice(0, 7)}`;

  await Promise.all([
    // Insert usage log
    db.insert(usageLogs).values({
      id: crypto.randomUUID(),
      userId: params.userId,
      apiKeyId: params.apiKeyId,
      model: params.model,
      provider: params.provider,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      latencyMs: params.latencyMs,
      status: params.status,
      errorMessage: params.errorMessage,
      sourceLanguage: params.sourceLanguage,
      targetLanguage: params.targetLanguage,
      imageSizeBytes: params.imageSizeBytes,
    }),

    // Upsert daily counter
    db.insert(usageCounters)
      .values({ userId: params.userId, period: dailyPeriod, count: 1 })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period],
        set: { count: sql`${usageCounters.count} + 1` },
      }),

    // Upsert monthly counter
    db.insert(usageCounters)
      .values({ userId: params.userId, period: monthlyPeriod, count: 1 })
      .onConflictDoUpdate({
        target: [usageCounters.userId, usageCounters.period],
        set: { count: sql`${usageCounters.count} + 1` },
      }),
  ]);
}

/**
 * Get current usage info for a user.
 */
export async function getUserUsage(
  db: DrizzleD1Database<typeof schema>,
  userId: string,
  planId: string,
): Promise<UsageInfo> {
  const now = new Date();
  const dailyPeriod = `daily:${now.toISOString().slice(0, 10)}`;
  const monthlyPeriod = `monthly:${now.toISOString().slice(0, 7)}`;

  const [dailyCounter, monthlyCounter, plan] = await Promise.all([
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${userId} AND ${usageCounters.period} = ${dailyPeriod}`,
    }),
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${userId} AND ${usageCounters.period} = ${monthlyPeriod}`,
    }),
    db.query.plans.findFirst({
      where: eq(plans.id, planId),
    }),
  ]);

  return {
    daily: dailyCounter?.count ?? 0,
    monthly: monthlyCounter?.count ?? 0,
    dailyLimit: plan?.translationsPerDay ?? 20,
    monthlyLimit: plan?.translationsPerMonth ?? 500,
  };
}
