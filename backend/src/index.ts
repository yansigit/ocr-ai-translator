export { RateLimiterDO } from './durable-objects/rate-limiter';

import { Hono } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import type { AppEnv } from './env';
import * as schema from './db/schema';

// Middleware
import { corsMiddleware } from './middleware/cors';
import { errorHandler } from './middleware/error-handler';
import { authMiddleware, adminMiddleware } from './middleware/auth';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { usageMiddleware } from './middleware/usage';
import { guestRateLimitMiddleware } from './middleware/guest-rate-limit';
import { guestUsageMiddleware } from './middleware/guest-usage';
import { authRateLimit } from './middleware/auth-rate-limit';
import { emailVerifiedMiddleware } from './middleware/email-verified';

// Routes
import authRoutes from './routes/auth';
import guestTranslateRoutes from './routes/guest-translate';
import translateRoutes from './routes/translate';
import userRoutes from './routes/user';
import keysRoutes from './routes/keys';
import historyRoutes from './routes/history';
import providersRoutes from './routes/providers';
import billingRoutes from './routes/billing';
import stripeWebhookRoutes from './routes/stripe-webhook';

// Admin routes
import adminUsersRoutes from './routes/admin/users';
import adminAnalyticsRoutes from './routes/admin/analytics';
import adminProvidersRoutes from './routes/admin/providers';
import adminPlansRoutes from './routes/admin/plans';
import adminSystemRoutes from './routes/admin/system';

const app = new Hono<AppEnv>();

// ── Global middleware ──
app.onError(errorHandler);
app.use('*', corsMiddleware);

// ── Initialize Drizzle on every request ──
app.use('*', async (c, next) => {
  const db = drizzle(c.env.DB, { schema });
  c.set('db', db);
  await next();
});

// ── Public health check ──
app.get('/health', (c) => c.json({ status: 'ok', timestamp: Date.now() }));

// ── Auth routes (public, IP-rate-limited) ──
const authApp = new Hono<AppEnv>();
authApp.use('/register', authRateLimit({ endpoint: 'register', limit: 5, windowSeconds: 3600 }));
authApp.use('/login', authRateLimit({ endpoint: 'login', limit: 10, windowSeconds: 900 }));
authApp.use('/refresh', authRateLimit({ endpoint: 'refresh', limit: 30, windowSeconds: 3600 }));
authApp.use('/setup', authRateLimit({ endpoint: 'setup', limit: 3, windowSeconds: 3600 }));
authApp.use('/resend-verification', authRateLimit({ endpoint: 'resend-verification', limit: 3, windowSeconds: 3600 }));
authApp.use('/verification-status', authRateLimit({ endpoint: 'verification-status', limit: 30, windowSeconds: 300 }));
authApp.route('/', authRoutes);
app.route('/auth', authApp);

// ── Stripe webhook (public, raw body needed) ──
app.route('/webhooks/stripe', stripeWebhookRoutes);

// ── Guest (anonymous) API routes ──
const guest = new Hono<AppEnv>();
guest.use('*', guestRateLimitMiddleware);
guest.use('/translate', guestUsageMiddleware);
guest.route('/translate', guestTranslateRoutes);

app.route('/v1/guest', guest);

// ── Authenticated API routes ──
const api = new Hono<AppEnv>();
api.use('*', authMiddleware);

// Billing accessible without email verification (manage subscriptions while unverified)
api.route('/billing', billingRoutes);

// All other routes require email verification
api.use('*', emailVerifiedMiddleware);

// Rate limiting + usage guard on translate
api.use('/translate', rateLimitMiddleware);
api.use('/translate', usageMiddleware);
api.route('/translate', translateRoutes);

api.route('/user', userRoutes);
api.route('/keys', keysRoutes);
api.route('/history', historyRoutes);
api.route('/providers', providersRoutes);

app.route('/v1', api);

// ── Admin routes ──
const admin = new Hono<AppEnv>();
admin.use('*', authMiddleware);
admin.use('*', adminMiddleware);

admin.route('/users', adminUsersRoutes);
admin.route('/analytics', adminAnalyticsRoutes);
admin.route('/providers', adminProvidersRoutes);
admin.route('/plans', adminPlansRoutes);
admin.route('/system', adminSystemRoutes);

app.route('/admin', admin);

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: { DB: D1Database }, _ctx: ExecutionContext) {
    const db = drizzle(env.DB, { schema });
    const now = Math.floor(Date.now() / 1000);
    await db.run(
      sql`DELETE FROM rate_limit_counters WHERE expires_at < ${now}`,
    );
  },
};
