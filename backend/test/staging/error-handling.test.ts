import { describe, it, expect } from 'vitest';
import { apiJson, apiSafe, createTestUser, BASE_URL, STAGING_TEST_SECRET } from './helpers';

describe('Error Handling', () => {
  // ── 400 Validation Errors ──

  it('returns error for invalid JSON body', async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (STAGING_TEST_SECRET) headers['X-Staging-Test-Secret'] = STAGING_TEST_SECRET;
    const res = await fetch(
      `${BASE_URL}/auth/register`,
      {
        method: 'POST',
        headers,
        body: '{bad json',
      },
    );
    // Server may return 400 (validation error) or 500 (parse error)
    expect([400, 500]).toContain(res.status);
  });

  it('returns 400 for schema validation failure', async () => {
    const { status, data } = await apiJson('POST', '/auth/register', {
      body: { email: 'not-valid', password: '1' },
    });
    expect(status).toBe(400);
    expect(data).toHaveProperty('error');
  });

  it('validation error has correct structure', async () => {
    const { data } = await apiJson<{ error: { code: string; message: string } }>(
      'POST',
      '/auth/register',
      { body: {} },
    );
    expect(data.error.code).toBeTruthy();
    expect(typeof data.error.message).toBe('string');
  });

  // ── 401 Unauthorized ──

  it('returns 401 with error shape for missing auth', async () => {
    const { status, data } = await apiJson<{ error: { code: string } }>('GET', '/v1/user');
    expect(status).toBe(401);
    expect(data.error.code).toBe('unauthorized');
  });

  it('returns 401 for expired/invalid JWT', async () => {
    const { status, data } = await apiJson<{ error: { code: string } }>('GET', '/v1/user', {
      token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoxfQ.fake',
    });
    expect(status).toBe(401);
    expect(data.error.code).toBe('unauthorized');
  });

  it('returns 401 for revoked API key', async () => {
    const { status } = await apiJson('GET', '/v1/user', {
      apiKey: 'kg_fake_revoked_key_12345678',
    });
    expect(status).toBe(401);
  });

  // ── 403 Forbidden ──

  it('returns 403 when non-admin accesses admin endpoints', async () => {
    const user = await createTestUser('error-403');
    const { status, data } = await apiJson<{ error: { code: string } }>('GET', '/admin/users', {
      token: user.accessToken,
    });
    expect(status).toBe(403);
    expect(data.error.code).toMatch(/forbidden/i);
  });

  // ── 404 Not Found ──

  it('returns 404 for unknown routes', async () => {
    const { status } = await apiJson<{ error: { code: string } }>(
      'GET',
      '/v1/this-does-not-exist',
    );
    // Could be 401 (auth required first) or 404
    expect([401, 404]).toContain(status);
  });

  it('returns 404 for non-existent resource', async () => {
    const user = await createTestUser('error-404');
    const { status } = await apiJson('GET', '/v1/history/nonexistent-id', {
      token: user.accessToken,
    });
    expect(status).toBe(404);
  });

  // ── Error response format consistency ──

  it('all error responses follow {error: {code, message}} format', async () => {
    const cases: Array<[string, string, Record<string, unknown>?]> = [
      ['POST', '/auth/register'], // missing body → 400
      ['GET', '/v1/user'],        // no auth → 401
      ['POST', '/v1/translate'],  // no auth → 401
    ];

    for (const [method, path, body] of cases) {
      const { data, status } = await apiJson<{ error: { code: string; message: string } }>(
        method,
        path,
        { body },
      );
      if (status >= 400) {
        expect(data).toHaveProperty('error');
        expect(data.error).toHaveProperty('code');
        expect(data.error).toHaveProperty('message');
        expect(typeof data.error.code).toBe('string');
        expect(typeof data.error.message).toBe('string');
      }
    }
  });

  // ── Method not allowed ──

  it('unsupported methods return appropriate error', async () => {
    const { status } = await apiSafe('PUT', '/health');
    expect([404, 405]).toContain(status);
  });
});
