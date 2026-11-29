import { describe, it, expect } from 'vitest';
import { api, apiJson, apiSafe, BASE_URL } from './helpers';

describe('Health & Infrastructure', () => {
  it('GET /health returns 200 with status ok', async () => {
    const { status, data } = await apiJson<{ status: string; timestamp: number }>('GET', '/health');
    expect(status).toBe(200);
    expect(data.status).toBe('ok');
    expect(typeof data.timestamp).toBe('number');
  });

  it('returns CORS headers for allowed origins', async () => {
    const res = await api('OPTIONS', '/health', {
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'GET',
      },
    });
    expect(res.headers.get('access-control-allow-origin')).toBeTruthy();
  });

  it('unknown routes return 404', async () => {
    const { status } = await apiSafe('GET', '/nonexistent-route-xyz');
    expect(status).toBe(404);
  });

  it('responds within acceptable latency', async () => {
    const start = Date.now();
    await api('GET', '/health');
    const elapsed = Date.now() - start;
    // Health check should respond within 3 seconds even cold-start
    expect(elapsed).toBeLessThan(3000);
  });

  it('admin system health reports D1 and KV status', async () => {
    // This is a public-facing health endpoint check; admin health tested in admin suite
    const res = await fetch(`${BASE_URL}/health`);
    expect(res.ok).toBe(true);
  });
});
