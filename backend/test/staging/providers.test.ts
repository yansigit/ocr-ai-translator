import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, apiJsonRetry, createUpgradedTestUser, runCleanups } from './helpers';

describe('Providers (User)', () => {
  let token: string;

  beforeAll(async () => {
    const user = await createUpgradedTestUser('providers');
    token = user.accessToken;
  });

  afterAll(() => runCleanups());

  it('GET /v1/providers returns available providers', async () => {
    const { status, data } = await apiJsonRetry<
      Array<{ id: string; name: string; models: string[] }>
    >('GET', '/v1/providers', { token });

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(1);
  });

  it('providers include models array', async () => {
    const { status, data } = await apiJsonRetry<Array<{ id: string; models: string[] }>>(
      'GET',
      '/v1/providers',
      { token },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    for (const provider of data) {
      expect(provider.id).toBeTruthy();
      expect(Array.isArray(provider.models)).toBe(true);
    }
  });

  it('providers do not expose API keys', async () => {
    const { status, data } = await apiJsonRetry<Array<Record<string, unknown>>>(
      'GET',
      '/v1/providers',
      { token },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    for (const provider of data) {
      expect(provider).not.toHaveProperty('apiKey');
      expect(provider).not.toHaveProperty('apiKeyEncrypted');
    }
  });

  it('OpenRouter provider is configured', async () => {
    const { status, data } = await apiJsonRetry<Array<{ id: string; name: string }>>(
      'GET',
      '/v1/providers',
      { token },
    );

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    const openrouter = data.find((p) => p.id === 'openrouter');
    expect(openrouter).toBeDefined();
    expect(openrouter!.name).toContain('OpenRouter');
  });

  it('unauthenticated request returns 401', async () => {
    const { status } = await apiJson('GET', '/v1/providers');
    expect(status).toBe(401);
  });
});
