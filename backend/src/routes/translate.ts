import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { TranslateRequestSchema } from '../../../shared/schemas';
import { ValidationError } from '../lib/errors';
import { proxyTranslation } from '../services/ai-proxy';
import { logUsage, getUserUsage } from '../services/usage';
import { translationHistory } from '../db/schema';

const translate = new Hono<AppEnv>();

// ── POST /v1/translate ──
translate.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = TranslateRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0].message);
  }

  const request = parsed.data;
  const db = c.get('db');
  const userId = c.get('userId');
  const userPlanId = c.get('userPlanId');
  const apiKeyId = c.get('apiKeyId');

  // Validate image size
  const imageSizeBytes = Math.ceil((request.image.length * 3) / 4); // approximate base64 → bytes
  const maxImageSizeBytes = c.get('planMaxImageSizeBytes');
  if (maxImageSizeBytes && imageSizeBytes > maxImageSizeBytes) {
    throw new ValidationError(
      `Image size (${Math.round(imageSizeBytes / 1024)}KB) exceeds plan limit (${Math.round(maxImageSizeBytes / 1024)}KB)`,
    );
  }

  const startTime = Date.now();

  try {
    const { result, model, provider, inputTokens, outputTokens } = await proxyTranslation(
      request,
      {
        db,
        encryptionKey: c.env.ENCRYPTION_KEY,
        userPlanId,
      },
    );

    const latencyMs = Date.now() - startTime;

    // Log usage (fire-and-forget)
    c.executionCtx.waitUntil(
      logUsage(db, {
        userId,
        apiKeyId,
        model,
        provider,
        inputTokens,
        outputTokens,
        latencyMs,
        status: 'success',
        sourceLanguage: request.sourceLanguage,
        targetLanguage: request.targetLanguage,
        imageSizeBytes,
      }),
    );

    // Save to translation history (fire-and-forget) for plans with historySync
    const historySync = c.get('planHistorySync');
    if (historySync) {
      c.executionCtx.waitUntil(
        db.insert(translationHistory).values({
          userId,
          originalText: result.originalText,
          translatedText: result.translatedText,
          sourceLanguage: result.sourceLanguage,
          targetLanguage: result.targetLanguage,
          confidence: result.confidence,
          segments: JSON.stringify(result.segments),
          model,
          provider,
        }).catch(() => {}),
      );
    }

    // Get updated usage
    const usage = await getUserUsage(db, userId, userPlanId);

    return c.json({ result, usage });
  } catch (err) {
    const latencyMs = Date.now() - startTime;

    // Log error usage
    c.executionCtx.waitUntil(
      logUsage(db, {
        userId,
        apiKeyId,
        model: 'automatic',
        provider: 'unknown',
        inputTokens: 0,
        outputTokens: 0,
        latencyMs,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Unknown error',
        sourceLanguage: request.sourceLanguage,
        targetLanguage: request.targetLanguage,
        imageSizeBytes,
      }),
    );

    throw err;
  }
});

export default translate;
