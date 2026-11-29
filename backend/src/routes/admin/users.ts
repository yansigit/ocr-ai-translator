import { Hono } from 'hono';
import { eq, desc, sql, and } from 'drizzle-orm';
import type { AppEnv } from '../../env';
import { users, apiKeys, usageLogs, usageCounters } from '../../db/schema';
import { AdminUpdateUserSchema, BanUserSchema, PaginationSchema } from '../../../../shared/schemas';
import { NotFoundError, ValidationError } from '../../lib/errors';
import type { AdminUserDetail } from '../../../../shared/types';

const adminUsers = new Hono<AppEnv>();

// ── GET /admin/users ──
adminUsers.get('/', async (c) => {
  const db = c.get('db');
  const query = PaginationSchema.safeParse({
    page: c.req.query('page'),
    limit: c.req.query('limit'),
  });
  const { page, limit } = query.success ? query.data : { page: 1, limit: 20 };
  const offset = (page - 1) * limit;
  const search = c.req.query('search');
  const planFilter = c.req.query('plan');
  const statusFilter = c.req.query('status');

  const whereConditions = [];
  if (search) {
    whereConditions.push(
      sql`(
        instr(lower(COALESCE(${users.email}, '')), lower(${search})) > 0
        OR instr(lower(COALESCE(${users.name}, '')), lower(${search})) > 0
      )`,
    );
  }
  if (planFilter) {
    whereConditions.push(eq(users.planId, planFilter));
  }
  if (statusFilter === 'banned') {
    whereConditions.push(eq(users.isBanned, true));
  }
  if (statusFilter === 'active') {
    whereConditions.push(eq(users.isBanned, false));
  }

  const where = whereConditions.length > 0 ? and(...whereConditions) : undefined;

  const [userList, total] = await Promise.all([
    db.select().from(users).where(where).orderBy(desc(users.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(users).where(where),
  ]);

  return c.json({
    items: userList.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      planId: u.planId,
      subscriptionStatus: u.subscriptionStatus,
      isBanned: u.isBanned,
      createdAt: u.createdAt,
    })),
    pagination: {
      page,
      limit,
      total: total[0]?.count ?? 0,
      totalPages: Math.ceil((total[0]?.count ?? 0) / limit),
    },
  });
});

// ── GET /admin/users/:id ──
adminUsers.get('/:id', async (c) => {
  const db = c.get('db');
  const id = c.req.param('id');

  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
  });

  if (!user) throw new NotFoundError('User');

  const now = new Date();
  const dailyPeriod = `daily:${now.toISOString().slice(0, 10)}`;
  const monthlyPeriod = `monthly:${now.toISOString().slice(0, 7)}`;

  const [dailyCounter, monthlyCounter, totalUsage, keyCount] = await Promise.all([
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${id} AND ${usageCounters.period} = ${dailyPeriod}`,
    }),
    db.query.usageCounters.findFirst({
      where: sql`${usageCounters.userId} = ${id} AND ${usageCounters.period} = ${monthlyPeriod}`,
    }),
    db.select({ count: sql<number>`count(*)` }).from(usageLogs).where(eq(usageLogs.userId, id)),
    db.select({ count: sql<number>`count(*)` }).from(apiKeys).where(and(eq(apiKeys.userId, id), eq(apiKeys.isRevoked, false))),
  ]);

  const detail: AdminUserDetail = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as 'user' | 'admin',
    planId: user.planId,
    planName: null, // Will be enriched by frontend
    stripeCustomerId: user.stripeCustomerId,
    subscriptionStatus: user.subscriptionStatus,
    isBanned: user.isBanned,
    banReason: user.banReason,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    usageToday: dailyCounter?.count ?? 0,
    usageThisMonth: monthlyCounter?.count ?? 0,
    totalTranslations: totalUsage[0]?.count ?? 0,
    apiKeyCount: keyCount[0]?.count ?? 0,
  };

  return c.json(detail);
});

// ── PATCH /admin/users/:id ──
adminUsers.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = AdminUpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const user = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!user) throw new NotFoundError('User');

  const updateData: Record<string, unknown> = { updatedAt: Math.floor(Date.now() / 1000) };
  if (parsed.data.planId !== undefined) updateData.planId = parsed.data.planId;
  if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
  if (parsed.data.isBanned !== undefined) {
    updateData.isBanned = parsed.data.isBanned;
    updateData.banReason = parsed.data.isBanned ? (parsed.data.banReason || null) : null;
  }

  await db.update(users).set(updateData).where(eq(users.id, id));

  return c.json({ success: true });
});

// ── POST /admin/users/:id/ban ──
adminUsers.post('/:id/ban', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = BanUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const user = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!user) throw new NotFoundError('User');

  await db.update(users)
    .set({
      isBanned: true,
      banReason: parsed.data.reason,
      updatedAt: Math.floor(Date.now() / 1000),
    })
    .where(eq(users.id, id));

  return c.json({ success: true });
});

// ── DELETE /admin/users/:id ──
adminUsers.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const db = c.get('db');

  const user = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!user) throw new NotFoundError('User');

  if (user.role === 'admin') {
    throw new ValidationError('Cannot delete admin users');
  }

  // Delete records without CASCADE first, then delete user (cascades to apiKeys, translationHistory)
  await db.delete(usageLogs).where(eq(usageLogs.userId, id));
  await db.delete(usageCounters).where(eq(usageCounters.userId, id));
  await db.delete(users).where(eq(users.id, id));

  return c.json({ success: true });
});

export default adminUsers;
