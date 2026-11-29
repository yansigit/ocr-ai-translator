import { useEffect, useState } from 'react';
import type { AppSettings } from '@/lib/types';
import { sendRuntimeMessage } from '@/utils/messaging';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '@/utils/constants';

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void sendRuntimeMessage({ type: 'sidepanel:fetch-settings' })
      .then(setSettings)
      .finally(() => setIsLoading(false));

    const handleChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && changes[STORAGE_KEYS.settings]?.newValue) {
        setSettings(changes[STORAGE_KEYS.settings].newValue as AppSettings);
      }
    };

    chrome.storage.onChanged.addListener(handleChange);
    return () => chrome.storage.onChanged.removeListener(handleChange);
  }, []);

  const updateSettings = async (partial: Partial<AppSettings>) => {
    const next = await sendRuntimeMessage({ type: 'sidepanel:save-settings', payload: partial });
    setSettings(next);
    return next;
  };

  return { settings, isLoading, updateSettings };
}