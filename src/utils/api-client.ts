import type { AuthState } from '@/lib/types';
import type {
  AuthTokens,
  BillingStatus,
  HistoryItem,
  UserProfile
} from '@shared/types';
import type { TranslateResponse } from '@shared/schemas';
import { BACKEND_URL } from '@/utils/constants';
import { clearAuthState, getAuthState, setAuthState } from '@/utils/storage';

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
    public retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let refreshPromise: Promise<void> | null = null;

async function readTokens(): Promise<{ accessToken: string | null; refreshToken: string | null; expiresAt: number | null }> {
  const auth = await getAuthState();
  return {
    accessToken: auth.accessToken,
    refreshToken: auth.refreshToken,
    expiresAt: auth.accessTokenExpiresAt
  };
}

async function refreshTokens(): Promise<void> {
  const { refreshToken } = await readTokens();
  if (!refreshToken) {
    await clearAuthState();
    throw new ApiError('Not authenticated', 401, 'not_authenticated');
  }

  const response = await fetch(`${BACKEND_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken })
  });

  if (!response.ok) {
    await clearAuthState();
    throw new ApiError('Session expired. Please log in again.', 401, 'session_expired');
  }

  const data = await response.json() as AuthTokens & { user: AuthState['user'] };
  await setAuthState({
    isAuthenticated: true,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    accessTokenExpiresAt: Date.now() + data.expiresIn * 1000,
    user: data.user
  });
}

async function ensureValidToken(): Promise<string> {
  const { accessToken, expiresAt } = await readTokens();

  if (!accessToken) {
    throw new ApiError('Not authenticated', 401, 'not_authenticated');
  }

  // Proactively refresh if token expires within 60 seconds
  if (expiresAt && Date.now() > expiresAt - 60_000) {
    if (!refreshPromise) {
      refreshPromise = refreshTokens().finally(() => { refreshPromise = null; });
    }
    await refreshPromise;
    const refreshed = await readTokens();
    return refreshed.accessToken!;
  }

  return accessToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const token = await ensureValidToken();
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response = await fetch(`${BACKEND_URL}${path}`, { ...options, headers });

  // On 401, try refresh once and retry
  if (response.status === 401 && requiresAuth) {
    try {
      if (!refreshPromise) {
        refreshPromise = refreshTokens().finally(() => { refreshPromise = null; });
      }
      await refreshPromise;
      const newToken = (await readTokens()).accessToken!;
      headers.set('Authorization', `Bearer ${newToken}`);
      response = await fetch(`${BACKEND_URL}${path}`, { ...options, headers });
    } catch {
      throw new ApiError('Session expired. Please log in again.', 401, 'session_expired');
    }
  }

  if (!response.ok) {
    let code = 'unknown_error';
    let message = `Request failed (${response.status})`;
    let retryAfter: number | undefined;

    try {
      const errorData = await response.json() as { error?: { code?: string; message?: string; retryAfter?: number } };
      if (errorData.error) {
        code = errorData.error.code ?? code;
        message = errorData.error.message ?? message;
        retryAfter = errorData.error.retryAfter;
      }
    } catch {
      // response body wasn't JSON
    }

    throw new ApiError(message, response.status, code, retryAfter);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// ── Auth ──

async function login(email: string, password: string): Promise<AuthState> {
  const data = await request<AuthTokens & { user: AuthState['user'] }>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    false,
  );

  const authState: AuthState = {
    isAuthenticated: true,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    accessTokenExpiresAt: Date.now() + data.expiresIn * 1000,
    user: data.user
  };

  await setAuthState(authState);
  return authState;
}

async function register(email: string, password: string, name?: string): Promise<AuthState> {
  const data = await request<AuthTokens & { user: AuthState['user'] }>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify({ email, password, name }) },
    false,
  );

  const authState: AuthState = {
    isAuthenticated: true,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    accessTokenExpiresAt: Date.now() + data.expiresIn * 1000,
    user: data.user
  };

  await setAuthState(authState);
  return authState;
}

async function resendVerification(): Promise<{ message: string }> {
  return request<{ message: string }>('/auth/resend-verification', { method: 'POST' });
}

async function checkVerificationStatus(): Promise<boolean> {
  const { verified } = await request<{ verified: boolean }>('/auth/verification-status');
  return verified;
}

async function logout(): Promise<void> {
  await clearAuthState();
}

// ── Translation ──

async function translate(
  image: string,
  targetLanguage: string,
  sourceLanguage?: string,
): Promise<TranslateResponse> {
  return request<TranslateResponse>('/v1/translate', {
    method: 'POST',
    body: JSON.stringify({
      image,
      targetLanguage,
      sourceLanguage: sourceLanguage ?? 'auto',
    })
  });
}

async function guestTranslate(
  image: string,
  targetLanguage: string,
  sourceLanguage?: string,
): Promise<TranslateResponse> {
  const { getDeviceId } = await import('@/utils/storage');
  const deviceId = await getDeviceId();
  return request<TranslateResponse>('/v1/guest/translate', {
    method: 'POST',
    headers: { 'X-Device-Id': deviceId },
    body: JSON.stringify({
      image,
      targetLanguage,
      sourceLanguage: sourceLanguage ?? 'auto',
    }),
  }, false);
}

// ── User ──

async function getProfile(): Promise<UserProfile> {
  return request<UserProfile>('/v1/user');
}

async function getUsage(): Promise<UserProfile['usage']> {
  return request<UserProfile['usage']>('/v1/user/usage');
}

// ── History ──

async function listHistory(page = 1, limit = 20): Promise<{ items: HistoryItem[]; total: number; page: number; limit: number }> {
  return request(`/v1/history?page=${page}&limit=${limit}`);
}

async function deleteHistory(id: string): Promise<void> {
  return request(`/v1/history/${id}`, { method: 'DELETE' });
}

// ── Billing ──

async function createCheckout(planId: string): Promise<{ url: string }> {
  return request('/v1/billing/create-checkout', {
    method: 'POST',
    body: JSON.stringify({ planId })
  });
}

async function createPortal(
  flow?: 'upgrade' | 'cancel' | 'payment_update',
  planId?: string,
): Promise<{ url: string }> {
  return request('/v1/billing/create-portal', {
    method: 'POST',
    body: JSON.stringify(flow ? { flow, planId } : {}),
  });
}

async function getBillingStatus(): Promise<BillingStatus> {
  return request<BillingStatus>('/v1/billing/status');
}

// ── Connection Test ──

async function testConnection(): Promise<{ connected: boolean; user: UserProfile | null; error?: string }> {
  try {
    const profile = await getProfile();
    return { connected: true, user: profile };
  } catch (error) {
    return {
      connected: false,
      user: null,
      error: error instanceof Error ? error.message : 'Connection failed'
    };
  }
}

export const apiClient = {
  auth: { login, register, resendVerification, checkVerificationStatus, logout },
  translate,
  guestTranslate,
  user: { getProfile, getUsage },
  history: { list: listHistory, delete: deleteHistory },
  billing: { createCheckout, createPortal, getStatus: getBillingStatus },
  testConnection
};

export { ApiError };
