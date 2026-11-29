// ── Shared types between backend and extension ──

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  role: 'user' | 'admin';
  plan: PlanInfo;
  usage: UsageInfo;
  createdAt: number;
}

export interface PlanInfo {
  id: string;
  name: string;
  translationsPerDay: number;
  translationsPerMonth: number;
  maxImageSizeBytes: number;
  allowedModels: string[] | null;
  historySync: boolean;
  priorityQueue: boolean;
  customProviders: boolean;
}

export interface UsageInfo {
  daily: number;
  monthly: number;
  dailyLimit: number;
  monthlyLimit: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface ApiKeyInfo {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: number | null;
  createdAt: number;
}

export interface ProviderInfo {
  id: string;
  name: string;
  models: string[];
}

export interface HistoryItem {
  id: string;
  originalText: string | null;
  translatedText: string | null;
  sourceLanguage: string | null;
  targetLanguage: string | null;
  confidence: number | null;
  segments: Array<{ original: string; translated: string }> | null;
  model: string | null;
  provider: string | null;
  createdAt: number;
}

export interface BillingStatus {
  subscriptionStatus: 'none' | 'active' | 'past_due' | 'canceled' | 'trialing';
  planId: string;
  planName: string;
  currentPeriodEnd: number | null;
  cancelAtPeriodEnd: boolean;
}

// ── Admin Types ──

export interface AdminDashboardStats {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  totalTranslationsToday: number;
  totalTranslationsMonth: number;
  revenue: {
    mrr: number;
    totalRevenue: number;
  };
  errorRate: number;
  topModels: Array<{ model: string; count: number }>;
}

export interface AdminUserDetail {
  id: string;
  email: string;
  name: string | null;
  role: 'user' | 'admin';
  planId: string | null;
  planName: string | null;
  stripeCustomerId: string | null;
  subscriptionStatus: string;
  isBanned: boolean;
  banReason: string | null;
  createdAt: number;
  updatedAt: number;
  usageToday: number;
  usageThisMonth: number;
  totalTranslations: number;
  apiKeyCount: number;
}

export interface UsageAnalytics {
  period: string;
  data: Array<{
    date: string;
    count: number;
    successCount: number;
    errorCount: number;
  }>;
}

export interface ModelAnalytics {
  data: Array<{
    model: string;
    provider: string;
    count: number;
    avgLatencyMs: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    estimatedCost: number;
  }>;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  environment: string;
  uptime: number;
  d1: { status: string };
  kv: { status: string };
}
