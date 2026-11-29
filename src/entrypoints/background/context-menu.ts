import { openSidePanelForTab, performDirectTranslation } from '@/entrypoints/background/capture';
import { startSelection } from '@/entrypoints/background/commands';
import { fetchImageAsDataUrl } from '@/utils/image';

let initialized = false;

export function setupContextMenu(): void {
  if (initialized) {
    return;
  }
  initialized = true;

  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: 'ocr-translate-selection',
      title: 'OCR Translate Selected Region',
      contexts: ['page', 'frame']
    });

    chrome.contextMenus.create({
      id: 'ocr-translate-image',
      title: 'Translate Image With OCR',
      contexts: ['image']
    });
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab?.id) {
      return;
    }

    if (info.menuItemId === 'ocr-translate-selection') {
      void startSelection(tab.id);
      return;
    }

    if (info.menuItemId === 'ocr-translate-image' && info.srcUrl) {
      void openSidePanelForTab(tab.id).catch((error) => {
        console.warn('[Kimchigoose] Unable to auto-open side panel for image translation', error);
      });

      void fetchImageAsDataUrl(info.srcUrl)
        .then((dataUrl) => performDirectTranslation(dataUrl))
        .catch((error) => {
          console.error('[Kimchigoose] Direct image translation failed', error);
        });
    }
  });
}