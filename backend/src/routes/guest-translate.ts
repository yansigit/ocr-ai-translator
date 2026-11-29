import { Hono } from 'hono';
import { sql } from 'drizzle-orm';
import type { AppEnv } from '../env';
import { TranslateRequestSchema } from '../../../shared/schemas';
import { ValidationError } from '../lib/errors';
import { proxyTranslation } from '../services/ai-proxy';

const GUEST_DAILY_LIMIT = 5;

const guestTranslate = new Hono<AppEnv>();

// ── POST /v1/guest/translate ──
guestTranslate.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = TranslateRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const request = parsed.data;

  // Enforce free plan image size limit (5MB)
  const imageSizeBytes = Math.ceil((request.image.length * 3) / 4);
  const GUEST_MAX_IMAGE_BYTES = 5_242_880;
  if (imageSizeBytes > GUEST_MAX_IMAGE_BYTES) {
    throw new ValidationError(
      `Image size (${Math.round(imageSizeBytes / 1024)}KB) exceeds limit (${Math.round(GUEST_MAX_IMAGE_BYTES / 1024)}KB)`,
    );
  }

  const db = c.get('db');
  const deviceId = c.get('guestDeviceId')!;

  const { result } = await proxyTranslation(request, {
    db,
    encryptionKey: c.env.ENCRYPTION_KEY,
    userPlanId: 'free',
  });

  // Use pre-read count from guestUsageMiddleware
  const currentCount = c.get('guestUsageCount') ?? 0;

  // Increment D1 usage counter (fire-and-forget)
  const now = Math.floor(Date.now() / 1000);
  const dayWindow = Math.floor(now / 86400);
  const key = `guest-usage:${deviceId}:daily`;
  const expiresAt = (dayWindow + 1) * 86400;

  c.executionCtx.waitUntil(
    db.run(sql`
      INSERT INTO rate_limit_counters ("key", "window", count, expires_at)
      VALUES (${key}, ${dayWindow}, 1, ${expiresAt})
      ON CONFLICT ("key", "window") DO UPDATE SET count = count + 1
    `),
  );

  return c.json({
    result,
    usage: {
      daily: currentCount + 1,
      monthly: 0,
      dailyLimit: GUEST_DAILY_LIMIT,
      monthlyLimit: 0,
    },
  });
});

export default guestTranslate;
