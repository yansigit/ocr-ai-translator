import { describe, it, expect, afterAll } from 'vitest';
import { api, apiJson, createTestUser, runCleanups, BASE_URL } from './helpers';

describe('Email Verification', () => {
  afterAll(() => runCleanups());

  // ── Registration returns emailVerified: false ──

  it('newly registered user has emailVerified=false', async () => {
    const user = await createTestUser('ev-reg');
    expect(user.user.email).toContain('@staging-test.kimchigoose.com');
    expect((user.user as Record<string, unknown>).emailVerified).toBeFalsy();
  });

  // ── Unverified user blocked from protected endpoints ──

  it('unverified user is blocked from /v1/translate without staging secret', async () => {
    const user = await createTestUser('ev-block');
    const { status, data } = await apiJson('POST', '/v1/translate', {
      token: user.accessToken,
      skipTestSecret: true,
      body: { image: 'dGVzdA==', targetLanguage: 'en' },
    });
    expect(status).toBe(403);
    expect(data).toHaveProperty('error');
  });

  it('unverified user is blocked from /v1/user without staging secret', async () => {
    const user = await createTestUser('ev-user');
    const { status } = await apiJson('GET', '/v1/user', {
      token: user.accessToken,
      skipTestSecret: true,
    });
    expect(status).toBe(403);
  });

  it('unverified user CAN access /v1/billing without staging secret', async () => {
    const user = await createTestUser('ev-billing');
    const { status } = await apiJson('GET', '/v1/billing/status', {
      token: user.accessToken,
      skipTestSecret: true,
    });
    // 200 = billing accessible without verification
    expect(status).toBe(200);
  });

  // ── Verify-email endpoint redirects ──

  it('verify-email with missing token redirects to /verified?status=error', async () => {
    const manualRes = await fetch(`${BASE_URL}/auth/verify-email`, { redirect: 'manual' });
    expect(manualRes.status).toBe(302);
    const location = manualRes.headers.get('location') ?? '';
    expect(location).toContain('/verified?status=error');
  });

  it('verify-email with invalid token redirects to /verified?status=invalid', async () => {
    const manualRes = await fetch(
      `${BASE_URL}/auth/verify-email?token=nonexistent-token-12345`,
      { redirect: 'manual' },
    );
    expect(manualRes.status).toBe(302);
    const location = manualRes.headers.get('location') ?? '';
    expect(location).toContain('/verified?status=invalid');
  });

  // ── Resend verification ──

  it('resend-verification returns success for unverified user', async () => {
    const user = await createTestUser('ev-resend');
    const { status, data } = await apiJson<{ message: string }>(
      'POST',
      '/auth/resend-verification',
      { token: user.accessToken },
    );
    expect(status).toBe(200);
    expect(data.message).toContain('Verification email sent');
  });

  it('resend-verification without auth returns 401', async () => {
    const { status } = await apiJson('POST', '/auth/resend-verification');
    expect(status).toBe(401);
  });

  // ── Staging secret bypass works ──

  it('unverified user CAN access /v1/user WITH staging secret (bypass)', async () => {
    const user = await createTestUser('ev-bypass');
    const { status } = await apiJson('GET', '/v1/user', {
      token: user.accessToken,
      // skipTestSecret not set — default includes the secret
    });
    expect(status).toBe(200);
  });
});
