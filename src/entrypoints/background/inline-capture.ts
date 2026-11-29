import { apiClient, ApiError } from '@/utils/api-client';
import type {
  AppSettings,
  CropImageRequest,
  SelectionCompletePayload,
  TranslationResult
} from '@/lib/types';
import { RETRY_BASE_DELAY, RETRY_MAX_ATTEMPTS } from '@/utils/constants';
import { sendRuntimeMessage } from '@/utils/messaging';
import { addHistoryItem, getAuthState, getSettings, setGuestUsage } from '@/utils/storage';
import { translateWithTesseract } from '@/utils/tesseract';

let offscreenReady = false;

interface InlineTranslationResponse {
  result: TranslationResult;
  usage?: { daily: number; monthly: number; dailyLimit: number; monthlyLimit: number };
}

async function translateViaBackend(
  imageDataUrl: string,
  settings: AppSettings,
): Promise<InlineTranslationResponse> {
  const base64 = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
  return apiClient.translate(base64, settings.targetLanguage, settings.sourceLanguage);
}

async function guestTranslateViaBackend(
  imageDataUrl: string,
  settings: AppSettings,
): Promise<InlineTranslationResponse> {
  const base64 = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
  return apiClient.guestTranslate(base64, settings.targetLanguage, settings.sourceLanguage);
}

async function saveInlineHistoryItem(imageDataUrl: string, result: TranslationResult): Promise<void> {
  await addHistoryItem({
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    imagePreview: imageDataUrl,
    result,
  });
}

export async function performInlineCapture(
  tabId: number,
  selection: SelectionCompletePayload,
): Promise<void> {
  const settings = await getSettings();
  const inlineId = crypto.randomUUID();

  const scrollX = selection.scrollX ?? 0;
  const scrollY = selection.scrollY ?? 0;
  const rect = selection.rect;

  // Show loading spinner on page immediately
  await chrome.tabs.sendMessage(tabId, {
    type: 'inline:show-loading',
    payload: { id: inlineId, rect, scrollX, scrollY }
  });

  const auth = await getAuthState();
  const useGuestMode = !auth.isAuthenticated;

  try {
    const screenshotDataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });
    const croppedImage = await cropViaOffscreen({
      imageDataUrl: screenshotDataUrl,
      rect: selection.rect,
      devicePixelRatio: selection.devicePixelRatio,
      maxDimension: settings.maxImageDimension,
      quality: settings.imageQuality
    });

    const response = await withRetry(
      () => useGuestMode
        ? guestTranslateViaBackend(croppedImage, settings)
        : translateViaBackend(croppedImage, settings),
      { maxRetries: RETRY_MAX_ATTEMPTS, baseDelay: RETRY_BASE_DELAY },
    );

    if (useGuestMode && response.usage) {
      await setGuestUsage(response.usage.daily);
    }

    await saveInlineHistoryItem(croppedImage, response.result);

    await chrome.tabs.sendMessage(tabId, {
      type: 'inline:show-result',
      payload: { id: inlineId, rect, scrollX, scrollY, result: response.result }
    });
  } catch (error) {
    let result: TranslationResult | null = null;
    let fallbackImage: string | null = null;

    if (settings.useOfflineFallback && !(error instanceof ApiError && (error.status === 401 || error.status === 429))) {
      try {
        const screenshotDataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });
        const croppedImage = await cropViaOffscreen({
          imageDataUrl: screenshotDataUrl,
          rect: selection.rect,
          devicePixelRatio: selection.devicePixelRatio,
          maxDimension: settings.maxImageDimension,
          quality: settings.imageQuality
        });
        fallbackImage = croppedImage;
        result = await translateWithTesseract(croppedImage, settings);
      } catch {
        // fallback also failed, show original error
      }
    }

    if (result && fallbackImage) {
      await saveInlineHistoryItem(fallbackImage, result);

      await chrome.tabs.sendMessage(tabId, {
        type: 'inline:show-result',
        payload: { id: inlineId, rect, scrollX, scrollY, result }
      });
    } else {
      let message = error instanceof Error ? error.message : 'Translation failed.';
      if (useGuestMode && error instanceof ApiError && error.code === 'guest_quota_exceeded') {
        message = 'Daily free limit reached. Create an account for more translations!';
      }
      await chrome.tabs.sendMessage(tabId, {
        type: 'inline:show-error',
        payload: { id: inlineId, rect, scrollX, scrollY, error: message }
      });
    }
  }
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
