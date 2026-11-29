export interface TranslationSegment {
  original: string;
  translated: string;
}

export interface TranslationResult {
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  confidence: number;
  segments: TranslationSegment[];
}

export interface TranslationHistoryItem {
  id: string;
  timestamp: number;
  imagePreview: string;
  result: TranslationResult;
}

export interface AppSettings {
  sourceLanguage: string;
  targetLanguage: string;
  autoOpenSidePanel: boolean;
  saveHistory: boolean;
  maxHistoryItems: number;
  useOfflineFallback: boolean;
  theme: 'light' | 'dark' | 'system';
  imageQuality: number;
  maxImageDimension: number;
}

export interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: number | null;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: 'user' | 'admin';
    planId: string;
    emailVerified: boolean;
  } | null;
}

export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptureContext {
  rect: SelectionRect;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
  tabId: number;
}

export type TranslationStatus =
  | 'idle'
  | 'selecting'
  | 'capturing'
  | 'processing'
  | 'streaming'
  | 'complete'
  | 'error';

export interface TranslationState {
  status: TranslationStatus;
  imagePreview: string | null;
  result: TranslationResult | null;
  error: string | null;
  partialResult: Partial<TranslationResult> | null;
  lastUpdatedAt: number;
}

export interface SelectionCompletePayload {
  rect: SelectionRect;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
  scrollX?: number;
  scrollY?: number;
}

export interface CropImageRequest {
  imageDataUrl: string;
  rect: SelectionRect;
  devicePixelRatio: number;
  maxDimension: number;
  quality: number;
}

export interface CropImageResponse {
  croppedDataUrl: string;
}

export interface ConnectionTestResult {
  success: boolean;
  model: string;
  error?: string;
}

export interface HistoryFilters {
  query: string;
  targetLanguage: string;
}

export interface InlineResultPayload {
  id: string;
  rect: SelectionRect;
  scrollX: number;
  scrollY: number;
  result: TranslationResult;
}

export interface InlineLoadingPayload {
  id: string;
  rect: SelectionRect;
  scrollX: number;
  scrollY: number;
}

export interface InlineErrorPayload {
  id: string;
  rect: SelectionRect;
  scrollX: number;
  scrollY: number;
  error: string;
}