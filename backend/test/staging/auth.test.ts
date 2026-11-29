import { describe, it, expect, afterAll } from 'vitest';
import { apiJson, createTestUser, runCleanups, ADMIN_EMAIL, ADMIN_PASSWORD } from './helpers';

describe('Authentication', () => {
  afterAll(() => runCleanups());

  // ── Setup status ──

  it('GET /auth/setup/status reports needsSetup=false (admin exists)', async () => {
    const { status, data } = await apiJson<{ needsSetup: boolean }>('GET', '/auth/setup/status');
    expect(status).toBe(200);
    expect(data.needsSetup).toBe(false);
  });

  // ── Registration ──

  it('registers a new user successfully', async () => {
    const user = await createTestUser('auth-reg');
    expect(user.accessToken).toBeTruthy();
    expect(user.refreshToken).toBeTruthy();
    expect(user.user.email).toContain('@staging-test.kimchigoose.com');
    expect(user.user.role).toBe('user');
  });

  it('rejects duplicate email registration', async () => {
    const user = await createTestUser('auth-dup');
    const { status, data } = await apiJson('POST', '/auth/register', {
      body: { email: user.email, password: 'AnotherPass123!', name: 'Dup' },
    });
    expect(status).toBe(409);
    expect(data).toHaveProperty('error');
  });

  it('rejects registration with invalid email', async () => {
    const { status } = await apiJson('POST', '/auth/register', {
      body: { email: 'not-an-email', password: 'ValidPass123!' },
    });
    expect(status).toBe(400);
  });

  it('rejects registration with short password', async () => {
    const { status } = await apiJson('POST', '/auth/register', {
      body: { email: `short-pw-${Date.now()}@test.com`, password: '123' },
    });
    expect(status).toBe(400);
  });

  // ── Login ──

  it('logs in admin with correct credentials', async () => {
    const { status, data } = await apiJson<{ accessToken: string; user: { role: string } }>(
      'POST',
      '/auth/login',
      { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } },
    );
    expect(status).toBe(200);
    expect(data.accessToken).toBeTruthy();
    expect(data.user.role).toBe('admin');
  });

  it('rejects login with wrong password', async () => {
    const { status, data } = await apiJson('POST', '/auth/login', {
      body: { email: ADMIN_EMAIL, password: 'wrong-password-xyz' },
    });
    expect(status).toBe(401);
    expect(data).toHaveProperty('error');
  });

  it('rejects login for non-existent user', async () => {
    const { status } = await apiJson('POST', '/auth/login', {
      body: { email: `nonexistent-${Date.now()}@fake.com`, password: 'anything' },
    });
    expect(status).toBe(401);
  });

  // ── Token refresh ──

  it('refreshes token successfully', async () => {
    const user = await createTestUser('auth-refresh');
    const { status, data } = await apiJson<{ accessToken: string; refreshToken: string }>(
      'POST',
      '/auth/refresh',
      { body: { refreshToken: user.refreshToken } },
    );
    expect(status).toBe(200);
    expect(data.accessToken).toBeTruthy();
    expect(data.refreshToken).toBeTruthy();
    // New refresh token should be different (single-use)
    expect(data.refreshToken).not.toBe(user.refreshToken);
  });

  it('rejects reuse of consumed refresh token', async () => {
    const user = await createTestUser('auth-reuse');
    // Use it once
    await apiJson('POST', '/auth/refresh', {
      body: { refreshToken: user.refreshToken },
    });
    // Try again — should fail (single-use)
    const { status } = await apiJson('POST', '/auth/refresh', {
      body: { refreshToken: user.refreshToken },
    });
    expect(status).toBe(401);
  });

  it('rejects invalid refresh token', async () => {
    const { status } = await apiJson('POST', '/auth/refresh', {
      body: { refreshToken: 'totally-invalid-token' },
    });
    expect(status).toBe(401);
  });

  // ── Protected routes without auth ──

  it('rejects unauthenticated request to /v1/user', async () => {
    const { status } = await apiJson('GET', '/v1/user');
    expect(status).toBe(401);
  });

  it('rejects request with malformed JWT', async () => {
    const { status } = await apiJson('GET', '/v1/user', {
      token: 'not.a.real.jwt.token',
    });
    expect(status).toBe(401);
  });
});
