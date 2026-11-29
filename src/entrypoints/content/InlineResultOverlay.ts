import type { InlineErrorPayload, InlineLoadingPayload, InlineResultPayload } from '@/lib/types';

const OVERLAY_OFFSET_Y = 8;
const MAX_WIDTH = 420;
const MIN_WIDTH = 200;

/**
 * Manages persistent inline translation result overlays on the page.
 * Each overlay is anchored just below the selected region in document-absolute
 * coordinates so it scrolls with the page. Click to dismiss.
 */
export class InlineResultManager {
  private overlays = new Map<string, HTMLDivElement>();

  showLoading(payload: InlineLoadingPayload): void {
    this.removeOverlay(payload.id);

    const host = this.createHost(payload.id, payload.rect, payload.scrollX, payload.scrollY);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(this.createStyles());

    const container = document.createElement('div');
    container.className = 'container loading';
    container.innerHTML = `
      <div class="spinner"></div>
      <span class="loading-text">Translating…</span>
    `;

    shadow.appendChild(container);
    document.documentElement.appendChild(host);
    this.overlays.set(payload.id, host);
    this.addInteractionListeners(host, payload.id);
    this.clampToViewport(host);
  }

  showResult(payload: InlineResultPayload): void {
    this.removeOverlay(payload.id);

    const host = this.createHost(payload.id, payload.rect, payload.scrollX, payload.scrollY);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(this.createStyles());

    const container = document.createElement('div');
    container.className = 'container result';

    const header = document.createElement('div');
    header.className = 'header';
    header.innerHTML = `
      <span class="lang">${this.escapeHtml(payload.result.sourceLanguage)} → ${this.escapeHtml(payload.result.targetLanguage)}</span>
      <span class="confidence">${Math.round(payload.result.confidence * 100)}%</span>
    `;

    const body = document.createElement('div');
    body.className = 'body';

    if (payload.result.translatedText) {
      const translated = document.createElement('p');
      translated.className = 'translated';
      translated.textContent = payload.result.translatedText;
      body.appendChild(translated);

      if (payload.result.originalText && payload.result.originalText !== payload.result.translatedText) {
        const original = document.createElement('p');
        original.className = 'original';
        original.textContent = payload.result.originalText;
        body.appendChild(original);
      }
    } else {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'No text detected.';
      body.appendChild(empty);
    }

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Drag to move · Click to dismiss';

    container.append(header, body, hint);
    shadow.appendChild(container);
    document.documentElement.appendChild(host);
    this.overlays.set(payload.id, host);
    this.addInteractionListeners(host, payload.id);
    this.clampToViewport(host);
  }

  showError(payload: InlineErrorPayload): void {
    this.removeOverlay(payload.id);

    const host = this.createHost(payload.id, payload.rect, payload.scrollX, payload.scrollY);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(this.createStyles());

    const container = document.createElement('div');
    container.className = 'container error';

    const errorText = document.createElement('p');
    errorText.className = 'error-text';
    errorText.textContent = payload.error;

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Drag to move · Click to dismiss';

    container.append(errorText, hint);
    shadow.appendChild(container);
    document.documentElement.appendChild(host);
    this.overlays.set(payload.id, host);
    this.addInteractionListeners(host, payload.id);
    this.clampToViewport(host);
  }

  removeOverlay(id: string): void {
    const existing = this.overlays.get(id);
    if (existing) {
      existing.remove();
      this.overlays.delete(id);
    }
  }

  private createHost(
    id: string,
    rect: { x: number; y: number; width: number; height: number },
    scrollX: number,
    scrollY: number,
  ): HTMLDivElement {
    const host = document.createElement('div');
    host.id = `ocr-inline-result-${id}`;
    host.setAttribute('data-ocr-inline', 'true');

    const overlayWidth = Math.max(MIN_WIDTH, Math.min(rect.width, MAX_WIDTH));
    const absY = rect.y + rect.height + scrollY + OVERLAY_OFFSET_Y;
    const viewportRight = scrollX + window.innerWidth;
    const absX = Math.max(scrollX + 4, Math.min(rect.x + scrollX, viewportRight - overlayWidth - 4));

    host.style.cssText = `
      all: initial;
      position: absolute;
      left: ${absX}px;
      top: ${absY}px;
      width: ${overlayWidth}px;
      z-index: 2147483646;
      pointer-events: auto;
    `;
    return host;
  }

