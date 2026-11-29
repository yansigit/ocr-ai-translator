import { describe, expect, it } from 'vitest';
import type { TranslationHistoryItem } from '@/lib/types';
import { addHistoryItem, getHistory, normalizeSettings, saveSettings } from '@/utils/storage';

function createHistoryItem(id: string): TranslationHistoryItem {
  return {
    id,
    timestamp: Date.now(),
    imagePreview: 'data:image/png;base64,abc',
    result: {
      originalText: `original-${id}`,
      translatedText: `translated-${id}`,
      sourceLanguage: 'ja',
      targetLanguage: 'en',
      confidence: 0.9,
      segments: []
    },
  };
}

describe('storage utilities', () => {
  it('normalizes missing settings fields', () => {
    const settings = normalizeSettings({});

    expect(settings.targetLanguage).toBe('en');
    expect(settings.sourceLanguage).toBe('auto');
    expect(settings.autoOpenSidePanel).toBe(true);
  });

  it('keeps history within the configured limit', async () => {
    await saveSettings({ saveHistory: true, maxHistoryItems: 1 });

    await addHistoryItem(createHistoryItem('one'));
    await addHistoryItem(createHistoryItem('two'));

    const history = await getHistory();

    expect(history).toHaveLength(1);
    expect(history[0]?.id).toBe('two');
  });
});
