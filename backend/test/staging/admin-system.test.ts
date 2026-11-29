import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { apiJson, getAdminToken, resetAdminToken, runCleanups } from './helpers';

describe('Admin — System Health & Feature Flags', () => {
  let adminToken: string;
  const testFlagKey = `staging_test_flag_${Date.now()}`;

  beforeAll(async () => {
    adminToken = await getAdminToken();
  });

  afterAll(async () => {
    // Clean up test flag
    try {
      await apiJson('DELETE', `/admin/system/flags/${testFlagKey}`, { token: adminToken });
    } catch { /* ignore */ }
    resetAdminToken();
    await runCleanups();
  });

  // ── System health ──

  it('GET /admin/system/health returns detailed status', async () => {
    const { status, data } = await apiJson<{
      status: string;
      environment: string;
      version: string;
      d1: unknown;
      kv: unknown;
    }>('GET', '/admin/system/health', { token: adminToken });

    expect(status).toBe(200);
    expect(['healthy', 'degraded', 'unhealthy']).toContain(data.status);
    expect(data.d1).toBeDefined();
    expect(data.kv).toBeDefined();
  });

  it('D1 database is connected', async () => {
    const { data } = await apiJson<{ d1: { status: string } }>(
      'GET',
      '/admin/system/health',
      { token: adminToken },
    );
    expect(data.d1.status).toBe('healthy');
  });

  it('KV namespaces are connected', async () => {
    const { data } = await apiJson<{ kv: { status: string } }>(
      'GET',
      '/admin/system/health',
      { token: adminToken },
    );
    expect(data.kv.status).toBe('healthy');
  });

  // ── Feature flags ──

  it('GET /admin/system/flags returns flag list', async () => {
    const { status, data } = await apiJson<
      Array<{ key: string; value: string; description?: string }>
    >('GET', '/admin/system/flags', { token: adminToken });

    expect(status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
  });

  it('PATCH /admin/system/flags/:key creates or updates a flag', async () => {
    const { status } = await apiJson('PATCH', `/admin/system/flags/${testFlagKey}`, {
      token: adminToken,
      body: { value: 'true', description: 'Test flag for staging tests' },
    });
    expect(status).toBe(200);

    // Verify
    const { data } = await apiJson<Array<{ key: string; value: string }>>(
      'GET',
      '/admin/system/flags',
      { token: adminToken },
    );
    const flag = data.find((f) => f.key === testFlagKey);
    expect(flag).toBeDefined();
    expect(flag!.value).toBe('true');
  });

  it('PATCH /admin/system/flags/:key updates existing flag', async () => {
    const { status } = await apiJson('PATCH', `/admin/system/flags/${testFlagKey}`, {
      token: adminToken,
      body: { value: 'false' },
    });
    expect(status).toBe(200);
  });

  it('DELETE /admin/system/flags/:key removes a flag', async () => {
    const { status } = await apiJson('DELETE', `/admin/system/flags/${testFlagKey}`, {
      token: adminToken,
    });
    expect(status).toBe(200);

    // Verify it's gone
    const { data } = await apiJson<Array<{ key: string }>>(
      'GET',
      '/admin/system/flags',
      { token: adminToken },
    );
    expect(data.find((f) => f.key === testFlagKey)).toBeUndefined();
  });

  it('system endpoints reject non-admin users', async () => {
    const { status: healthStatus } = await apiJson('GET', '/admin/system/health');
    expect(healthStatus).toBe(401);

    const { status: flagsStatus } = await apiJson('GET', '/admin/system/flags');
    expect(flagsStatus).toBe(401);
  });
});
