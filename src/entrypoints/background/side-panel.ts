import {
  retryHistoryTranslation,
  runConnectionTest,
  setAutoOpenSidePanelPreference
} from '@/entrypoints/background/capture';
import type { RuntimeMessage } from '@/utils/messaging';
import { clearAllHistory, getHistory, getSettings, removeHistoryItem, saveSettings } from '@/utils/storage';

let initialized = false;

export function setupSidePanelHandlers(): void {
  if (initialized) {
    return;
  }
  initialized = true;

  chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
    if (message.type === 'sidepanel:fetch-history') {
      getHistory().then(sendResponse).catch(() => sendResponse([]));
      return true;
    }

    if (message.type === 'sidepanel:delete-history') {
      removeHistoryItem(message.payload.id).then(() => sendResponse()).catch(() => sendResponse());
      return true;
    }

    if (message.type === 'sidepanel:clear-history') {
      clearAllHistory().then(() => sendResponse()).catch(() => sendResponse());
      return true;
    }

    if (message.type === 'sidepanel:fetch-settings') {
      getSettings().then(sendResponse).catch(() => sendResponse());
      return true;
    }

    if (message.type === 'sidepanel:save-settings') {
      saveSettings(message.payload)
        .then((settings) => {
          setAutoOpenSidePanelPreference(settings.autoOpenSidePanel);
          sendResponse(settings);
        })
        .catch(() => sendResponse());
      return true;
    }

    if (message.type === 'sidepanel:test-connection') {
      runConnectionTest()
        .then(sendResponse)
        .catch((error) => sendResponse({
          success: false,
          model: 'unknown',
          error: error instanceof Error ? error.message : 'Connection test failed'
        }));
      return true;
    }

    if (message.type === 'sidepanel:retry-translation') {
      retryHistoryTranslation(message.payload.historyId)
        .then(sendResponse)
        .catch(() => sendResponse(undefined));
      return true;
    }

    return undefined;
  });
}