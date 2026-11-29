import {
  openSidePanelForTab,
  performCapture,
  setSelectionMode,
  setTranslationError
} from '@/entrypoints/background/capture';
import { performInlineCapture } from '@/entrypoints/background/inline-capture';
import type { RuntimeMessage } from '@/utils/messaging';

let initialized = false;

export function setupCommands(): void {
  if (initialized) {
    return;
  }
  initialized = true;

  chrome.commands.onCommand.addListener((command) => {
    if (command === 'activate-selection') {
      void startSelectionOnActiveTab();
    }
    if (command === 'inline-translate') {
      void startInlineSelectionOnActiveTab();
    }
  });

  chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender, sendResponse) => {
    if (message.type === 'selection:complete') {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse();
        return;
      }

      void performCapture(tabId, message.payload)
        .then(() => sendResponse())
        .catch((error) => {
          void setTranslationError(error instanceof Error ? error.message : 'Capture failed.');
          sendResponse();
        });

      return true;
    }

    if (message.type === 'selection:cancelled') {
      void setTranslationError('Selection cancelled.');
      sendResponse();
      return;
    }

    if (message.type === 'sidepanel:trigger-capture') {
      void startSelectionOnActiveTab()
        .then(() => sendResponse())
        .catch((error) => {
          void setTranslationError(error instanceof Error ? error.message : 'Unable to start selection.');
          sendResponse();
        });

      return true;
    }

    if (message.type === 'inline-selection:complete') {
      const tabId = sender.tab?.id;
      if (!tabId) {
        sendResponse();
        return;
      }

      void performInlineCapture(tabId, message.payload)
        .then(() => sendResponse())
        .catch(() => sendResponse());

      return true;
    }

    return undefined;
  });
}

export async function startSelectionOnActiveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error('No active tab available.');
  }
  await startSelection(tab.id);
}

export async function startSelection(tabId: number): Promise<void> {
  try {
    await openSidePanelForTab(tabId);
  } catch (error) {
    console.warn('[Kimchigoose] Unable to auto-open side panel before selection', error);
  }

  await setSelectionMode();

  try {
    await chrome.tabs.sendMessage(tabId, { type: 'selection:start' });
  } catch {
    throw new Error('Selection is not available on this page. Try a standard web page instead of a browser-internal page.');
  }
}

async function startInlineSelectionOnActiveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'selection:start-inline' });
  } catch {
    console.warn('[Kimchigoose] Inline selection not available on this page.');
  }
}