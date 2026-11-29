import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import type { AppEnv } from '../../env';
import { featureFlags } from '../../db/schema';
import { UpdateFeatureFlagSchema } from '../../../../shared/schemas';
import { ValidationError } from '../../lib/errors';
import type { SystemHealth } from '../../../../shared/types';

const system = new Hono<AppEnv>();

// ── GET /admin/system/health ──
system.get('/health', async (c) => {
  let d1Status = 'healthy';
  let kvStatus = 'healthy';

  // Test D1
  try {
    await c.env.DB.prepare('SELECT 1').first();
  } catch {
    d1Status = 'unhealthy';
  }

  // Test KV
  try {
    await c.env.CACHE.get('__health_check__');
  } catch {
    kvStatus = 'unhealthy';
  }

  const status: SystemHealth['status'] =
    d1Status === 'unhealthy' ? 'unhealthy' :
      kvStatus === 'unhealthy' ? 'degraded' : 'healthy';

  const health: SystemHealth = {
    status,
    version: '0.1.0',
    environment: c.env.ENVIRONMENT,
    uptime: Date.now(),
    d1: { status: d1Status },
    kv: { status: kvStatus },
  };

  return c.json(health);
});

// ── GET /admin/flags ──
system.get('/flags', async (c) => {
  const db = c.get('db');
  const flags = await db.query.featureFlags.findMany();
  return c.json(flags);
});

// ── PATCH /admin/flags/:key ──
system.patch('/flags/:key', async (c) => {
  const key = c.req.param('key');
  const body = await c.req.json();
  const parsed = UpdateFeatureFlagSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const db = c.get('db');

  // Upsert
  const existing = await db.query.featureFlags.findFirst({
    where: eq(featureFlags.key, key),
  });

  if (existing) {
    await db.update(featureFlags)
      .set({
        value: parsed.data.value,
        description: parsed.data.description ?? existing.description,
        updatedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(featureFlags.key, key));
  } else {
    await db.insert(featureFlags).values({
      key,
      value: parsed.data.value,
      description: parsed.data.description,
    });
  }

  return c.json({ success: true });
});

// ── DELETE /admin/flags/:key ──
system.delete('/flags/:key', async (c) => {
  const key = c.req.param('key');
  const db = c.get('db');

  await db.delete(featureFlags).where(eq(featureFlags.key, key));

  return c.json({ success: true });
});

export default system;
