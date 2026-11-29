import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, apiJsonRetry, createTestUser, createUpgradedTestUser, runCleanups } from './helpers';

describe('API Keys', () => {
  let token: string;

  beforeAll(async () => {
    const user = await createUpgradedTestUser('apikeys');
    token = user.accessToken;
  });

  afterAll(() => runCleanups());

  it('POST /v1/keys creates a new API key', async () => {
    const { status, data } = await apiJsonRetry<{
      apiKey: string;
      prefix: string;
      name: string;
    }>('POST', '/v1/keys', {
      token,
      body: { name: 'Test Key' },
    });

    expect([200, 201]).toContain(status);
    expect(data.apiKey).toBeTruthy();
    expect(data.prefix).toBeTruthy();
    expect(data.name).toBe('Test Key');
    // API key should be a non-trivial string
    expect(data.apiKey.length).toBeGreaterThan(20);
  });

  it('GET /v1/keys lists created keys', async () => {
    const { status, data } = await apiJsonRetry<
      Array<{ id: string; name: string; keyPrefix: string; createdAt: string | number }>
    >('GET', '/v1/keys', { token });

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(1);

    const key = data[0];
    expect(key.id).toBeTruthy();
    expect(key.name).toBeTruthy();
    expect(key.keyPrefix).toBeTruthy();
  });

  it('API key does not expose the full hash', async () => {
    const { status, data } = await apiJsonRetry<Array<Record<string, unknown>>>('GET', '/v1/keys', { token });
    expect(status).toBe(200);
    for (const key of data) {
      expect(key).not.toHaveProperty('keyHash');
      expect(key).not.toHaveProperty('apiKey');
    }
  });

  it('can authenticate with the created API key', async () => {
    // Create a fresh key
    const { status: createStatus, data: created } = await apiJsonRetry<{ apiKey: string }>('POST', '/v1/keys', {
      token,
      body: { name: 'Auth Test Key' },
    });
    expect([200, 201]).toContain(createStatus);
    expect(created.apiKey).toBeTruthy();

    // Use the API key to access a protected endpoint
    const { status, data } = await apiJsonRetry<{ id: string; email: string }>(
      'GET',
      '/v1/user',
      { apiKey: created.apiKey },
    );
    expect(status).toBe(200);
    expect(data.email).toBeTruthy();
  });

  it('DELETE /v1/keys/:id revokes a key', async () => {
    // Create a key to revoke
    const { status: createStatus, data: created } = await apiJsonRetry<{ apiKey: string }>('POST', '/v1/keys', {
      token,
      body: { name: 'To Revoke' },
    });
    expect([200, 201]).toContain(createStatus);

    // List keys to get the ID
    const { status: listStatus, data: keys } = await apiJsonRetry<Array<{ id: string; name: string }>>(
      'GET',
      '/v1/keys',
      { token },
    );
    expect(listStatus).toBe(200);
    expect(Array.isArray(keys)).toBe(true);
    const toRevoke = keys.find((k) => k.name === 'To Revoke');
    expect(toRevoke).toBeDefined();

    // Revoke
    const { status } = await apiJsonRetry('DELETE', `/v1/keys/${toRevoke!.id}`, { token });
    expect(status).toBe(200);

    // Revoked key should no longer work
    const { status: authStatus } = await apiJsonRetry('GET', '/v1/user', {
      apiKey: created.apiKey,
    });
    expect(authStatus).toBe(401);
  });

  it('free plan limits API key count', async () => {
    // Use a separate free-tier user to test plan-based key limits
    const freeUser = await createTestUser('apikeys-free');
    const results: number[] = [];
    for (let i = 0; i < 3; i++) {
      const { status } = await apiJsonRetry('POST', '/v1/keys', {
        token: freeUser.accessToken,
        body: { name: `Limit Test ${i}` },
      });
      results.push(status);
    }
    // Free plan allows 1 key — at least one should be rejected
    const hasRejection = results.some((s) => s === 403 || s === 429);
    expect(hasRejection).toBe(true);
  });

  it('rejects key creation without auth', async () => {
    const { status } = await apiJson('POST', '/v1/keys', {
      body: { name: 'Unauthed' },
    });
    expect(status).toBe(401);
  });
});
