import { apiClient, ApiError } from '@/utils/api-client';
import type {
  AppSettings,
  ConnectionTestResult,
  CropImageRequest,
  SelectionCompletePayload,
  SelectionRect,
  TranslationHistoryItem,
  TranslationResult
} from '@/lib/types';
import { RETRY_BASE_DELAY, RETRY_MAX_ATTEMPTS } from '@/utils/constants';
import { sendRuntimeMessage } from '@/utils/messaging';
import {
  addHistoryItem,
  getAuthState,
  getHistory,
  getSettings,
  getTranslationState,
  resetTranslationState,
  setGuestUsage,
  setTranslationState
} from '@/utils/storage';
import { translateWithTesseract } from '@/utils/tesseract';

let offscreenReady = false;
let autoOpenSidePanelEnabled = true;

export async function primeSidePanelPreference(): Promise<void> {
  autoOpenSidePanelEnabled = (await getSettings()).autoOpenSidePanel;
}

export function setAutoOpenSidePanelPreference(value: boolean): void {
  autoOpenSidePanelEnabled = value;
}

export async function setSelectionMode(): Promise<void> {
  await setTranslationState({
    status: 'selecting',
    imagePreview: null,
    result: null,
    error: null,
    partialResult: null
  });
}

export async function setTranslationError(message: string): Promise<void> {
  await setTranslationState({
    status: 'error',
    imagePreview: null,
    result: null,
    error: message,
    partialResult: null
  });
}

export async function performCapture(tabId: number, selection: SelectionCompletePayload): Promise<void> {
  const settings = await getSettings();

  await setTranslationState({
    status: 'capturing',
    imagePreview: null,
    result: null,
    error: null,
    partialResult: null
  });

  const screenshotDataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });
  const imagePreview = await cropViaOffscreen({
    imageDataUrl: screenshotDataUrl,
    rect: selection.rect,
    devicePixelRatio: selection.devicePixelRatio,
    maxDimension: settings.maxImageDimension,
    quality: settings.imageQuality
  });

  await runTranslation(imagePreview, settings);
}

export async function performDirectTranslation(imageDataUrl: string): Promise<void> {
  const settings = await getSettings();
  await runTranslation(imageDataUrl, settings);
}

export async function openSidePanelForTab(tabId: number): Promise<void> {
  if (!autoOpenSidePanelEnabled) {
    return;
  }

  await chrome.sidePanel.open({ tabId });
}

export async function retryHistoryTranslation(historyId: string): Promise<TranslationResult> {
  const settings = await getSettings();
  const history = await getHistory();
  const item = history.find((entry) => entry.id === historyId);
  if (!item) {
    throw new Error('History entry not found.');
  }

  await runTranslation(item.imagePreview, settings);
  const state = await getTranslationState();
  if (!state.result) {
    throw new Error('Retry did not produce a result.');
  }
  return state.result;
}

export async function runConnectionTest(): Promise<ConnectionTestResult> {
  const result = await apiClient.testConnection();
  return {
    success: result.connected,
    model: result.user?.plan.name ?? 'unknown',
    error: result.error
  };
}

interface TranslationResponse {
  result: TranslationResult;
  usage?: { daily: number; monthly: number; dailyLimit: number; monthlyLimit: number };
}

async function translateViaBackend(
  imageDataUrl: string,
  settings: AppSettings,
): Promise<TranslationResponse> {
  const base64 = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
  const response = await apiClient.translate(base64, settings.targetLanguage, settings.sourceLanguage);
  return response;
}

async function guestTranslateViaBackend(
  imageDataUrl: string,
  settings: AppSettings,
): Promise<TranslationResponse> {
  const base64 = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
  const response = await apiClient.guestTranslate(base64, settings.targetLanguage, settings.sourceLanguage);
  return response;
}

