import type { RuntimeMessage } from '@/utils/messaging';

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type !== 'offscreen:crop-image') {
    return undefined;
  }

  void cropImage(message.payload)
    .then((croppedDataUrl) => sendResponse({ croppedDataUrl }))
    .catch((error) => {
      console.error('[Kimchigoose] Offscreen crop failed', error);
      sendResponse({ croppedDataUrl: message.payload.imageDataUrl });
    });

  return true;
});

async function cropImage(payload: Extract<RuntimeMessage, { type: 'offscreen:crop-image' }>['payload']): Promise<string> {
  const image = await loadImage(payload.imageDataUrl);

  const sourceX = Math.round(payload.rect.x * payload.devicePixelRatio);
  const sourceY = Math.round(payload.rect.y * payload.devicePixelRatio);
  const sourceWidth = Math.max(1, Math.round(payload.rect.width * payload.devicePixelRatio));
  const sourceHeight = Math.max(1, Math.round(payload.rect.height * payload.devicePixelRatio));
  const ratio = Math.min(1, payload.maxDimension / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * ratio));
  const targetHeight = Math.max(1, Math.round(sourceHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Unable to get 2D context for offscreen crop.');
  }

  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    targetWidth,
    targetHeight
  );

  return canvas.toDataURL('image/jpeg', payload.quality);
}

async function loadImage(source: string): Promise<HTMLImageElement> {
  const image = new Image();

  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to load image for offscreen processing.'));
    image.src = source;
  });
}