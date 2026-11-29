import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { users, plans } from '../db/schema';
import { getUserUsage } from '../services/usage';
import { UpdateUserSchema } from '../../../shared/schemas';
import { NotFoundError, ValidationError } from '../lib/errors';
import type { UserProfile, PlanInfo } from '../../../shared/types';

const user = new Hono<AppEnv>();

// ── GET /v1/user ──
user.get('/', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');

  const userRow = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

  if (!userRow) {
    throw new NotFoundError('User');
  }

  const planRow = await db.query.plans.findFirst({
    where: eq(plans.id, userRow.planId || 'free'),
  });

  const usage = await getUserUsage(db, userId, userRow.planId || 'free');

  const planInfo: PlanInfo = {
    id: planRow?.id || 'free',
    name: planRow?.name || 'Free',
    translationsPerDay: planRow?.translationsPerDay ?? 20,
    translationsPerMonth: planRow?.translationsPerMonth ?? 500,
    maxImageSizeBytes: planRow?.maxImageSizeBytes ?? 5242880,
    allowedModels: planRow?.allowedModels ? JSON.parse(planRow.allowedModels) : null,
    historySync: planRow?.historySync ?? false,
    priorityQueue: planRow?.priorityQueue ?? false,
    customProviders: planRow?.customProviders ?? false,
  };

  const profile: UserProfile = {
    id: userRow.id,
    email: userRow.email,
    name: userRow.name,
    role: userRow.role as 'user' | 'admin',
    plan: planInfo,
    usage,
    createdAt: userRow.createdAt,
  };

  return c.json(profile);
});

// ── PATCH /v1/user ──
user.patch('/', async (c) => {
  const body = await c.req.json();
  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const userId = c.get('userId');

  await db.update(users)
    .set({
      ...parsed.data,
      updatedAt: Math.floor(Date.now() / 1000),
    })
    .where(eq(users.id, userId));

  return c.json({ success: true });
});

// ── GET /v1/user/usage ──
user.get('/usage', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');
  const planId = c.get('userPlanId');

  const usage = await getUserUsage(db, userId, planId);
  return c.json(usage);
});

export default user;