async function runTranslation(imageDataUrl: string, settings: AppSettings): Promise<void> {
  await setTranslationState({
    status: 'processing',
    imagePreview: imageDataUrl,
    result: null,
    error: null,
    partialResult: null
  });

  const auth = await getAuthState();
  const useGuestMode = !auth.isAuthenticated;

  try {
    const response = await withRetry(
      () => useGuestMode
        ? guestTranslateViaBackend(imageDataUrl, settings)
        : translateViaBackend(imageDataUrl, settings),
      { maxRetries: RETRY_MAX_ATTEMPTS, baseDelay: RETRY_BASE_DELAY },
    );

    if (useGuestMode && response.usage) {
      await setGuestUsage(response.usage.daily);
    }

    await finalizeTranslation(imageDataUrl, response.result);
  } catch (error) {
    // Show specific messages for auth/quota errors
    if (error instanceof ApiError) {
      if (error.status === 401 && !useGuestMode) {
        await setTranslationState({
          status: 'error',
          imagePreview: imageDataUrl,
          result: null,
          error: 'Session expired. Please sign in again.',
          partialResult: null
        });
        return;
      }
      if (error.status === 429) {
        const message = useGuestMode && error.code === 'guest_quota_exceeded'
          ? 'Daily free limit reached. Create an account for more translations!'
          : error.message;
        await setTranslationState({
          status: 'error',
          imagePreview: imageDataUrl,
          result: null,
          error: message,
          partialResult: null
        });
        return;
      }
    }

    // Try Tesseract fallback
    if (settings.useOfflineFallback) {
      try {
        const fallbackResult = await translateWithTesseract(imageDataUrl, settings);
        await finalizeTranslation(imageDataUrl, fallbackResult);
        return;
      } catch (fallbackError) {
        console.error('[Kimchigoose] Offline fallback failed', fallbackError);
      }
    }

    const message = error instanceof Error ? error.message : 'Translation failed.';
    await setTranslationState({
      status: 'error',
      imagePreview: imageDataUrl,
      result: null,
      error: message,
      partialResult: null
    });
  }
}

async function finalizeTranslation(
  imageDataUrl: string,
  result: TranslationResult,
): Promise<void> {
  const historyItem: TranslationHistoryItem = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    imagePreview: imageDataUrl,
    result,
  };

  await addHistoryItem(historyItem);

  await setTranslationState({
    status: 'complete',
    imagePreview: imageDataUrl,
    result,
    error: null,
    partialResult: null
  });
}

async function ensureOffscreenDocument(): Promise<void> {
  if (offscreenReady) {
    return;
  }

  try {
    await chrome.offscreen.createDocument({
      url: '/offscreen.html',
      reasons: [chrome.offscreen.Reason.BLOBS],
      justification: 'Crop screenshots and scale the captured region for OCR processing.'
    });
  } catch (error) {
    const message = String(error);
    if (!message.includes('single offscreen document') && !message.includes('exists')) {
      throw error;
    }
  }

  // Wait briefly for the offscreen document's scripts to load and register listeners
  await new Promise((resolve) => setTimeout(resolve, 100));
  offscreenReady = true;
}

async function cropViaOffscreen(request: CropImageRequest): Promise<string> {
  await ensureOffscreenDocument();
  const response = await sendRuntimeMessage({ type: 'offscreen:crop-image', payload: request });
  return response.croppedDataUrl;
}

interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
}

async function withRetry<T>(operation: () => Promise<T>, options: RetryOptions): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (isNonRetryableError(error) || attempt === options.maxRetries) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, options.baseDelay * (2 ** attempt)));
    }
  }

  throw lastError;
}

function isNonRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401 || error.status === 403 || error.status === 429;
  }
  const message = String(error).toLowerCase();
  return message.includes('api key') || message.includes('401') || message.includes('403');
}

export function normalizeSelectionRect(rect: SelectionRect): SelectionRect {
  return {
    x: Math.max(0, rect.x),
    y: Math.max(0, rect.y),
    width: Math.max(0, rect.width),
    height: Math.max(0, rect.height)
  };
}

void resetTranslationState();
