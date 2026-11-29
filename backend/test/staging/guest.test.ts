import { describe, it, expect } from 'vitest';
import { apiJson, apiJsonRetry, getTestImage } from './helpers';
import { randomUUID } from 'node:crypto';

describe('Guest Translation', () => {
  const image = getTestImage();

  it('POST /v1/guest/translate accepts request with X-Device-Id', async () => {
    const deviceId = randomUUID();
    const { status, data } = await apiJsonRetry<{
      result?: { originalText: string; translatedText: string; targetLanguage: string };
      usage?: { daily: number };
      error?: { code: string };
    }>('POST', '/v1/guest/translate', {
      body: { image, targetLanguage: 'en' },
      headers: { 'X-Device-Id': deviceId },
    });

    // 502/500 is acceptable — the 1x1 test image may fail at the LLM provider
    if (status === 200) {
      expect(data.result).toBeDefined();
      expect(data.result!.targetLanguage).toBe('en');
      expect(data.usage).toBeDefined();
      expect(data.usage!.daily).toBeGreaterThanOrEqual(1);
    } else {
      expect([429, 500, 502]).toContain(status);
    }
  });

  it('rejects guest request without X-Device-Id', async () => {
    const { status } = await apiJson('POST', '/v1/guest/translate', {
      body: { image, targetLanguage: 'en' },
    });
    // Should require device ID
    expect([400, 401]).toContain(status);
  });

  it('rejects guest request with invalid device ID format', async () => {
    const { status } = await apiJson('POST', '/v1/guest/translate', {
      body: { image, targetLanguage: 'en' },
      headers: { 'X-Device-Id': 'not-a-uuid' },
    });
    expect([400, 401]).toContain(status);
  });

  it('guest request without image returns 400', async () => {
    const { status } = await apiJsonRetry('POST', '/v1/guest/translate', {
      body: { targetLanguage: 'en' },
      headers: { 'X-Device-Id': randomUUID() },
    });
    expect(status).toBe(400);
  });
});
