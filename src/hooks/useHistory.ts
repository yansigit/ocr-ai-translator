import { useEffect, useRef, useState } from 'react';
import type { TranslationHistoryItem } from '@/lib/types';
import { STORAGE_KEYS } from '@/utils/constants';
import { sendRuntimeMessage } from '@/utils/messaging';

export function useHistory() {
  const [history, setHistory] = useState<TranslationHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const hasLiveUpdate = useRef(false);

  useEffect(() => {
    let isActive = true;
    hasLiveUpdate.current = false;

    void sendRuntimeMessage({ type: 'sidepanel:fetch-history' })
      .then((items) => {
        if (!isActive || hasLiveUpdate.current) {
          return;
        }

        setHistory(items);
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    const handleChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.history]) {
        hasLiveUpdate.current = true;
        setHistory((changes[STORAGE_KEYS.history].newValue as TranslationHistoryItem[] | undefined) ?? []);
        setIsLoading(false);
      }
    };

    chrome.storage.onChanged.addListener(handleChange);
    return () => {
      isActive = false;
      chrome.storage.onChanged.removeListener(handleChange);
    };
  }, []);

  return {
    history,
    isLoading,
    deleteItem: async (id: string) => {
      await sendRuntimeMessage({ type: 'sidepanel:delete-history', payload: { id } });
    },
    clearAll: async () => {
      await sendRuntimeMessage({ type: 'sidepanel:clear-history' });
    }
  };
}