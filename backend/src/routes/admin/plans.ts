import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { Context } from 'hono';
import type { AppEnv } from '../../env';
import { plans } from '../../db/schema';
import { CreatePlanSchema, UpdatePlanSchema } from '../../../../shared/schemas';
import { NotFoundError, ValidationError, ConflictError } from '../../lib/errors';
import { getStripe } from '../../services/stripe';

async function validateStripePriceId(c: Context<AppEnv>, priceId: string): Promise<void> {
  const stripe = getStripe(c);
  try {
    const price = await stripe.prices.retrieve(priceId);
    if (!price.active) {
      throw new ValidationError(`Stripe price ${priceId} exists but is inactive`);
    }
  } catch (err) {
    if (err instanceof ValidationError) throw err;
    throw new ValidationError(`Invalid Stripe price ID: ${priceId}`);
  }
}

const adminPlans = new Hono<AppEnv>();

// ── GET /admin/plans ──
adminPlans.get('/', async (c) => {
  const db = c.get('db');
  const allPlans = await db.query.plans.findMany();

  return c.json(
    allPlans.map((p) => ({
      ...p,
      allowedModels: p.allowedModels ? JSON.parse(p.allowedModels) : null,
    })),
  );
});

// ── POST /admin/plans ──
adminPlans.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = CreatePlanSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  // Validate Stripe price if provided
  if (parsed.data.stripePriceId) {
    await validateStripePriceId(c, parsed.data.stripePriceId);
  }

  const db = c.get('db');

  // Check for duplicate ID
  const existing = await db.query.plans.findFirst({
    where: eq(plans.id, parsed.data.id),
  });
  if (existing) {
    throw new ConflictError('A plan with this ID already exists');
  }

  await db.insert(plans).values({
    id: parsed.data.id,
    name: parsed.data.name,
    stripePriceId: parsed.data.stripePriceId || null,
    priceCents: parsed.data.priceCents,
    billingInterval: parsed.data.billingInterval,
    translationsPerDay: parsed.data.translationsPerDay,
    translationsPerMonth: parsed.data.translationsPerMonth,
    maxImageSizeBytes: parsed.data.maxImageSizeBytes,
    allowedModels: parsed.data.allowedModels ? JSON.stringify(parsed.data.allowedModels) : null,
    historySync: parsed.data.historySync,
    priorityQueue: parsed.data.priorityQueue,
    customProviders: parsed.data.customProviders,
  });

  return c.json({ success: true }, 201);
});

// ── PATCH /admin/plans/:id ──
adminPlans.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = UpdatePlanSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  // Validate Stripe price if being updated
  if (parsed.data.stripePriceId) {
    await validateStripePriceId(c, parsed.data.stripePriceId);
  }

  const db = c.get('db');
  const existing = await db.query.plans.findFirst({
    where: eq(plans.id, id),
  });
  if (!existing) throw new NotFoundError('Plan');

  const updateData: Record<string, unknown> = {};
  const data = parsed.data;

  if (data.name !== undefined) updateData.name = data.name;
  if (data.stripePriceId !== undefined) updateData.stripePriceId = data.stripePriceId;
  if (data.priceCents !== undefined) updateData.priceCents = data.priceCents;
  if (data.billingInterval !== undefined) updateData.billingInterval = data.billingInterval;
  if (data.translationsPerDay !== undefined) updateData.translationsPerDay = data.translationsPerDay;
  if (data.translationsPerMonth !== undefined) updateData.translationsPerMonth = data.translationsPerMonth;
  if (data.maxImageSizeBytes !== undefined) updateData.maxImageSizeBytes = data.maxImageSizeBytes;
  if (data.allowedModels !== undefined) updateData.allowedModels = data.allowedModels ? JSON.stringify(data.allowedModels) : null;
  if (data.historySync !== undefined) updateData.historySync = data.historySync;
  if (data.priorityQueue !== undefined) updateData.priorityQueue = data.priorityQueue;
  if (data.customProviders !== undefined) updateData.customProviders = data.customProviders;

  if (Object.keys(updateData).length > 0) {
    await db.update(plans).set(updateData).where(eq(plans.id, id));
    // Invalidate plan cache — await to prevent stale reads
    await c.env.CACHE.delete(`plan:${id}`);
  }

  return c.json({ success: true });
});

// ── DELETE /admin/plans/:id (soft disable) ──
adminPlans.delete('/:id', async (c) => {
  const id = c.req.param('id');
  if (id === 'free') {
    throw new ValidationError('Cannot delete the free plan');
  }

  const db = c.get('db');
  await db.update(plans)
    .set({ isActive: false })
    .where(eq(plans.id, id));

  await c.env.CACHE.delete(`plan:${id}`);

  return c.json({ success: true });
});

export default adminPlans;
