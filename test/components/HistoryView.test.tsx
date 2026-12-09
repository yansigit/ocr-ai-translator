import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TranslationHistoryItem } from '@/lib/types';

const { sendRuntimeMessage, retryHistory } = vi.hoisted(() => ({
  sendRuntimeMessage: vi.fn(),
  retryHistory: vi.fn(),
}));

vi.mock('@/utils/messaging', () => ({
  sendRuntimeMessage,
}));

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    retryHistory,
  }),
}));

import { HistoryView } from '@/entrypoints/sidepanel/views/HistoryView';

function createHistoryItem(): TranslationHistoryItem {
  return {
    id: 'history-1',
    timestamp: Date.now(),
    imagePreview: 'data:image/png;base64,abc',
    result: {
      originalText: 'こんにちは',
      translatedText: 'Hello',
      sourceLanguage: 'ja',
      targetLanguage: 'en',
      confidence: 0.95,
      segments: [],
    },
  };
}

describe('HistoryView', () => {
  beforeEach(() => {
    sendRuntimeMessage.mockReset();
    retryHistory.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('updates automatically when history storage changes', async () => {
    sendRuntimeMessage.mockImplementation(async (message: { type: string }) => {
      if (message.type === 'sidepanel:fetch-history') {
        return [];
      }

      throw new Error(`Unexpected message type: ${message.type}`);
    });

    render(<HistoryView />);

    await screen.findByText('No translations yet');

    await chrome.storage.local.set({ history: [createHistoryItem()] });

    expect(await screen.findByText('こんにちは')).toBeInTheDocument();
  });

  it('keeps a live history update when the initial fetch resolves late with stale data', async () => {
    const historyItem = createHistoryItem();
    let resolveFetch: ((value: TranslationHistoryItem[]) => void) | undefined;

    sendRuntimeMessage.mockImplementation((message: { type: string }) => {
      if (message.type === 'sidepanel:fetch-history') {
        return new Promise<TranslationHistoryItem[]>((resolve) => {
          resolveFetch = resolve;
        });
      }

      throw new Error(`Unexpected message type: ${message.type}`);
    });

    render(<HistoryView />);

    await waitFor(() => {
      expect(sendRuntimeMessage).toHaveBeenCalledWith({ type: 'sidepanel:fetch-history' });
    });

    await chrome.storage.local.set({ history: [historyItem] });
    expect(await screen.findByText('こんにちは')).toBeInTheDocument();

    await act(async () => {
      resolveFetch?.([]);
    });

    expect(screen.getByText('こんにちは')).toBeInTheDocument();
    expect(screen.queryByText('No translations yet')).not.toBeInTheDocument();
  });
});