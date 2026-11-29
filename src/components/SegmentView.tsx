import type { TranslationSegment } from '@/lib/types';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';

export function SegmentView({ segments }: { segments: TranslationSegment[] }) {
  if (!segments.length) {
    return null;
  }

  return (
    <Card className="space-y-3">
      <CardTitle>Segments</CardTitle>
      <CardDescription>Sentence-level alignment between source OCR and translation.</CardDescription>
      <div className="space-y-3">
        {segments.map((segment, index) => (
          <div className="rounded-2xl border border-border/60 bg-background/60 p-3" key={`${segment.original}-${index}`}>
            <p className="text-sm font-medium text-foreground">{segment.original}</p>
            <p className="mt-2 text-sm text-muted-foreground">{segment.translated}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}