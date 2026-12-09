export function ImagePreview({ src }: { src: string | null }) {
  if (!src) {
    return null;
  }

  return (
    <div className="flex justify-center overflow-hidden rounded-[var(--radius)] bg-muted">
      <img alt="Selected region preview" className="block max-h-36 w-auto object-contain" src={src} />
    </div>
  );
}
