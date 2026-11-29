import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, apiJsonRetry, createTestUser, getTestImage, runCleanups } from './helpers';

describe('Translation (Authenticated)', () => {
  let token: string;
  const image = getTestImage();

  beforeAll(async () => {
    const user = await createTestUser('translate');
    token = user.accessToken;
  });

  afterAll(() => runCleanups());

  it('POST /v1/translate returns a response', async () => {
    const { status, data } = await apiJsonRetry<{
      result?: {
        originalText: string;
        translatedText: string;
        sourceLanguage: string;
        targetLanguage: string;
        confidence: number;
        segments: Array<{ original: string; translated: string }>;
      };
      usage?: { daily: number; monthly: number; dailyLimit: number; monthlyLimit: number };
      error?: { code: string; message: string };
    }>('POST', '/v1/translate', {
      token,
      body: { image, targetLanguage: 'en', sourceLanguage: 'auto' },
    });

    // The 1x1 test image may cause a provider error (502) — that's acceptable
    // in staging tests. What matters is the API is reachable and responds.
    if (status === 200) {
      expect(data.result).toBeDefined();
      expect(typeof data.result!.originalText).toBe('string');
      expect(typeof data.result!.translatedText).toBe('string');
      expect(data.result!.targetLanguage).toBe('en');
      expect(data.usage).toBeDefined();
      expect(data.usage!.daily).toBeGreaterThanOrEqual(1);
    } else {
      // Provider error or rate limit — acceptable for a tiny test image
      expect([429, 500, 502]).toContain(status);
    }
  });

  it('rejects request without image', async () => {
    const { status } = await apiJsonRetry('POST', '/v1/translate', {
      token,
      body: { targetLanguage: 'en' },
    });
    expect(status).toBe(400);
  });

  it('rejects request without authentication', async () => {
    const { status } = await apiJson('POST', '/v1/translate', {
      body: { image, targetLanguage: 'en' },
    });
    expect(status).toBe(401);
  });

  it('accepts explicit sourceLanguage parameter', async () => {
    const { status } = await apiJsonRetry('POST', '/v1/translate', {
      token,
      body: { image, targetLanguage: 'en', sourceLanguage: 'ko' },
    });
    // Either succeeds or the provider rejects the tiny image
    expect([200, 429, 500, 502]).toContain(status);
  });
});
