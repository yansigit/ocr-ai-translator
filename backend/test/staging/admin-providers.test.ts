import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, getAdminToken, resetAdminToken, runCleanups } from './helpers';

describe('Admin — Providers Management', () => {
  let adminToken: string;
  const testProviderId = `staging-test-provider-${Date.now()}`;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  afterAll(async () => {
    try {
      await apiJson('DELETE', `/admin/providers/${testProviderId}`, { token: adminToken });
    } catch { /* ignore */ }
    resetAdminToken();
    await runCleanups();
  });

  it('GET /admin/providers returns provider list', async () => {
    const { status, data } = await apiJson<
      Array<{ id: string; name: string; baseUrl: string; models: string[]; isActive: boolean }>
    >('GET', '/admin/providers', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(1);
  });

  it('provider list does not expose API keys', async () => {
    const { data } = await apiJson<Array<Record<string, unknown>>>(
      'GET',
      '/admin/providers',
      { token: adminToken },
    );

    for (const p of data) {
      expect(p).not.toHaveProperty('apiKey');
      expect(p).not.toHaveProperty('apiKeyEncrypted');
    }
  });

  it('OpenRouter provider exists and is active', async () => {
    const { data } = await apiJson<Array<{ id: string; isActive: boolean }>>(
      'GET',
      '/admin/providers',
      { token: adminToken },
    );

    const openrouter = data.find((p) => p.id === 'openrouter');
    expect(openrouter).toBeDefined();
    expect(openrouter!.isActive).toBe(true);
  });

  it('POST /admin/providers creates a new provider', async () => {
    const { status } = await apiJson('POST', '/admin/providers', {
      token: adminToken,
      body: {
        id: testProviderId,
        name: 'Staging Test Provider',
        baseUrl: 'https://api.example.com/v1',
        apiKey: 'test-key-not-real',
        models: ['test-model-1'],
        priority: 1,
      },
    });
    expect([200, 201]).toContain(status);
  });

  it('PATCH /admin/providers/:id updates a provider', async () => {
    const { status } = await apiJson('PATCH', `/admin/providers/${testProviderId}`, {
      token: adminToken,
      body: { name: 'Updated Test Provider', priority: 50 },
    });
    expect(status).toBe(200);
  });

  it('POST /admin/providers/:id/test tests provider connectivity', async () => {
    // Test the real OpenRouter provider
    const { status, data } = await apiJson<{ success: boolean; model?: string; error?: string }>(
      'POST',
      '/admin/providers/openrouter/test',
      { token: adminToken },
    );
    expect(status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.model).toBeTruthy();
  });

  it('provider test fails for broken provider', async () => {
    const { data } = await apiJson<{ success: boolean; error?: string }>(
      'POST',
      `/admin/providers/${testProviderId}/test`,
      { token: adminToken },
    );
    // The test provider has a fake URL/key, so it should fail
    expect(data.success).toBe(false);
    expect(data.error).toBeTruthy();
  });

  it('DELETE /admin/providers/:id removes a provider', async () => {
    const { status } = await apiJson('DELETE', `/admin/providers/${testProviderId}`, {
      token: adminToken,
    });
    expect(status).toBe(200);
  });
});
