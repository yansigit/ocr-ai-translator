export async function blobToDataUrl(blob: Blob): Promise<string> {
  const reader = new FileReader();

  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read blob as data URL.'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchImageAsDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to fetch image (${response.status})`);
  }

  return blobToDataUrl(await response.blob());
}

export async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value);
}