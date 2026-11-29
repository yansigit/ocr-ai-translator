import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { apiKeys } from '../db/schema';
import { generateApiKey, hashApiKey } from '../lib/hash';
import { CreateApiKeySchema } from '../../../shared/schemas';
import { ValidationError, NotFoundError, ForbiddenError } from '../lib/errors';
import type { ApiKeyInfo } from '../../../shared/types';

const keys = new Hono<AppEnv>();

// ── POST /v1/keys ──
keys.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = CreateApiKeySchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');
  const userId = c.get('userId');

  // Check key limit based on plan
  const existingKeys = await db.query.apiKeys.findMany({
    where: and(eq(apiKeys.userId, userId), eq(apiKeys.isRevoked, false)),
  });

  // Plan-based limits: free=1, pro=5, enterprise=20
  const planId = c.get('userPlanId');
  const keyLimits: Record<string, number> = { free: 1, pro: 5, enterprise: 20 };
  const maxKeys = keyLimits[planId] || 1;

  if (existingKeys.length >= maxKeys) {
    throw new ForbiddenError(`Your plan allows a maximum of ${maxKeys} API key(s)`);
  }

  const keyData = generateApiKey();
  const keyHash = await hashApiKey(keyData.raw);

  await db.insert(apiKeys).values({
    id: crypto.randomUUID(),
    userId,
    keyHash,
    keyPrefix: keyData.prefix,
    name: parsed.data.name,
  });

  // Return the raw key — this is the only time it's visible
  return c.json({ apiKey: keyData.raw, prefix: keyData.prefix, name: parsed.data.name }, 201);
});

// ── GET /v1/keys ──
keys.get('/', async (c) => {
  const db = c.get('db');
  const userId = c.get('userId');

  const userKeys = await db.query.apiKeys.findMany({
    where: and(eq(apiKeys.userId, userId), eq(apiKeys.isRevoked, false)),
  });

  const result: ApiKeyInfo[] = userKeys.map((k) => ({
    id: k.id,
    name: k.name,
    keyPrefix: k.keyPrefix,
    lastUsedAt: k.lastUsedAt,
    createdAt: k.createdAt,
  }));

  return c.json(result);
});

// ── DELETE /v1/keys/:id ──
keys.delete('/:id', async (c) => {
  const keyId = c.req.param('id');
  const db = c.get('db');
  const userId = c.get('userId');

  const key = await db.query.apiKeys.findFirst({
    where: and(eq(apiKeys.id, keyId), eq(apiKeys.userId, userId)),
  });

  if (!key) {
    throw new NotFoundError('API key');
  }

  await db.update(apiKeys)
    .set({ isRevoked: true })
    .where(eq(apiKeys.id, keyId));

  return c.json({ success: true });
});

export default keys;
