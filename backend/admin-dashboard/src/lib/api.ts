import type { AdminDashboardStats, AdminUserDetail, UsageAnalytics, ModelAnalytics, SystemHealth } from '@shared/types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') {
    return fallback;
  }

  const error = (body as { error?: unknown }).error;
  if (typeof error === 'string') {
    return error;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string') {
      return message;
    }
  }

  return fallback;
}

class ApiClient {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor() {
    this.accessToken = localStorage.getItem('access_token');
    this.refreshToken = localStorage.getItem('refresh_token');
  }

  setTokens(access: string, refresh: string) {
    this.accessToken = access;
    this.refreshToken = refresh;
    localStorage.setItem('access_token', access);
    localStorage.setItem('refresh_token', refresh);
  }

  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  }

  get isAuthenticated() {
    return !!this.accessToken;
  }

  async restoreSession(): Promise<boolean> {
    if (!this.refreshToken) {
      this.clearTokens();
      return false;
    }

    const refreshed = await this.tryRefresh();
    if (!refreshed) {
      this.clearTokens();
      return false;
    }

    return true;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.accessToken) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.accessToken}`;
    }

    let response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    // Token refresh on 401
    if (response.status === 401 && this.refreshToken) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        (headers as Record<string, string>)['Authorization'] = `Bearer ${this.accessToken}`;
        response = await fetch(`${API_BASE}${path}`, {
          ...options,
          headers,
        });
      } else {
        this.clearTokens();
        window.location.href = '/login';
        throw new Error('Session expired');
      }
    }

    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: response.statusText }));
      throw new ApiError(response.status, getErrorMessage(body, response.statusText || 'Request failed'), body);
    }

    return response.json() as Promise<T>;
  }

  private async tryRefresh(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      this.setTokens(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    }
  }

  // ── Auth ──
  async login(email: string, password: string) {
    const data = await this.request<{ accessToken: string; refreshToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setTokens(data.accessToken, data.refreshToken);
    return data;
  }

  async checkSetupStatus() {
    return this.request<{ needsSetup: boolean }>('/auth/setup/status');
  }

  async setup(email: string, password: string, name?: string) {
    const data = await this.request<{ accessToken: string; refreshToken: string; apiKey: string }>('/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    this.setTokens(data.accessToken, data.refreshToken);
    return data;
  }

  // ── Dashboard ──
  getDashboard() {
    return this.request<AdminDashboardStats>('/admin/analytics/dashboard');
  }

  // ── Users ──
  getUsers(params?: { page?: number; limit?: number; search?: string; plan?: string; status?: string }) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.plan) qs.set('plan', params.plan);
    if (params?.status) qs.set('status', params.status);
    return this.request<{ items: unknown[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/admin/users?${qs}`);
  }

  getUser(id: string) {
    return this.request<AdminUserDetail>(`/admin/users/${id}`);
  }

  updateUser(id: string, data: Record<string, unknown>) {
    return this.request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  }

  banUser(id: string, reason: string) {
    return this.request(`/admin/users/${id}/ban`, { method: 'POST', body: JSON.stringify({ reason }) });
  }

  // ── Analytics ──
  getUsageAnalytics(days = 30) {
    return this.request<UsageAnalytics>(`/admin/analytics/usage?days=${days}`);
  }

  getRevenueAnalytics() {
    return this.request<{ breakdown: unknown[] }>('/admin/analytics/revenue');
  }

  getModelAnalytics(days = 30) {
    return this.request<ModelAnalytics>(`/admin/analytics/models?days=${days}`);
  }

  // ── Plans ──
  getPlans() {
    return this.request<unknown[]>('/admin/plans');
  }

  createPlan(data: Record<string, unknown>) {
    return this.request('/admin/plans', { method: 'POST', body: JSON.stringify(data) });
  }

  updatePlan(id: string, data: Record<string, unknown>) {
    return this.request(`/admin/plans/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  }

  deletePlan(id: string) {
    return this.request(`/admin/plans/${id}`, { method: 'DELETE' });
  }

  // ── Providers ──
  getProviders() {
    return this.request<unknown[]>('/admin/providers');
  }

  createProvider(data: Record<string, unknown>) {
    return this.request('/admin/providers', { method: 'POST', body: JSON.stringify(data) });
  }

  updateProvider(id: string, data: Record<string, unknown>) {
    return this.request(`/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  }

  deleteProvider(id: string) {
    return this.request(`/admin/providers/${id}`, { method: 'DELETE' });
  }

  testProvider(id: string) {
    return this.request<{ success: boolean; model?: string; error?: string }>(`/admin/providers/${id}/test`, { method: 'POST' });
  }

  // ── System ──
  getHealth() {
    return this.request<SystemHealth>('/admin/system/health');
  }

  getFlags() {
    return this.request<Array<{ key: string; value: string; description: string | null }>>('/admin/system/flags');
  }

  updateFlag(key: string, value: string, description?: string) {
    return this.request(`/admin/system/flags/${key}`, { method: 'PATCH', body: JSON.stringify({ value, description }) });
  }

  deleteFlag(key: string) {
    return this.request(`/admin/system/flags/${key}`, { method: 'DELETE' });
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const api = new ApiClient();
