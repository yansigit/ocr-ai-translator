import Stripe from 'stripe';
import type { AppEnv } from '../env';
import type { Context } from 'hono';
import { ConfigurationError } from '../lib/errors';

export function getStripe(c: Context<AppEnv>): Stripe {
  return new Stripe(c.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-08-27.basil',
    httpClient: Stripe.createFetchHttpClient(),
  });
}

export async function createCheckoutSession(
  stripe: Stripe,
  params: {
    customerId: string;
    priceId: string;
    appUrl: string;
    successUrl?: string;
    cancelUrl?: string;
  },
): Promise<string> {
  const session = await stripe.checkout.sessions.create({
    customer: params.customerId,
    mode: 'subscription',
    line_items: [{ price: params.priceId, quantity: 1 }],
    success_url: params.successUrl || `${params.appUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: params.cancelUrl || `${params.appUrl}/cancel`,
    allow_promotion_codes: true,
  });

  if (!session.url) {
    throw new ConfigurationError('Stripe checkout session created without a redirect URL');
  }
  return session.url;
}

export async function createCustomerPortalSession(
  stripe: Stripe,
  customerId: string,
  returnUrl: string,
  flowData?: Stripe.BillingPortal.SessionCreateParams.FlowData,
): Promise<string> {
  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: customerId,
    return_url: returnUrl,
  };
  if (flowData) params.flow_data = flowData;
  const session = await stripe.billingPortal.sessions.create(params);
  return session.url;
}

export async function getOrCreateCustomer(
  stripe: Stripe,
  email: string,
  userId: string,
): Promise<string> {
  const existing = await stripe.customers.list({ email, limit: 1 });
  if (existing.data.length > 0) return existing.data[0].id;

  const customer = await stripe.customers.create({
    email,
    metadata: { userId },
  });

  return customer.id;
}

export async function verifyWebhookSignature(
  stripe: Stripe,
  body: string,
  signature: string,
  secret: string,
): Promise<Stripe.Event> {
  return stripe.webhooks.constructEventAsync(body, signature, secret);
}
