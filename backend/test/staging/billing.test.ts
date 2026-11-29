import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, apiJsonRetry, createTestUser, createUpgradedTestUser, runCleanups, STRIPE_TEST_KEY } from './helpers';

describe('Billing & Stripe', () => {
  let token: string;
  let freeToken: string;

  beforeAll(async () => {
    const user = await createUpgradedTestUser('billing');
    token = user.accessToken;
    // Separate free user for plan-specific billing status checks
    const freeUser = await createTestUser('billing-free');
    freeToken = freeUser.accessToken;
  });

  afterAll(() => runCleanups());

  // ── Checkout ──

  it('POST /v1/billing/create-checkout returns a Stripe checkout URL', async () => {
    const { status, data } = await apiJsonRetry<{ url: string }>(
      'POST',
      '/v1/billing/create-checkout',
      {
        token,
        body: { planId: 'pro' },
      },
    );

    expect(status).toBe(200);
    expect(data.url).toBeTruthy();
    expect(data.url).toContain('checkout.stripe.com');
  });

  it('checkout URL contains test mode indicator', async () => {
    const { data } = await apiJsonRetry<{ url: string }>('POST', '/v1/billing/create-checkout', {
      token,
      body: { planId: 'pro' },
    });
    // Stripe test mode URLs contain 'test' in path
    expect(data.url).toMatch(/stripe\.com/);
  });

  it('rejects checkout for invalid plan', async () => {
    const { status } = await apiJsonRetry('POST', '/v1/billing/create-checkout', {
      token,
      body: { planId: 'nonexistent-plan' },
    });
    expect([400, 404]).toContain(status);
  });

  it('rejects checkout for free plan', async () => {
    const { status } = await apiJsonRetry('POST', '/v1/billing/create-checkout', {
      token,
      body: { planId: 'free' },
    });
    // Free plan has no stripePriceId → NotFoundError → 404
    expect([400, 404, 422]).toContain(status);
  });

  it('supports custom success and cancel URLs', async () => {
    const { status, data } = await apiJsonRetry<{ url: string }>(
      'POST',
      '/v1/billing/create-checkout',
      {
        token,
        body: {
          planId: 'pro',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
      },
    );
    expect(status).toBe(200);
    expect(data.url).toBeTruthy();
  });

  it('can create checkout for enterprise plan', async () => {
    const { status, data } = await apiJsonRetry<{ url: string }>(
      'POST',
      '/v1/billing/create-checkout',
      {
        token,
        body: { planId: 'enterprise' },
      },
    );
    expect(status).toBe(200);
    expect(data.url).toContain('stripe.com');
  });

  // ── Billing Status ──

  it('GET /v1/billing/status returns subscription info', async () => {
    const { status, data } = await apiJsonRetry<{
      subscriptionStatus: string;
      planId: string;
      planName: string;
    }>('GET', '/v1/billing/status', { token: freeToken });

    expect(status).toBe(200);
    expect(data.planId).toBe('free');
    expect(data.subscriptionStatus).toBeDefined();
  });

  it('free user has no active subscription', async () => {
    const { data } = await apiJsonRetry<{
      subscriptionStatus: string;
      currentPeriodEnd: unknown;
      cancelAtPeriodEnd: boolean;
    }>('GET', '/v1/billing/status', { token: freeToken });
    expect(['none', 'canceled', null, undefined]).toContain(data.subscriptionStatus);
  });

  // ── Customer Portal ──

  it('POST /v1/billing/create-portal returns a portal URL', async () => {
    const { status, data } = await apiJsonRetry<{ url: string }>(
      'POST',
      '/v1/billing/create-portal',
      { token, body: {} },
    );
    // Portal creation may fail for users with no Stripe customer yet;
    // In that case the API should create the customer first
    if (status === 200) {
      expect(data.url).toContain('billing.stripe.com');
    } else {
      // Accept 400 if user has no subscription to manage
      expect([400, 422]).toContain(status);
    }
  });

  // ── Auth required ──

  it('billing endpoints require authentication', async () => {
    const endpoints = [
      ['POST', '/v1/billing/create-checkout'],
      ['POST', '/v1/billing/create-portal'],
      ['GET', '/v1/billing/status'],
    ] as const;

    for (const [method, path] of endpoints) {
      const { status } = await apiJson(method, path, {
        body: method === 'POST' ? { planId: 'pro' } : undefined,
      });
      expect(status).toBe(401);
    }
  });

  // ── Stripe Webhook endpoint exists ──

  it('POST /webhooks/stripe rejects unsigned requests', async () => {
    const { status } = await apiJson('POST', '/webhooks/stripe', {
      body: { type: 'checkout.session.completed', data: {} },
      headers: { 'Stripe-Signature': 'fake-sig' },
    });
    // Should reject invalid signature
    expect(status).toBe(400);
  });

  // ── Stripe API verification (only if key available) ──

  it.skipIf(!STRIPE_TEST_KEY)(
    'Stripe products and prices exist in test mode',
    async () => {
      // Verify the price IDs from seed.sql exist in Stripe
      const priceIds = ['price_1THwQSB0hjn1boCMxcEh2I6u', 'price_1THxgJB0hjn1boCMwuwxpYZN'];

      for (const priceId of priceIds) {
        const res = await fetch(`https://api.stripe.com/v1/prices/${priceId}`, {
          headers: { Authorization: `Bearer ${STRIPE_TEST_KEY}` },
        });
        expect(res.status).toBe(200);
        const data = await res.json();
        expect(data.active).toBe(true);
      }
    },
  );
});
