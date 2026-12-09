import { ChevronDown } from 'lucide-react';
import type { TranslationSegment } from '@/lib/types';

export function SegmentView({ segments }: { segments: TranslationSegment[] }) {
  if (!segments.length) {
    return null;
  }

  return (
    <details className="group border-t border-divider">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between text-sm font-semibold text-foreground">
        Sentence by sentence
        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" strokeWidth={2} />
      </summary>
      <ol className="divide-y divide-divider pb-2">
        {segments.map((segment, index) => (
          <li className="py-3" key={`${segment.original}-${index}`}>
            <p className="text-sm text-foreground">{segment.translated}</p>
            <p className="mt-1 text-xs text-muted-foreground">{segment.original}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
