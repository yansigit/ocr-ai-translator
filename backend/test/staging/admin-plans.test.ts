import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, getAdminToken, resetAdminToken, runCleanups } from './helpers';

describe('Admin — Plans Management', () => {
  let adminToken: string;
  const testPlanId = `staging-test-plan-${Date.now()}`;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  afterAll(async () => {
    // Clean up test plan
    try {
      await apiJson('DELETE', `/admin/plans/${testPlanId}`, { token: adminToken });
    } catch { /* ignore */ }
    resetAdminToken();
    await runCleanups();
  });

  it('GET /admin/plans returns all plans', async () => {
    const { status, data } = await apiJson<
      Array<{
        id: string;
        name: string;
        priceCents: number;
        translationsPerDay: number;
        translationsPerMonth: number;
      }>
    >('GET', '/admin/plans', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(3); // free, pro, enterprise
  });

  it('seed plans exist (free, pro, enterprise)', async () => {
    const { data } = await apiJson<Array<{ id: string }>>('GET', '/admin/plans', {
      token: adminToken,
    });
    const ids = data.map((p) => p.id);
    expect(ids).toContain('free');
    expect(ids).toContain('pro');
    expect(ids).toContain('enterprise');
  });

  it('plan details match expected values', async () => {
    const { data } = await apiJson<
      Array<{
        id: string;
        priceCents: number;
        translationsPerDay: number;
        translationsPerMonth: number;
      }>
    >('GET', '/admin/plans', { token: adminToken });

    const free = data.find((p) => p.id === 'free');
    expect(free).toBeDefined();
    expect(free!.priceCents).toBe(0);
    expect(free!.translationsPerDay).toBe(5);
    expect(free!.translationsPerMonth).toBe(150);

    const pro = data.find((p) => p.id === 'pro');
    expect(pro).toBeDefined();
    expect(pro!.priceCents).toBe(900); // $9
    expect(pro!.translationsPerDay).toBe(150);
  });

  it('POST /admin/plans creates a new plan', async () => {
    const { status } = await apiJson('POST', '/admin/plans', {
      token: adminToken,
      body: {
        id: testPlanId,
        name: 'Staging Test Plan',
        priceCents: 500,
        billingInterval: 'month',
        translationsPerDay: 10,
        translationsPerMonth: 100,
        maxImageSizeBytes: 5 * 1024 * 1024,
        historySync: false,
        priorityQueue: false,
        customProviders: false,
      },
    });
    expect([200, 201]).toContain(status);

    // Verify
    const { data } = await apiJson<Array<{ id: string }>>('GET', '/admin/plans', {
      token: adminToken,
    });
    expect(data.some((p) => p.id === testPlanId)).toBe(true);
  });

  it('PATCH /admin/plans/:id updates a plan', async () => {
    const { status } = await apiJson('PATCH', `/admin/plans/${testPlanId}`, {
      token: adminToken,
      body: { name: 'Updated Test Plan', translationsPerDay: 20 },
    });
    expect(status).toBe(200);
  });

  it('DELETE /admin/plans/:id disables a plan', async () => {
    const { status } = await apiJson('DELETE', `/admin/plans/${testPlanId}`, {
      token: adminToken,
    });
    expect(status).toBe(200);
  });

  it('rejects duplicate plan ID', async () => {
    const { status } = await apiJson('POST', '/admin/plans', {
      token: adminToken,
      body: {
        id: 'free', // already exists
        name: 'Duplicate',
        priceCents: 0,
        billingInterval: 'month',
        translationsPerDay: 1,
        translationsPerMonth: 1,
        maxImageSizeBytes: 1024,
      },
    });
    expect(status).toBe(409);
  });
});
