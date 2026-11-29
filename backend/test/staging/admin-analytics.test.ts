import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, getAdminToken, resetAdminToken, runCleanups } from './helpers';

describe('Admin — Analytics', () => {
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  afterAll(() => {
    resetAdminToken();
    return runCleanups();
  });

  // ── Dashboard ──

  it('GET /admin/analytics/dashboard returns stats', async () => {
    const { status, data } = await apiJson<{
      totalUsers: number;
      totalTranslationsToday: number;
      totalTranslationsMonth: number;
      errorRate: number;
    }>('GET', '/admin/analytics/dashboard', { token: adminToken });

    expect(status).toBe(200);
    expect(typeof data.totalUsers).toBe('number');
    expect(typeof data.totalTranslationsToday).toBe('number');
    expect(data.totalUsers).toBeGreaterThanOrEqual(1); // at least admin
  });

  // ── Usage analytics ──

  it('GET /admin/analytics/usage returns daily breakdown', async () => {
    const { status, data } = await apiJson<{
      period: string;
      data: Array<{ date: string; count: number }>;
    }>('GET', '/admin/analytics/usage?days=7', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
  });

  it('usage analytics accepts days parameter', async () => {
    const { status: s1 } = await apiJson('GET', '/admin/analytics/usage?days=1', {
      token: adminToken,
    });
    const { status: s2 } = await apiJson('GET', '/admin/analytics/usage?days=30', {
      token: adminToken,
    });
    expect(s1).toBe(200);
    expect(s2).toBe(200);
  });

  // ── Revenue analytics ──

  it('GET /admin/analytics/revenue returns breakdown', async () => {
    const { status, data } = await apiJson<{
      breakdown: Array<{ status?: string; planId?: string; count: number }>;
    }>('GET', '/admin/analytics/revenue', { token: adminToken });

    expect(status).toBe(200);
    expect(data.breakdown).toBeDefined();
    expect(Array.isArray(data.breakdown)).toBe(true);
  });

  // ── Model analytics ──

  it('GET /admin/analytics/models returns per-model stats', async () => {
    const { status, data } = await apiJson<{
      data: Array<{
        model: string;
        count: number;
        avgLatencyMs?: number;
        totalInputTokens?: number;
        totalOutputTokens?: number;
      }>;
    }>('GET', '/admin/analytics/models?days=30', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data.data)).toBe(true);
  });

  // ── Access control ──

  it('analytics endpoints reject non-admin users', async () => {
    const endpoints = [
      '/admin/analytics/dashboard',
      '/admin/analytics/usage?days=7',
      '/admin/analytics/revenue',
      '/admin/analytics/models?days=7',
    ];

    for (const path of endpoints) {
      const { status } = await apiJson('GET', path);
      expect(status).toBe(401);
    }
  });
});
