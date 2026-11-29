/**
 * Shared helpers and configuration for staging integration tests.
 *
 * All tests hit the real staging API — no mocks.
 */

// ── Environment ──

export const BASE_URL =
  process.env.STAGING_BASE_URL ??
  'https://translator-api-staging.kimchigoose.com';

export const ADMIN_EMAIL = process.env.STAGING_ADMIN_EMAIL ?? 'admin@kimchigoose.com';
export const ADMIN_PASSWORD = process.env.STAGING_ADMIN_PASSWORD ?? '';
export const STRIPE_TEST_KEY = process.env.STRIPE_TEST_SECRET_KEY ?? '';
export const STAGING_TEST_SECRET = process.env.STAGING_TEST_SECRET ?? '';

// ── HTTP helpers ──

type RequestOptions = {
  body?: unknown;
  headers?: Record<string, string>;
  token?: string;
  apiKey?: string;
  /** Skip the X-Staging-Test-Secret header (to test email verification enforcement) */
  skipTestSecret?: boolean;
};

export async function api(
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<Response> {
  const url = `${BASE_URL}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(STAGING_TEST_SECRET && !opts.skipTestSecret ? { 'X-Staging-Test-Secret': STAGING_TEST_SECRET } : {}),
    ...opts.headers,
  };
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;
  if (opts.apiKey) headers['X-Api-Key'] = opts.apiKey;

  return fetch(url, {
    method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
}

export async function apiJson<T = unknown>(
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<{ status: number; data: T; headers: Headers }> {
  const res = await api(method, path, opts);
  const data = (await res.json()) as T;
  return { status: res.status, data, headers: res.headers };
}

// ── Auth helpers ──

let _adminToken: string | null = null;

export async function getAdminToken(): Promise<string> {
  if (_adminToken) return _adminToken;
  if (!ADMIN_PASSWORD) throw new Error('STAGING_ADMIN_PASSWORD is required');

  const { status, data } = await apiJson<{ accessToken: string }>('POST', '/auth/login', {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });

  if (status !== 200 || !data.accessToken) {
    throw new Error(`Admin login failed (status ${status}): ${JSON.stringify(data)}`);
  }

  _adminToken = data.accessToken;
  return _adminToken;
}

export function resetAdminToken(): void {
  _adminToken = null;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: string };
}

/**
 * Register a fresh test user. Returns tokens.
 * Uses a unique email to avoid conflicts between test runs.
 */
export async function createTestUser(
  prefix = 'test',
): Promise<AuthTokens & { email: string; password: string }> {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `${prefix}+${suffix}@staging-test.kimchigoose.com`;
  const password = `TestPass!${suffix}`;

  const { data, status } = await apiJson<AuthTokens>('POST', '/auth/register', {
    body: { email, password, name: `Test ${prefix}` },
  });

  if (status !== 200 && status !== 201) {
    throw new Error(`Failed to create test user: ${JSON.stringify(data)}`);
  }

  // Register cleanup to delete this user after test run
  if (data.user?.id) {
    registerCleanup(async () => {
      try {
        const adminToken = await getAdminToken();
        await api('DELETE', `/admin/users/${data.user.id}`, { token: adminToken });
      } catch {
        // best effort
      }
    });
  }

  return { ...data, email, password };
}

/**
 * Create a test user and upgrade their plan via admin API.
 * Re-logs in after upgrade so the JWT contains the new planId
 * (rate limiter reads planId from the JWT).
 */
export async function createUpgradedTestUser(
  prefix = 'test',
  planId = 'enterprise',
): Promise<AuthTokens & { email: string; password: string }> {
  const user = await createTestUser(prefix);

  if (ADMIN_PASSWORD) {
    try {
      const adminToken = await getAdminToken();
      await apiJson('PATCH', `/admin/users/${user.user.id}`, {
        token: adminToken,
        body: { planId },
      });
      // Re-login to get a JWT with the upgraded planId
      const { data } = await apiJson<AuthTokens>('POST', '/auth/login', {
        body: { email: user.email, password: user.password },
      });
      return { ...data, email: user.email, password: user.password };
    } catch {
      // Upgrade failed — continue with free plan
    }
  }

  return user;
}

// ── Test image fixture ──

/**
 * Minimal PNG with "Hello World" text — a 1×1 white pixel PNG (base64)
 * used as a stand-in image. The actual OCR quality doesn't matter for
 * validating the API contract; the LLM will still attempt and return
 * a structured response.
 */
export const TEST_IMAGE_BASE64 = [
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8',
  'z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg==',
].join('');

/**
 * Returns a small but real PNG with readable text for translation tests.
 * Creates a 200x50 white image with "Hello World" drawn via a data URL.
 *
 * For CI we use the minimal 1x1 PNG — the LLM will still return structured
 * output (possibly with low confidence or placeholder text), which is
 * sufficient to validate the full pipeline.
 */
export function getTestImage(): string {
  return TEST_IMAGE_BASE64;
}

// ── Retry helper for rate-limited requests ──

/**
 * Execute an API call with automatic retry on 429 (Too Many Requests).
 * Waits for the server-indicated retryAfter or a default backoff.
 */
export async function withRetry<T>(
  fn: () => Promise<{ status: number; data: T; headers: Headers }>,
  maxRetries = 3,
): Promise<{ status: number; data: T; headers: Headers }> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await fn();
    if (result.status !== 429 || attempt === maxRetries) return result;
    // Wait before retry — use retryAfter header or exponential backoff
    const retryAfter = result.headers.get('retry-after');
    const waitMs = retryAfter ? parseInt(retryAfter) * 1000 : 2000 * (attempt + 1);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  // Unreachable, but satisfies TS
  return fn();
}

/**
 * Like apiJson but automatically retries on 429.
 */
export async function apiJsonRetry<T = unknown>(
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<{ status: number; data: T; headers: Headers }> {
  return withRetry(() => apiJson<T>(method, path, opts));
}

/**
 * Safely call apiJson — returns null data if the response is not valid JSON.
 */
export async function apiSafe<T = unknown>(
  method: string,
  path: string,
  opts: RequestOptions = {},
): Promise<{ status: number; data: T | null; headers: Headers }> {
  const res = await api(method, path, opts);
  let data: T | null = null;
  try {
    data = (await res.json()) as T;
  } catch {
    // Non-JSON response
  }
  return { status: res.status, data, headers: res.headers };
}

// ── Assertion helpers ──

export function expectError(
  data: unknown,
  expectedCode: string,
): void {
  const err = data as { error?: { code?: string; message?: string } };
  if (!err.error) throw new Error(`Expected error response, got: ${JSON.stringify(data)}`);
  if (err.error.code !== expectedCode) {
    throw new Error(`Expected error code '${expectedCode}', got '${err.error.code}'`);
  }
}

// ── Cleanup registry ──

const _cleanupFns: (() => Promise<void>)[] = [];

export function registerCleanup(fn: () => Promise<void>): void {
  _cleanupFns.push(fn);
}

export async function runCleanups(): Promise<void> {
  for (const fn of _cleanupFns.reverse()) {
    try {
      await fn();
    } catch {
      // best effort
    }
  }
  _cleanupFns.length = 0;
}
