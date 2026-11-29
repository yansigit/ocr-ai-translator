import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { users, plans } from '../db/schema';
import { getStripe, createCheckoutSession, createCustomerPortalSession, getOrCreateCustomer } from '../services/stripe';
import { CreateCheckoutSchema, CreatePortalSchema } from '../../../shared/schemas';
import { NotFoundError, ValidationError } from '../lib/errors';
import type { BillingStatus } from '../../../shared/types';
import type Stripe from 'stripe';

const billing = new Hono<AppEnv>();

// ── POST /v1/billing/create-checkout ──
billing.post('/create-checkout', async (c) => {
  const body = await c.req.json();
  const parsed = CreateCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const userId = c.get('userId');
  const stripe = getStripe(c);

  // Get user
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) throw new NotFoundError('User');

  // Get plan + price
  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, parsed.data.planId),
  });
  if (!plan?.stripePriceId) {
    throw new NotFoundError('Plan');
  }

  // Get or create Stripe customer
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    customerId = await getOrCreateCustomer(stripe, user.email, userId);
    await db.update(users)
      .set({ stripeCustomerId: customerId, updatedAt: Math.floor(Date.now() / 1000) })
      .where(eq(users.id, userId));
  }

  const url = await createCheckoutSession(stripe, {
    customerId,
    priceId: plan.stripePriceId,
    appUrl: c.env.APP_URL || 'https://translator.kimchigoose.com',
    successUrl: parsed.data.successUrl,
    cancelUrl: parsed.data.cancelUrl,
  });

  return c.json({ url });
});

// ── POST /v1/billing/create-portal ──
billing.post('/create-portal', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');
  const stripe = getStripe(c);

  const body = await c.req.json().catch(() => ({}));
  const parsed = CreatePortalSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user?.stripeCustomerId) {
    throw new NotFoundError('No billing account found');
  }

  const returnUrl = c.env.APP_URL ? `${c.env.APP_URL}/settings` : 'https://translator.kimchigoose.com/settings';
  let flowData: Stripe.BillingPortal.SessionCreateParams.FlowData | undefined;

  if (parsed.data.flow === 'upgrade') {
    if (!user.stripeSubscriptionId) {
      throw new ValidationError('No active subscription to upgrade');
    }
    const plan = await db.query.plans.findFirst({
      where: eq(plans.id, parsed.data.planId!),
    });
    if (!plan?.stripePriceId) {
      throw new NotFoundError('Plan');
    }
    const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
    const itemId = subscription.items.data[0]?.id;
    if (!itemId) {
      throw new ValidationError('No subscription item found');
    }
    flowData = {
      type: 'subscription_update_confirm',
      subscription_update_confirm: {
        subscription: user.stripeSubscriptionId,
        items: [{ id: itemId, price: plan.stripePriceId }],
      },
    };
  } else if (parsed.data.flow === 'cancel') {
    if (!user.stripeSubscriptionId) {
      throw new ValidationError('No active subscription to cancel');
    }
    flowData = {
      type: 'subscription_cancel',
      subscription_cancel: {
        subscription: user.stripeSubscriptionId,
      },
    };
  } else if (parsed.data.flow === 'payment_update') {
    flowData = {
      type: 'payment_method_update',
    };
  }

  const url = await createCustomerPortalSession(stripe, user.stripeCustomerId, returnUrl, flowData);
  return c.json({ url });
});

// ── GET /v1/billing/status ──
billing.get('/status', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
  });
  if (!user) throw new NotFoundError('User');

  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, user.planId || 'free'),
  });

  let cancelAtPeriodEnd = false;
  if (user.stripeSubscriptionId) {
    const stripe = getStripe(c);
    const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
    cancelAtPeriodEnd = subscription.cancel_at_period_end;
  }

  const status: BillingStatus = {
    subscriptionStatus: user.subscriptionStatus as BillingStatus['subscriptionStatus'],
    planId: user.planId || 'free',
    planName: plan?.name || 'Free',
    currentPeriodEnd: user.subscriptionEndsAt,
    cancelAtPeriodEnd,
  };

  return c.json(status);
});

export default billing;
