import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { users, plans } from '../db/schema';
import { verifyWebhookSignature, getStripe } from '../services/stripe';
import type Stripe from 'stripe';

const stripeWebhook = new Hono<AppEnv>();

// ── POST /webhooks/stripe ──
stripeWebhook.post('/', async (c) => {
  const body = await c.req.text();
  const signature = c.req.header('stripe-signature');
  if (!signature) {
    return c.json({ error: 'Missing signature' }, 400);
  }

  const stripe = getStripe(c);
  let event: Stripe.Event;

  try {
    event = await verifyWebhookSignature(stripe, body, signature, c.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return c.json({ error: 'Invalid signature' }, 400);
  }

  // ── Idempotency: skip already-processed events ──
  const idempotencyKey = `webhook:stripe:${event.id}`;
  const alreadyProcessed = await c.env.CACHE.get(idempotencyKey);
  if (alreadyProcessed) {
    return c.json({ received: true });
  }

  const db = c.get('db');

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode !== 'subscription') break;

      const customerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      // Get subscription details
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const priceId = subscription.items.data[0]?.price.id;

      // Find plan by Stripe price ID
      const plan = await db.query.plans.findFirst({
        where: eq(plans.stripePriceId, priceId),
      });

      if (plan) {
        await db.update(users)
          .set({
            planId: plan.id,
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            subscriptionStatus: 'active',
            subscriptionEndsAt: (subscription as unknown as { current_period_end: number }).current_period_end,
            updatedAt: Math.floor(Date.now() / 1000),
          })
          .where(eq(users.stripeCustomerId, customerId));
      }
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;
      const priceId = subscription.items.data[0]?.price.id;

      const plan = await db.query.plans.findFirst({
        where: eq(plans.stripePriceId, priceId),
      });

      const statusMap: Record<string, 'active' | 'past_due' | 'canceled' | 'trialing' | 'none'> = {
        active: 'active',
        past_due: 'past_due',
        canceled: 'canceled',
        trialing: 'trialing',
        incomplete: 'none',
        incomplete_expired: 'none',
        unpaid: 'past_due',
        paused: 'canceled',
      };

      await db.update(users)
        .set({
          planId: plan?.id || 'free',
          subscriptionStatus: statusMap[subscription.status] || 'none',
          subscriptionEndsAt: (subscription as unknown as { current_period_end: number }).current_period_end,
          updatedAt: Math.floor(Date.now() / 1000),
        })
        .where(eq(users.stripeCustomerId, customerId));
      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      await db.update(users)
        .set({
          planId: 'free',
          subscriptionStatus: 'canceled',
          stripeSubscriptionId: null,
          subscriptionEndsAt: (subscription as unknown as { current_period_end: number }).current_period_end,
          updatedAt: Math.floor(Date.now() / 1000),
        })
        .where(eq(users.stripeCustomerId, customerId));
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      await db.update(users)
        .set({
          subscriptionStatus: 'past_due',
          updatedAt: Math.floor(Date.now() / 1000),
        })
        .where(eq(users.stripeCustomerId, customerId));
      break;
    }

    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = invoice.customer as string;

      // Clear past_due status on successful payment
      const user = await db.query.users.findFirst({
        where: eq(users.stripeCustomerId, customerId as string),
      });

      if (user?.subscriptionStatus === 'past_due') {
        await db.update(users)
          .set({
            subscriptionStatus: 'active',
            updatedAt: Math.floor(Date.now() / 1000),
          })
          .where(eq(users.stripeCustomerId, customerId));
      }
      break;
    }
  }

  // ── Mark event as processed (24h TTL) ──
  c.executionCtx.waitUntil(
    c.env.CACHE.put(idempotencyKey, '1', { expirationTtl: 86400 }),
  );

  return c.json({ received: true });
});

export default stripeWebhook;
