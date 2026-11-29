import { Hono } from 'hono';
import { eq, sql } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { users, apiKeys } from '../db/schema';
import { hashPassword, verifyPassword, generateApiKey, hashApiKey } from '../lib/hash';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { RegisterSchema, LoginSchema, RefreshSchema, VerifyEmailSchema } from '../../../shared/schemas';
import { UnauthorizedError, ConflictError, ValidationError, NotFoundError, ForbiddenError, ConfigurationError } from '../lib/errors';
import { sendVerificationEmail } from '../services/email';

const auth = new Hono<AppEnv>();

// ── POST /auth/register ──
auth.post('/register', async (c) => {
  const body = await c.req.json();
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const { email, password, name } = parsed.data;
  const db = c.get('db');

  // Check for existing user
  const existing = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  // Hash password and create user
  const passwordHash = await hashPassword(password);
  const userId = crypto.randomUUID();
  const verificationToken = crypto.randomUUID();
  const verificationExpires = Math.floor(Date.now() / 1000) + 86400; // 24 hours

  await db.insert(users).values({
    id: userId,
    email: email.toLowerCase(),
    passwordHash,
    name: name || null,
    planId: 'free',
    emailVerificationToken: verificationToken,
    emailVerificationExpires: verificationExpires,
  });

  // Send verification email (fire-and-forget so registration isn't blocked)
  const apiOrigin = new URL(c.req.url).origin;
  c.executionCtx.waitUntil(
    sendVerificationEmail(
      c.env.MAILJET_API_KEY,
      c.env.MAILJET_SECRET_KEY,
      c.env.SENDER_EMAIL,
      email.toLowerCase(),
      verificationToken,
      apiOrigin,
    ).catch((err) => console.error('Failed to send verification email:', err)),
  );

  // Generate tokens
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({ sub: userId, role: 'user', planId: 'free' }, c.env.JWT_SECRET),
    signRefreshToken(userId, c.env.JWT_SECRET),
  ]);

  // Store refresh token in KV
  const decoded = await verifyRefreshToken(refreshToken, c.env.JWT_SECRET);
  await c.env.SESSIONS.put(`refresh:${decoded.jti}`, userId, { expirationTtl: 604800 }); // 7 days

  return c.json({
    accessToken,
    refreshToken,
    expiresIn: 900, // 15 minutes
    user: {
      id: userId,
      email: email.toLowerCase(),
      name: name || null,
      role: 'user' as const,
      planId: 'free',
      emailVerified: false,
    },
  }, 201);
});

// ── POST /auth/login ──
auth.post('/login', async (c) => {
  const body = await c.req.json();
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const { email, password } = parsed.data;
  const db = c.get('db');

  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  if (user.isBanned) {
    throw new UnauthorizedError('Account suspended: ' + (user.banReason || 'Contact support'));
  }

  // Generate tokens
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({ sub: user.id, role: user.role as 'user' | 'admin', planId: user.planId || 'free' }, c.env.JWT_SECRET),
    signRefreshToken(user.id, c.env.JWT_SECRET),
  ]);

  // Store refresh token
  const decoded = await verifyRefreshToken(refreshToken, c.env.JWT_SECRET);
  await c.env.SESSIONS.put(`refresh:${decoded.jti}`, user.id, { expirationTtl: 604800 });

  return c.json({
    accessToken,
    refreshToken,
    expiresIn: 900,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      planId: user.planId || 'free',
      emailVerified: !!user.emailVerified,
    },
  });
});

