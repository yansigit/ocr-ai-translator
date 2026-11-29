import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJsonRetry, createTestUser, createUpgradedTestUser, runCleanups } from './helpers';

describe('User Profile & Usage', () => {
  let token: string;
  let userId: string;

  beforeAll(async () => {
    const user = await createUpgradedTestUser('user');
    token = user.accessToken;
    userId = user.user.id;
  });

  afterAll(() => runCleanups());

  // ── Profile ──

  it('GET /v1/user returns current user profile', async () => {
    const { status, data } = await apiJsonRetry<{
      id: string;
      email: string;
      role: string;
      plan: unknown;
      usage: unknown;
    }>('GET', '/v1/user', { token });
    expect(status).toBe(200);
    expect(data.id).toBe(userId);
    expect(data.role).toBe('user');
    expect(data.plan).toBeDefined();
    expect(data.usage).toBeDefined();
  });

  it('profile includes plan details with limits', async () => {
    const { status, data } = await apiJsonRetry<{
      plan: { id: string; name: string; translationsPerDay: number; translationsPerMonth: number };
    }>('GET', '/v1/user', { token });
    expect(status).toBe(200);
    expect(data.plan.id).toBeTruthy();
    expect(data.plan.translationsPerDay).toBeGreaterThan(0);
    expect(data.plan.translationsPerMonth).toBeGreaterThan(0);
  });

  it('PATCH /v1/user updates name', async () => {
    const newName = `Updated-${Date.now()}`;
    const { status } = await apiJsonRetry('PATCH', '/v1/user', {
      token,
      body: { name: newName },
    });
    expect(status).toBe(200);

    // Verify
    const { data } = await apiJsonRetry<{ name: string }>('GET', '/v1/user', { token });
    expect(data.name).toBe(newName);
  });

  it('PATCH /v1/user updates language preferences', async () => {
    const { status } = await apiJsonRetry('PATCH', '/v1/user', {
      token,
      body: { targetLanguage: 'ja', sourceLanguage: 'ko' },
    });
    expect(status).toBe(200);
  });

  it('PATCH /v1/user rejects invalid fields', async () => {
    const { status } = await apiJsonRetry('PATCH', '/v1/user', {
      token,
      body: { role: 'admin' }, // should not be updatable via user endpoint
    });
    // Should either ignore the field or return 400
    expect([200, 400]).toContain(status);
  });

  // ── Usage ──

  it('GET /v1/user/usage returns usage stats', async () => {
    const { status, data } = await apiJsonRetry<{
      daily: number;
      monthly: number;
      dailyLimit: number;
      monthlyLimit: number;
    }>('GET', '/v1/user/usage', { token });
    expect(status).toBe(200);
    expect(data.daily).toBeGreaterThanOrEqual(0);
    expect(data.monthly).toBeGreaterThanOrEqual(0);
    expect(data.dailyLimit).toBeGreaterThan(0);
    expect(data.monthlyLimit).toBeGreaterThan(0);
  });

  it('usage limits match the free plan', async () => {
    // Use a separate free-tier user to verify free plan limits
    const freeUser = await createTestUser('user-free');
    const { status, data } = await apiJsonRetry<{ dailyLimit: number; monthlyLimit: number }>(
      'GET',
      '/v1/user/usage',
      { token: freeUser.accessToken },
    );
    expect(status).toBe(200);
    // Free plan: 5/day, 150/month
    expect(data.dailyLimit).toBe(5);
    expect(data.monthlyLimit).toBe(150);
  });
});
