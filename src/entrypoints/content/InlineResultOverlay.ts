import type { InlineErrorPayload, InlineLoadingPayload, InlineResultPayload } from '@/lib/types';
import { getLanguageLabel } from '@/utils/languages';

const OVERLAY_OFFSET_Y = 8;
const MAX_WIDTH = 380;
const MIN_WIDTH = 280;
const LOW_CONFIDENCE = 0.8;

const ICON_COPY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const ICON_ALERT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>';

/**
 * Manages persistent inline translation result overlays on the page.
 * Each overlay is anchored just below the selected region in document-absolute
 * coordinates so it scrolls with the page. Drag by the header; close with × or Esc.
 */
export class InlineResultManager {
  private overlays = new Map<string, HTMLDivElement>();

  constructor() {
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.overlays.size) return;
      const lastId = Array.from(this.overlays.keys()).pop();
      if (lastId) this.removeOverlay(lastId);
    });
  }

  showLoading(payload: InlineLoadingPayload): void {
    const { shadow, host } = this.mount(payload.id, payload.rect, payload.scrollX, payload.scrollY);

    const container = document.createElement('div');
    container.className = 'container loading';
    container.setAttribute('role', 'status');
    container.innerHTML = '<div class="spinner" aria-hidden="true"></div><span class="loading-text">Translating…</span>';

    shadow.appendChild(container);
    this.attach(payload.id, host, container);
  }

  showResult(payload: InlineResultPayload): void {
    const { shadow, host } = this.mount(payload.id, payload.rect, payload.scrollX, payload.scrollY);
    const { result } = payload;

    const container = document.createElement('div');
    container.className = 'container';
    container.setAttribute('role', 'dialog');
    container.setAttribute('aria-label', 'Translation');

    const header = this.createHeader(
      `${getLanguageLabel(result.sourceLanguage)} → ${getLanguageLabel(result.targetLanguage)}`,
      payload.id,
      result.translatedText || null,
    );

    const body = document.createElement('div');
    body.className = 'body';
    body.setAttribute('aria-live', 'polite');

    if (result.translatedText) {
      const translated = document.createElement('p');
      translated.className = 'translated';
      translated.textContent = result.translatedText;
      body.appendChild(translated);

      if (result.confidence < LOW_CONFIDENCE) {
        const warn = document.createElement('p');
        warn.className = 'warn';
        warn.textContent = `Some text was hard to read (${Math.round(result.confidence * 100)}% confidence).`;
        body.appendChild(warn);
      }

      if (result.originalText && result.originalText !== result.translatedText) {
        const details = document.createElement('details');
        details.className = 'original';
        const summary = document.createElement('summary');
        summary.textContent = 'Show original';
        const original = document.createElement('p');
        original.textContent = result.originalText;
        details.append(summary, original);
        details.addEventListener('toggle', () => {
          summary.textContent = details.open ? 'Hide original' : 'Show original';
        });
        body.appendChild(details);
      }
    } else {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'No text found in that area. Try selecting a larger region.';
      body.appendChild(empty);
    }

    container.append(header, body);
    shadow.appendChild(container);
    this.attach(payload.id, host, header);
  }

  showError(payload: InlineErrorPayload): void {
    const { shadow, host } = this.mount(payload.id, payload.rect, payload.scrollX, payload.scrollY);

    const container = document.createElement('div');
    container.className = 'container error';
    container.setAttribute('role', 'alert');

    const header = this.createHeader('Couldn’t translate that', payload.id, null, ICON_ALERT);

    const errorText = document.createElement('p');
    errorText.className = 'error-text';
    errorText.textContent = payload.error;

    container.append(header, errorText);
    shadow.appendChild(container);
    this.attach(payload.id, host, header);
  }

  removeOverlay(id: string): void {
    const existing = this.overlays.get(id);
    if (existing) {
      existing.remove();
      this.overlays.delete(id);
    }
  }

  private mount(id: string, rect: InlineLoadingPayload['rect'], scrollX: number, scrollY: number) {
    this.removeOverlay(id);
    const host = this.createHost(id, rect, scrollX, scrollY);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(this.createStyles());
    return { host, shadow };
  }

  private attach(id: string, host: HTMLDivElement, dragHandle: HTMLElement): void {
    document.documentElement.appendChild(host);
    this.overlays.set(id, host);
    this.addDragListeners(host, dragHandle);
    this.clampToViewport(host);
  }

  private createHeader(label: string, id: string, copyText: string | null, leadingIcon?: string): HTMLDivElement {
    const header = document.createElement('div');
    header.className = 'header';

    const title = document.createElement('span');
    title.className = 'label';
    if (leadingIcon) {
      title.innerHTML = leadingIcon;
      title.classList.add('label-alert');
    }
    title.append(document.createTextNode(label));

    const actions = document.createElement('div');
    actions.className = 'actions';

    if (copyText) {
      const copy = this.iconButton(ICON_COPY, 'Copy translation');
      copy.addEventListener('click', () => {
        void navigator.clipboard.writeText(copyText).then(() => {
          copy.innerHTML = ICON_CHECK;
          copy.setAttribute('aria-label', 'Copied');
          setTimeout(() => {
            copy.innerHTML = ICON_COPY;
            copy.setAttribute('aria-label', 'Copy translation');
          }, 1500);
        });
      });
      actions.appendChild(copy);
    }

    const close = this.iconButton(ICON_CLOSE, 'Close');
    close.addEventListener('click', () => this.removeOverlay(id));
    actions.appendChild(close);

    header.append(title, actions);
    return header;
  }

  private iconButton(icon: string, label: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn';
    button.innerHTML = icon;
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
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

  // Only the header drags, so the translated text stays selectable.
  private addDragListeners(host: HTMLDivElement, handle: HTMLElement): void {
    handle.addEventListener('mousedown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = parseFloat(host.style.left) || 0;
      const origTop = parseFloat(host.style.top) || 0;
      e.preventDefault();
      e.stopPropagation();

      const onMouseMove = (moveEvent: MouseEvent) => {
        host.style.left = `${origLeft + moveEvent.clientX - startX}px`;
        host.style.top = `${origTop + moveEvent.clientY - startY}px`;
      };

      const onMouseUp = () => {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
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

  private createStyles(): HTMLStyleElement {
    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        --bg: #ffffff;
        --fg: #222222;
        --muted: #6c6c6c;
        --divider: #ebebeb;
        --hover: #f2f2f2;
        --accent: #cc4b12;
        --danger: #c13515;
        --warn: #b45309;
        --ring: #222222;
      }

      @media (prefers-color-scheme: dark) {
        :host {
          --bg: #1e1e1e;
          --fg: #ebebeb;
          --muted: #a3a3a3;
          --divider: #333333;
          --hover: #2a2a2a;
          --accent: #ff8a4c;
          --danger: #ff7a66;
          --warn: #fbbf24;
          --ring: #ebebeb;
        }
      }

      .container {
        font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        -webkit-font-smoothing: antialiased;
        background: var(--bg);
        color: var(--fg);
        border-radius: 12px;
        padding: 4px 16px 14px;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08), 0 6px 16px rgba(0, 0, 0, 0.18);
        font-size: 14px;
        line-height: 20px;
        max-height: 340px;
        overflow-y: auto;
        animation: enter 200ms cubic-bezier(0.2, 0, 0, 1);
        transform-origin: top left;
      }

      @keyframes enter {
        from { opacity: 0; transform: translateY(-4px) scale(0.98); }
        to   { opacity: 1; transform: none; }
      }

      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 40px;
        margin-right: -8px;
        cursor: grab;
        user-select: none;
      }

      .header:active { cursor: grabbing; }

      .label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--muted);
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }

      .label-alert { color: var(--fg); font-size: 14px; font-weight: 600; }
      .label-alert svg { color: var(--danger); flex-shrink: 0; }

      .actions { display: flex; flex-shrink: 0; }

      .icon-btn {
        all: unset;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border-radius: 999px;
        color: var(--fg);
        cursor: pointer;
        transition: background-color 100ms ease-out;
      }

      .icon-btn:hover { background: var(--hover); }
      .icon-btn:focus-visible { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ring); }

      .translated {
        margin: 0;
        font-size: 16px;
        line-height: 24px;
        white-space: pre-wrap;
        word-break: break-word;
        user-select: text;
      }

      .warn { margin: 8px 0 0; font-size: 12px; line-height: 16px; color: var(--warn); }

      .original {
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid var(--divider);
      }

      .original summary {
        width: fit-content;
        font-size: 12px;
        font-weight: 600;
        color: var(--fg);
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
        list-style: none;
        border-radius: 4px;
      }

      .original summary::-webkit-details-marker { display: none; }
      .original summary:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ring); }

      .original p {
        margin: 6px 0 0;
        font-size: 13px;
        line-height: 18px;
        color: var(--muted);
        white-space: pre-wrap;
        word-break: break-word;
        user-select: text;
      }

      .empty, .error-text { margin: 0; color: var(--muted); }

      .loading {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 10px 16px;
        border-radius: 999px;
        cursor: grab;
      }

      .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid var(--divider);
        border-top-color: var(--accent);
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
        flex-shrink: 0;
      }

      @keyframes spin { to { transform: rotate(360deg); } }

      .loading-text { font-size: 14px; font-weight: 500; color: var(--fg); }

      .container::-webkit-scrollbar { width: 4px; }
      .container::-webkit-scrollbar-thumb { background: var(--divider); border-radius: 4px; }

      @media (prefers-reduced-motion: reduce) {
        .container { animation: none; }
        .spinner { animation-duration: 2s; }
      }
    `;
    return style;
  }
}