// ── POST /auth/refresh ──
auth.post('/refresh', async (c) => {
  const body = await c.req.json();
  const parsed = RefreshSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError('Refresh token is required');
  }

  const { refreshToken } = parsed.data;

  let decoded: { sub: string; jti: string };
  try {
    decoded = await verifyRefreshToken(refreshToken, c.env.JWT_SECRET);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  // Check if refresh token is still valid in KV (single-use)
  const storedUserId = await c.env.SESSIONS.get(`refresh:${decoded.jti}`);
  if (!storedUserId || storedUserId !== decoded.sub) {
    throw new UnauthorizedError('Refresh token has been revoked');
  }

  // Delete old refresh token (single-use)
  await c.env.SESSIONS.delete(`refresh:${decoded.jti}`);

  // Look up user for current role/plan
  const db = c.get('db');
  const user = await db.query.users.findFirst({
    where: eq(users.id, decoded.sub),
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  if (user.isBanned) {
    throw new UnauthorizedError('Account suspended');
  }

  // Generate new tokens
  const [newAccessToken, newRefreshToken] = await Promise.all([
    signAccessToken({ sub: user.id, role: user.role as 'user' | 'admin', planId: user.planId || 'free' }, c.env.JWT_SECRET),
    signRefreshToken(user.id, c.env.JWT_SECRET),
  ]);

  const newDecoded = await verifyRefreshToken(newRefreshToken, c.env.JWT_SECRET);
  await c.env.SESSIONS.put(`refresh:${newDecoded.jti}`, user.id, { expirationTtl: 604800 });

  return c.json({
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    expiresIn: 900,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      planId: user.planId || 'free',
      emailVerified: !!user.emailVerified,
    },
  });
});

// ── GET /auth/verify-email ──
auth.get('/verify-email', async (c) => {
  const token = c.req.query('token');
  const appUrl = c.env.APP_URL;

  if (!token) {
    return c.redirect(`${appUrl}/verified?status=error`);
  }

  const db = c.get('db');
  const now = Math.floor(Date.now() / 1000);

  const user = await db.query.users.findFirst({
    where: eq(users.emailVerificationToken, token),
  });

  if (!user) {
    return c.redirect(`${appUrl}/verified?status=invalid`);
  }

  if (user.emailVerified) {
    return c.redirect(`${appUrl}/verified?status=already`);
  }

  if (user.emailVerificationExpires && user.emailVerificationExpires < now) {
    return c.redirect(`${appUrl}/verified?status=expired`);
  }

  await db.update(users)
    .set({
      emailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
      updatedAt: now,
    })
    .where(eq(users.id, user.id));

  return c.redirect(`${appUrl}/verified?status=success`);
});

// ── POST /auth/resend-verification ──
auth.post('/resend-verification', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing authentication');
  }

  const { verifyAccessToken } = await import('../lib/jwt');
  const payload = await verifyAccessToken(authHeader.slice(7), c.env.JWT_SECRET).catch(() => {
    throw new UnauthorizedError('Invalid or expired token');
  });

  const db = c.get('db');
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.sub),
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  if (user.emailVerified) {
    return c.json({ message: 'Email already verified' });
  }

  const verificationToken = crypto.randomUUID();
  const verificationExpires = Math.floor(Date.now() / 1000) + 86400; // 24 hours

  await db.update(users)
    .set({
      emailVerificationToken: verificationToken,
      emailVerificationExpires: verificationExpires,
      updatedAt: Math.floor(Date.now() / 1000),
    })
    .where(eq(users.id, user.id));

  await sendVerificationEmail(
    c.env.MAILJET_API_KEY,
    c.env.MAILJET_SECRET_KEY,
    c.env.SENDER_EMAIL,
    user.email,
    verificationToken,
    new URL(c.req.url).origin,
  );

  return c.json({ message: 'Verification email sent' });
});

// ── GET /auth/verification-status ──
// Lightweight endpoint for extension polling (10s interval)
auth.get('/verification-status', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing authentication');
  }

  const { verifyAccessToken } = await import('../lib/jwt');
  const payload = await verifyAccessToken(authHeader.slice(7), c.env.JWT_SECRET).catch(() => {
    throw new UnauthorizedError('Invalid or expired token');
  });

  const db = c.get('db');
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.sub),
    columns: { emailVerified: true },
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  return c.json({ verified: !!user.emailVerified });
});

// ── POST /auth/setup ──
// One-time admin account creation. Only works when zero admin accounts exist.
auth.post('/setup', async (c) => {
  // Validate secrets are configured before any DB writes
  if (!c.env.JWT_SECRET?.trim()) {
    throw new ConfigurationError('JWT_SECRET is not configured. Set it via `wrangler secret put JWT_SECRET`.');
  }

  const db = c.get('db');

  // Ensure default plans exist (required for FK constraint)
  await db.run(sql`INSERT OR IGNORE INTO plans (id, name, price_cents, translations_per_day, translations_per_month, max_image_size_bytes, is_active, created_at) VALUES ('free', 'Free', 0, 5, 150, 5242880, 1, unixepoch()), ('enterprise', 'Enterprise', 2500, 480, 4800, 52428800, 1, unixepoch())`);

  // Check if any admin already exists
  const adminCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.role, 'admin'));

  if ((adminCount[0]?.count ?? 0) > 0) {
    throw new ForbiddenError('Setup has already been completed. An admin account exists.');
  }

  const body = await c.req.json();
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const { email, password, name } = parsed.data;

  const passwordHash = await hashPassword(password);
  const userId = crypto.randomUUID();

  await db.insert(users).values({
    id: userId,
    email: email.toLowerCase(),
    passwordHash,
    name: name || null,
    role: 'admin',
    planId: 'enterprise',
  });

  // Generate API key
  const keyData = generateApiKey();
  const keyHash = await hashApiKey(keyData.raw);
  await db.insert(apiKeys).values({
    id: crypto.randomUUID(),
    userId,
    keyHash,
    keyPrefix: keyData.prefix,
    name: 'Admin Default',
  });

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken({ sub: userId, role: 'admin', planId: 'enterprise' }, c.env.JWT_SECRET),
    signRefreshToken(userId, c.env.JWT_SECRET),
  ]);

  const decoded = await verifyRefreshToken(refreshToken, c.env.JWT_SECRET);
  await c.env.SESSIONS.put(`refresh:${decoded.jti}`, userId, { expirationTtl: 604800 });

  return c.json({
    accessToken,
    refreshToken,
    apiKey: keyData.raw,
    expiresIn: 900,
    user: {
      id: userId,
      email: email.toLowerCase(),
      name: name || null,
      role: 'admin' as const,
      planId: 'enterprise',
    },
    message: 'Admin account created successfully. This endpoint is now disabled.',
  }, 201);
});

// ── GET /auth/setup/status ──
// Check whether initial setup has been completed.
auth.get('/setup/status', async (c) => {
  const db = c.get('db');
  const adminCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(eq(users.role, 'admin'));

  const needsSetup = (adminCount[0]?.count ?? 0) === 0;
  return c.json({ needsSetup });
});

export default auth;
