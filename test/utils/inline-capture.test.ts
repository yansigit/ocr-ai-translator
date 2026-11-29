import { beforeEach, describe, expect, it, vi } from 'vitest';

const { sendRuntimeMessage, translate } = vi.hoisted(() => ({
  sendRuntimeMessage: vi.fn(),
  translate: vi.fn(),
}));

vi.mock('@/utils/messaging', () => ({
  sendRuntimeMessage,
}));

vi.mock('@/utils/api-client', () => ({
  apiClient: {
    translate,
  },
  ApiError: class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

vi.mock('@/utils/tesseract', () => ({
  translateWithTesseract: vi.fn(),
}));

import { performInlineCapture } from '@/entrypoints/background/inline-capture';
import { getHistory, setAuthState } from '@/utils/storage';

describe('performInlineCapture', () => {
  beforeEach(async () => {
    sendRuntimeMessage.mockReset();
    translate.mockReset();

    sendRuntimeMessage.mockResolvedValue({
      croppedDataUrl: 'data:image/png;base64,cropped',
    });

    translate.mockResolvedValue({
      result: {
        originalText: 'こんにちは',
        translatedText: 'Hello',
        sourceLanguage: 'ja',
        targetLanguage: 'en',
        confidence: 0.95,
        segments: [],
      },
    });

    Object.assign(chrome.tabs, {
      captureVisibleTab: vi.fn(async () => 'data:image/png;base64,source'),
      sendMessage: vi.fn(async () => undefined),
    });

    Object.assign(chrome, {
      offscreen: {
        createDocument: vi.fn(async () => undefined),
        Reason: {
          BLOBS: 'BLOBS',
        },
      },
    });

    await setAuthState({
      isAuthenticated: true,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      accessTokenExpiresAt: Date.now() + 60_000,
      user: {
        id: 'user-1',
        email: 'user@example.com',
        name: 'User',
        role: 'user',
        planId: 'free',
        emailVerified: true,
      },
    });
  });

  it('stores inline shortcut translations in local history', async () => {
    await performInlineCapture(123, {
      rect: { x: 10, y: 20, width: 100, height: 80 },
      devicePixelRatio: 2,
      viewportWidth: 1280,
      viewportHeight: 720,
      scrollX: 0,
      scrollY: 0,
    });

    const history = await getHistory();

    expect(history).toHaveLength(1);
    expect(history[0]?.imagePreview).toBe('data:image/png;base64,cropped');
    expect(history[0]?.result.translatedText).toBe('Hello');
    expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(123, expect.objectContaining({
      type: 'inline:show-result',
    }));
  });
});