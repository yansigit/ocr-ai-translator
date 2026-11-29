import { useEffect, useState } from 'react';
import type { TranslationState } from '@/lib/types';
import { DEFAULT_TRANSLATION_STATE, STORAGE_KEYS } from '@/utils/constants';
import { sendRuntimeMessage } from '@/utils/messaging';
import { getTranslationState } from '@/utils/storage';

export function useTranslation() {
  const [state, setState] = useState<TranslationState>(DEFAULT_TRANSLATION_STATE);

  useEffect(() => {
    void getTranslationState().then(setState);

    const handleChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'session' && changes[STORAGE_KEYS.translationState]?.newValue) {
        setState(changes[STORAGE_KEYS.translationState].newValue as TranslationState);
      }
    };

    chrome.storage.onChanged.addListener(handleChange);
    return () => chrome.storage.onChanged.removeListener(handleChange);
  }, []);

  return {
    state,
    triggerCapture: async () => {
      await sendRuntimeMessage({ type: 'sidepanel:trigger-capture' });
    },
    retryHistory: async (historyId: string) => {
      await sendRuntimeMessage({ type: 'sidepanel:retry-translation', payload: { historyId } });
    }
  };
}