import { Hono } from 'hono';
import { sql, eq, gte, and } from 'drizzle-orm';
import type { AppEnv } from '../../env';
import { users, usageLogs } from '../../db/schema';
import type { AdminDashboardStats, UsageAnalytics, ModelAnalytics } from '../../../../shared/types';

const analytics = new Hono<AppEnv>();

// ── GET /admin/dashboard ──
analytics.get('/dashboard', async (c) => {
  const db = c.get('db');
  const now = Math.floor(Date.now() / 1000);
  const todayStart = now - (now % 86400);
  const monthStart = now - 30 * 86400;

  const [
    totalUsersResult,
    newUsersTodayResult,
    translationsTodayResult,
    translationsMonthResult,
    errorsTodayResult,
    topModelsResult,
    activeUsersResult,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.createdAt, todayStart)),
    db.select({ count: sql<number>`count(*)` }).from(usageLogs).where(gte(usageLogs.createdAt, todayStart)),
    db.select({ count: sql<number>`count(*)` }).from(usageLogs).where(gte(usageLogs.createdAt, monthStart)),
    db.select({ count: sql<number>`count(*)` }).from(usageLogs).where(and(gte(usageLogs.createdAt, todayStart), eq(usageLogs.status, 'error'))),
    db.select({
      model: usageLogs.model,
      count: sql<number>`count(*)`,
    }).from(usageLogs)
      .where(gte(usageLogs.createdAt, monthStart))
      .groupBy(usageLogs.model)
      .orderBy(sql`count(*) DESC`)
      .limit(10),
    db.select({ count: sql<number>`count(DISTINCT ${usageLogs.userId})` })
      .from(usageLogs)
      .where(gte(usageLogs.createdAt, todayStart)),
  ]);

  const totalToday = translationsTodayResult[0]?.count ?? 0;
  const errorsToday = errorsTodayResult[0]?.count ?? 0;

  const stats: AdminDashboardStats = {
    totalUsers: totalUsersResult[0]?.count ?? 0,
    activeUsers: activeUsersResult[0]?.count ?? 0,
    newUsersToday: newUsersTodayResult[0]?.count ?? 0,
    totalTranslationsToday: totalToday,
    totalTranslationsMonth: translationsMonthResult[0]?.count ?? 0,
    revenue: { mrr: 0, totalRevenue: 0 }, // TODO: calculate from Stripe
    errorRate: totalToday > 0 ? errorsToday / totalToday : 0,
    topModels: topModelsResult.map((r) => ({ model: r.model, count: r.count })),
  };

  return c.json(stats);
});

// ── GET /admin/analytics/usage ──
analytics.get('/usage', async (c) => {
  const db = c.get('db');
  const days = parseInt(c.req.query('days') || '30', 10);
  const since = Math.floor(Date.now() / 1000) - days * 86400;

  const result = await db.select({
    date: sql<string>`date(${usageLogs.createdAt}, 'unixepoch')`,
    count: sql<number>`count(*)`,
    successCount: sql<number>`sum(case when ${usageLogs.status} = 'success' then 1 else 0 end)`,
    errorCount: sql<number>`sum(case when ${usageLogs.status} = 'error' then 1 else 0 end)`,
  })
    .from(usageLogs)
    .where(gte(usageLogs.createdAt, since))
    .groupBy(sql`date(${usageLogs.createdAt}, 'unixepoch')`)
    .orderBy(sql`date(${usageLogs.createdAt}, 'unixepoch')`);

  const analytics: UsageAnalytics = {
    period: `${days}d`,
    data: result.map((r) => ({
      date: r.date,
      count: r.count,
      successCount: r.successCount ?? 0,
      errorCount: r.errorCount ?? 0,
    })),
  };

  return c.json(analytics);
});

// ── GET /admin/analytics/revenue ──
analytics.get('/revenue', async (c) => {
  const db = c.get('db');

  // Count users by subscription status
  const result = await db.select({
    status: users.subscriptionStatus,
    planId: users.planId,
    count: sql<number>`count(*)`,
  })
    .from(users)
    .groupBy(users.subscriptionStatus, users.planId);

  return c.json({ breakdown: result });
});

// ── GET /admin/analytics/models ──
analytics.get('/models', async (c) => {
  const db = c.get('db');
  const days = parseInt(c.req.query('days') || '30', 10);
  const since = Math.floor(Date.now() / 1000) - days * 86400;

  const result = await db.select({
    model: usageLogs.model,
    provider: usageLogs.provider,
    count: sql<number>`count(*)`,
    avgLatencyMs: sql<number>`avg(${usageLogs.latencyMs})`,
    totalInputTokens: sql<number>`sum(${usageLogs.inputTokens})`,
    totalOutputTokens: sql<number>`sum(${usageLogs.outputTokens})`,
  })
    .from(usageLogs)
    .where(gte(usageLogs.createdAt, since))
    .groupBy(usageLogs.model, usageLogs.provider)
    .orderBy(sql`count(*) DESC`);

  const modelAnalytics: ModelAnalytics = {
    data: result.map((r) => ({
      model: r.model,
      provider: r.provider,
      count: r.count,
      avgLatencyMs: Math.round(r.avgLatencyMs ?? 0),
      totalInputTokens: r.totalInputTokens ?? 0,
      totalOutputTokens: r.totalOutputTokens ?? 0,
      estimatedCost: 0, // TODO: calculate from provider costs
    })),
  };

  return c.json(modelAnalytics);
});

export default analytics;
