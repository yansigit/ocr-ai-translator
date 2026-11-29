import { InlineResultManager } from '@/entrypoints/content/InlineResultOverlay';
import { SelectionOverlayController } from '@/entrypoints/content/SelectionOverlayController';
import { sendRuntimeMessage } from '@/utils/messaging';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    let controller: SelectionOverlayController | null = null;
    const inlineResults = new InlineResultManager();

    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'selection:start') {
        if (controller) {
          controller.destroy();
        }

        const host = document.createElement('div');
        host.id = 'ocr-ai-translator-selection-overlay';
        document.documentElement.appendChild(host);
        const shadowRoot = host.attachShadow({ mode: 'open' });

        controller = new SelectionOverlayController(host, shadowRoot, {
          onComplete: (rect) => {
            if (rect) {
              void sendRuntimeMessage({
                type: 'selection:complete',
                payload: {
                  rect,
                  devicePixelRatio: window.devicePixelRatio,
                  viewportWidth: window.innerWidth,
                  viewportHeight: window.innerHeight
                }
              });
            } else {
              void sendRuntimeMessage({ type: 'selection:cancelled' });
            }

            controller?.destroy();
            controller = null;
          }
        });
      }

      if (message.type === 'selection:start-inline') {
        if (controller) {
          controller.destroy();
        }

        const host = document.createElement('div');
        host.id = 'ocr-ai-translator-selection-overlay';
        document.documentElement.appendChild(host);
        const shadowRoot = host.attachShadow({ mode: 'open' });

        controller = new SelectionOverlayController(host, shadowRoot, {
          onComplete: (rect) => {
            if (rect) {
              void sendRuntimeMessage({
                type: 'inline-selection:complete',
                payload: {
                  rect,
                  devicePixelRatio: window.devicePixelRatio,
                  viewportWidth: window.innerWidth,
                  viewportHeight: window.innerHeight,
                  scrollX: window.scrollX,
                  scrollY: window.scrollY
                }
              });
            } else {
              void sendRuntimeMessage({ type: 'selection:cancelled' });
            }

            controller?.destroy();
            controller = null;
          }
        });
      }

      if (message.type === 'selection:cancel') {
        controller?.destroy();
        controller = null;
      }

      if (message.type === 'inline:show-loading') {
        inlineResults.showLoading(message.payload);
      }

      if (message.type === 'inline:show-result') {
        inlineResults.showResult(message.payload);
      }

      if (message.type === 'inline:show-error') {
        inlineResults.showError(message.payload);
      }
    });
  }
});