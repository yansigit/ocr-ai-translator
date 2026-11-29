export function ImagePreview({ src }: { src: string | null }) {
  if (!src) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-[20px] border border-border/70 bg-card/70">
      <img alt="Selected region preview" className="block max-h-48 w-full object-contain" src={src} />
    </div>
  );
}