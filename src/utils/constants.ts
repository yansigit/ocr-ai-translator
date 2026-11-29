import type { AppSettings, AuthState, TranslationState } from '@/lib/types';

export const APP_NAME = import.meta.env.VITE_APP_NAME ?? 'Kimchigoose AI Translator';

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:8787';

export const DEFAULT_SETTINGS: AppSettings = {
  sourceLanguage: 'auto',
  targetLanguage: 'en',
  autoOpenSidePanel: true,
  saveHistory: true,
  maxHistoryItems: 100,
  useOfflineFallback: true,
  theme: 'system',
  imageQuality: 0.92,
  maxImageDimension: 2048
};

export const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  accessToken: null,
  refreshToken: null,
  accessTokenExpiresAt: null,
  user: null
};

export const DEFAULT_TRANSLATION_STATE: TranslationState = {
  status: 'idle',
  imagePreview: null,
  result: null,
  error: null,
  partialResult: null,
  lastUpdatedAt: 0
};

export const STORAGE_KEYS = {
  settings: 'settings',
  history: 'history',
  translationState: 'translationState',
  auth: 'auth'
} as const;

export const MIN_SELECTION_SIZE = 10;
export const RETRY_MAX_ATTEMPTS = 3;
export const RETRY_BASE_DELAY = 800;
