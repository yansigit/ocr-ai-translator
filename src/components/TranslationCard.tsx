import { ChevronDown, Copy } from 'lucide-react';
import type { TranslationResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { copyText } from '@/utils/image';
import { getLanguageLabel } from '@/utils/languages';

const LOW_CONFIDENCE = 0.8;

export function TranslationCard({ result }: { result: TranslationResult }) {
  const lowConfidence = result.confidence < LOW_CONFIDENCE;

  return (
    <article aria-live="polite" className="animate-rise space-y-4">
      <p className="text-xs font-medium text-muted-foreground">
        {getLanguageLabel(result.sourceLanguage)} → {getLanguageLabel(result.targetLanguage)}
      </p>
      <p className="whitespace-pre-wrap text-base leading-6 text-foreground">
        {result.translatedText || 'No translation available.'}
      </p>
      {lowConfidence ? (
        <p className="text-xs text-warning">
          Some text was hard to read ({Math.round(result.confidence * 100)}% confidence). Check it against the original.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-9 px-3.5 py-1.5" onClick={() => void copyText(result.translatedText)} variant="secondary">
          <Copy className="h-4 w-4" strokeWidth={1.75} />
          Copy translation
        </Button>
        <Button className="min-h-9 px-3.5 py-1.5" onClick={() => void copyText(result.originalText)} variant="ghost">
          Copy original
        </Button>
      </div>
      <details className="group border-t border-divider pt-1" open>
        <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-semibold text-foreground">
          Original text
          <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" strokeWidth={2} />
        </summary>
        <p className="whitespace-pre-wrap pb-1 text-sm text-muted-foreground">{result.originalText || 'No text detected.'}</p>
      </details>
    </article>
  );
}
