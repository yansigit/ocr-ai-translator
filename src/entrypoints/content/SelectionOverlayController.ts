import type { SelectionRect } from '@/lib/types';
import { MIN_SELECTION_SIZE } from '@/utils/constants';

interface SelectionOverlayOptions {
  onComplete: (rect: SelectionRect | null) => void;
}

export class SelectionOverlayController {
  private readonly host: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly instructions: HTMLDivElement;
  private readonly options: SelectionOverlayOptions;
  private isDrawing = false;
  private startX = 0;
  private startY = 0;
  private currentRect: SelectionRect = { x: 0, y: 0, width: 0, height: 0 };

  constructor(host: HTMLDivElement, shadowRoot: ShadowRoot, options: SelectionOverlayOptions) {
    this.host = host;
    this.options = options;

    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .overlay {
        position: fixed;
        inset: 0;
        cursor: crosshair;
        user-select: none;
        z-index: 2147483647;
      }
      .instructions {
        position: absolute;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        padding: 10px 18px;
        border-radius: 999px;
        background: #ffffff;
        color: #222222;
        font: 500 14px/20px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08), 0 6px 16px rgba(0, 0, 0, 0.18);
        pointer-events: none;
      }
      canvas {
        display: block;
        width: 100vw;
        height: 100vh;
      }
    `;
    shadowRoot.appendChild(style);

    const overlay = document.createElement('div');
    overlay.className = 'overlay';

    this.instructions = document.createElement('div');
    this.instructions.className = 'instructions';
    this.instructions.textContent = 'Drag over the text to translate · Esc to cancel';

    this.canvas = document.createElement('canvas');
    this.canvas.width = window.innerWidth * window.devicePixelRatio;
    this.canvas.height = window.innerHeight * window.devicePixelRatio;
    this.context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.context.scale(window.devicePixelRatio, window.devicePixelRatio);

    overlay.append(this.instructions, this.canvas);
    shadowRoot.appendChild(overlay);

    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('keydown', this.onKeyDown, true);
    this.render();
  }

  destroy(): void {
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('keydown', this.onKeyDown, true);
    this.host.remove();
  }

  private onMouseDown = (event: MouseEvent): void => {
    event.preventDefault();
    this.isDrawing = true;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.currentRect = { x: event.clientX, y: event.clientY, width: 0, height: 0 };
    this.instructions.style.display = 'none';
    this.render();
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.isDrawing) {
      return;
    }

    this.currentRect = {
      x: Math.min(this.startX, event.clientX),
      y: Math.min(this.startY, event.clientY),
      width: Math.abs(event.clientX - this.startX),
      height: Math.abs(event.clientY - this.startY)
    };

    this.render();
  };

  private onMouseUp = (event: MouseEvent): void => {
    event.preventDefault();
    this.isDrawing = false;

    if (this.currentRect.width < MIN_SELECTION_SIZE || this.currentRect.height < MIN_SELECTION_SIZE) {
      this.currentRect = { x: 0, y: 0, width: 0, height: 0 };
      this.instructions.style.display = 'block';
      this.render();
      return;
    }

    this.options.onComplete(this.currentRect);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.options.onComplete(null);
    }
  };

  private render(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.context.clearRect(0, 0, width, height);
    this.context.fillStyle = 'rgba(0, 0, 0, 0.4)';
    this.context.fillRect(0, 0, width, height);

    if (!this.currentRect.width || !this.currentRect.height) {
      return;
    }

    const rect = this.currentRect;
    this.context.clearRect(rect.x, rect.y, rect.width, rect.height);
    // White edge with a faint dark halo stays visible on both light and dark pages.
    this.context.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    this.context.lineWidth = 4;
    this.context.strokeRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2);
    this.context.strokeStyle = '#ffffff';
    this.context.lineWidth = 2;
    this.context.strokeRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2);
    this.drawDimensions(rect);
  }

  private drawDimensions(rect: SelectionRect): void {
    const label = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    this.context.font = '500 12px ui-sans-serif, system-ui, sans-serif';
    const labelWidth = this.context.measureText(label).width + 20;
    const x = rect.x;
    const y = Math.max(30, rect.y - 8);

    this.context.fillStyle = '#ffffff';
    this.context.beginPath();
    this.context.roundRect(x, y - 22, labelWidth, 22, 11);
    this.context.fill();
    this.context.fillStyle = '#222222';
    this.context.fillText(label, x + 10, y - 7);
  }
}