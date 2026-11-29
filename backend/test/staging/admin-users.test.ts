import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, getAdminToken, createTestUser, runCleanups, resetAdminToken } from './helpers';

describe('Admin — User Management', () => {
  let adminToken: string;
  let testUserId: string;
  let testUserEmail: string;

  beforeAll(async () => {
    adminToken = await getAdminToken();
    const user = await createTestUser('admin-user-mgmt');
    testUserId = user.user.id;
    testUserEmail = user.email;
  });

  afterAll(async () => {
    resetAdminToken();
    await runCleanups();
  });

  it('GET /admin/users returns paginated user list', async () => {
    const { status, data } = await apiJson<{
      items: Array<{ id: string; email: string; role: string; planId: string }>;
      pagination: { page: number; total: number };
    }>('GET', '/admin/users', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.items.length).toBeGreaterThanOrEqual(1);
    expect(data.pagination).toBeDefined();
  });

  it('supports search filter', async () => {
    const { status, data } = await apiJson<{ items: Array<{ email: string }>; error?: { message: string } }>(
      'GET',
      `/admin/users?search=${encodeURIComponent(testUserEmail)}`,
      { token: adminToken },
    );
    if (status !== 200) {
      console.error('Search filter failed:', status, JSON.stringify(data));
    }
    expect(status).toBe(200);
    expect(data.items.some((u) => u.email === testUserEmail)).toBe(true);
  });

  it('supports plan filter', async () => {
    const { status, data } = await apiJson<{ items: Array<{ planId: string }> }>(
      'GET',
      '/admin/users?plan=free',
      { token: adminToken },
    );
    expect(status).toBe(200);
    for (const user of data.items) {
      expect(user.planId).toBe('free');
    }
  });

  it('GET /admin/users/:id returns user detail', async () => {
    const { status, data } = await apiJson<{
      id: string;
      email: string;
      role: string;
      planId: string;
      isBanned: boolean;
    }>('GET', `/admin/users/${testUserId}`, { token: adminToken });

    expect(status).toBe(200);
    expect(data.id).toBe(testUserId);
    expect(data.email).toBe(testUserEmail);
    expect(data.isBanned).toBe(false);
  });

  it('PATCH /admin/users/:id updates user plan', async () => {
    const { status } = await apiJson('PATCH', `/admin/users/${testUserId}`, {
      token: adminToken,
      body: { planId: 'pro' },
    });
    expect(status).toBe(200);

    // Verify
    const { data } = await apiJson<{ planId: string }>(
      'GET',
      `/admin/users/${testUserId}`,
      { token: adminToken },
    );
    expect(data.planId).toBe('pro');

    // Revert
    await apiJson('PATCH', `/admin/users/${testUserId}`, {
      token: adminToken,
      body: { planId: 'free' },
    });
  });

  it('POST /admin/users/:id/ban bans a user', async () => {
    const { status } = await apiJson('POST', `/admin/users/${testUserId}/ban`, {
      token: adminToken,
      body: { reason: 'Staging test ban' },
    });
    expect(status).toBe(200);

    // Verify
    const { data } = await apiJson<{ isBanned: boolean; banReason: string }>(
      'GET',
      `/admin/users/${testUserId}`,
      { token: adminToken },
    );
    expect(data.isBanned).toBe(true);
    expect(data.banReason).toBe('Staging test ban');
  });

  it('banned user cannot login', async () => {
    // The user we just banned should get a 403
    const user = await createTestUser('admin-ban-target');
    const tgtId = user.user.id;

    // Ban them
    await apiJson('POST', `/admin/users/${tgtId}/ban`, {
      token: adminToken,
      body: { reason: 'test' },
    });

    // Try to login — banned users get 401 (UnauthorizedError)
    const { status } = await apiJson('POST', '/auth/login', {
      body: { email: user.email, password: user.password },
    });
    expect(status).toBe(401);
  });

  it('PATCH /admin/users/:id can unban a user', async () => {
    const { status } = await apiJson('PATCH', `/admin/users/${testUserId}`, {
      token: adminToken,
      body: { isBanned: false },
    });
    expect(status).toBe(200);

    const { data } = await apiJson<{ isBanned: boolean }>(
      'GET',
      `/admin/users/${testUserId}`,
      { token: adminToken },
    );
    expect(data.isBanned).toBe(false);
  });

  it('non-admin user cannot access admin endpoints', async () => {
    const regularUser = await createTestUser('non-admin');
    const { status } = await apiJson('GET', '/admin/users', {
      token: regularUser.accessToken,
    });
    expect(status).toBe(403);
  });
});