  private addInteractionListeners(host: HTMLDivElement, id: string): void {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    host.addEventListener('mousedown', (e) => {
      isDragging = false;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = parseFloat(host.style.left) || 0;
      origTop = parseFloat(host.style.top) || 0;
      e.preventDefault();
      e.stopPropagation();

      const onMouseMove = (moveEvent: MouseEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          isDragging = true;
          host.style.left = `${origLeft + dx}px`;
          host.style.top = `${origTop + dy}px`;
          host.style.cursor = 'grabbing';
        }
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        host.style.cursor = '';
        if (!isDragging) {
          this.removeOverlay(id);
        }
      };

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  }

  private clampToViewport(host: HTMLDivElement): void {
    requestAnimationFrame(() => {
      const hostRect = host.getBoundingClientRect();
      let left = parseFloat(host.style.left) || 0;
      let top = parseFloat(host.style.top) || 0;

      if (hostRect.right > window.innerWidth) {
        left -= hostRect.right - window.innerWidth + 8;
      }
      if (hostRect.left < 0) {
        left += -hostRect.left + 8;
      }
      if (hostRect.bottom > window.innerHeight) {
        top -= hostRect.bottom - window.innerHeight + 8;
      }
      if (hostRect.top < 0) {
        top += -hostRect.top + 8;
      }

      host.style.left = `${left}px`;
      host.style.top = `${top}px`;
    });
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  private createStyles(): HTMLStyleElement {
    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        font-family: system-ui, -apple-system, sans-serif;
      }

      .container {
        background: #1e293b;
        color: #f1f5f9;
        border-radius: 12px;
        padding: 12px 14px;
        box-shadow:
          0 20px 48px rgba(0, 0, 0, 0.32),
          0 0 0 1px rgba(255, 255, 255, 0.06);
        cursor: grab;
        transition: opacity 0.15s ease;
        font-size: 13px;
        line-height: 1.5;
        max-height: 320px;
        overflow-y: auto;
        animation: fadeIn 0.18s ease-out;
      }

      .container:hover {
        opacity: 0.92;
      }

      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(-4px); }
        to   { opacity: 1; transform: translateY(0); }
      }

      /* Loading */
      .loading {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 14px;
      }

      .spinner {
        width: 16px; height: 16px;
        border: 2px solid rgba(255,255,255,0.2);
        border-top-color: #f59e0b;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
        flex-shrink: 0;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      .loading-text {
        color: #94a3b8;
        font-size: 12px;
        font-weight: 500;
      }

      /* Result */
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
        gap: 8px;
      }

      .lang {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #f59e0b;
      }

      .confidence {
        font-size: 11px;
        font-weight: 600;
        color: #64748b;
        background: rgba(100, 116, 139, 0.15);
        padding: 2px 7px;
        border-radius: 999px;
      }

      .translated {
        margin: 0;
        font-size: 13px;
        font-weight: 500;
        color: #f1f5f9;
        white-space: pre-wrap;
        word-break: break-word;
      }

      .original {
        margin: 8px 0 0;
        font-size: 12px;
        color: #64748b;
        white-space: pre-wrap;
        word-break: break-word;
        border-top: 1px solid rgba(100, 116, 139, 0.2);
        padding-top: 8px;
      }

      .empty {
        margin: 0;
        color: #64748b;
        font-style: italic;
      }

      .hint {
        margin-top: 8px;
        font-size: 10px;
        color: #475569;
        text-align: right;
      }

      /* Error */
      .error .error-text {
        margin: 0;
        color: #fca5a5;
        font-size: 12px;
      }

      /* Scrollbar */
      .container::-webkit-scrollbar {
        width: 4px;
      }
      .container::-webkit-scrollbar-thumb {
        background: rgba(255,255,255,0.12);
        border-radius: 4px;
      }
    `;
    return style;
  }
}
