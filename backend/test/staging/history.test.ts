import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, apiJsonRetry, createTestUser, createUpgradedTestUser, getTestImage, runCleanups } from './helpers';

describe('Translation History', () => {
  let token: string;
  let hasHistory = false;

  beforeAll(async () => {
    const user = await createUpgradedTestUser('history');
    token = user.accessToken;

    // Attempt a translation so history has at least one entry.
    // May fail with 502 if provider rejects the tiny test image.
    const { status } = await apiJsonRetry('POST', '/v1/translate', {
      token,
      body: { image: getTestImage(), targetLanguage: 'en' },
    });
    hasHistory = status === 200;
  });

  afterAll(() => runCleanups());

  it('GET /v1/history returns paginated results', async () => {
    const { status, data } = await apiJsonRetry<{
      items: Array<{ id: string; originalText: string; translatedText: string }>;
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>('GET', '/v1/history', { token });

    expect(status).toBe(200);
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.pagination).toBeDefined();
    expect(data.pagination.page).toBe(1);

    if (hasHistory) {
      expect(data.items.length).toBeGreaterThanOrEqual(1);
      expect(data.pagination.total).toBeGreaterThanOrEqual(1);
    }
  });

  it('history items have complete shape', { skip: !true }, async () => {
    const { data } = await apiJsonRetry<{
      items: Array<{
        id: string;
        originalText: string;
        translatedText: string;
        sourceLanguage: string;
        targetLanguage: string;
        model: string;
        provider: string;
        createdAt: string | number;
      }>;
    }>('GET', '/v1/history', { token });

    if (data.items.length === 0) return; // no history to check shape

    const item = data.items[0];
    expect(item.id).toBeTruthy();
    expect(typeof item.originalText).toBe('string');
    expect(typeof item.translatedText).toBe('string');
    expect(typeof item.sourceLanguage).toBe('string');
    expect(typeof item.targetLanguage).toBe('string');
    expect(item.model).toBeTruthy();
    expect(item.provider).toBeTruthy();
  });

  it('GET /v1/history/:id returns 404 for non-existent ID', async () => {
    const { status } = await apiJsonRetry('GET', '/v1/history/nonexistent-id-xyz', { token });
    expect(status).toBe(404);
  });

  it('supports pagination with page and limit params', async () => {
    const { status, data } = await apiJsonRetry<{
      items: unknown[];
      pagination: { page: number; limit: number };
    }>('GET', '/v1/history?page=1&limit=5', { token });
    expect(status).toBe(200);
    expect(data.pagination.page).toBe(1);
    expect(data.pagination.limit).toBe(5);
    expect(data.items.length).toBeLessThanOrEqual(5);
  });

  it('cannot access another user\'s history', async () => {
    const other = await createTestUser('history-other');

    // Try to get history — should be empty (not seeing our user's data)
    const { data } = await apiJsonRetry<{ items: unknown[] }>('GET', '/v1/history', {
      token: other.accessToken,
    });
    expect(data.items.length).toBe(0);
  });

  it('history is unauthenticated returns 401', async () => {
    const { status } = await apiJson('GET', '/v1/history');
    expect(status).toBe(401);
  });
});
