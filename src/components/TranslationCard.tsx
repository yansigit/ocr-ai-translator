import { Copy, Languages } from 'lucide-react';
import type { TranslationResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { copyText } from '@/utils/image';
import { getLanguageLabel } from '@/utils/languages';

export function TranslationCard({ result }: { result: TranslationResult }) {
  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-primary" />
            Translation Result
          </CardTitle>
          <CardDescription>
            {getLanguageLabel(result.sourceLanguage)} to {getLanguageLabel(result.targetLanguage)}
          </CardDescription>
        </div>
        <span className="rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-foreground">
          {Math.round(result.confidence * 100)}% confidence
        </span>
      </div>
      <div className="grid gap-3">
        <section className="rounded-2xl border border-border/60 bg-background/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Original</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{result.originalText || 'No text detected.'}</p>
        </section>
        <section className="rounded-2xl border border-border/60 bg-background/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Translated</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{result.translatedText || 'No translation available.'}</p>
        </section>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className="flex-1 min-w-0" onClick={() => void copyText(result.originalText)} variant="secondary">
          <Copy className="h-4 w-4" />
          Copy original
        </Button>
        <Button className="flex-1 min-w-0" onClick={() => void copyText(result.translatedText)} variant="secondary">
          <Copy className="h-4 w-4" />
          Copy translation
        </Button>
      </div>
    </Card>
  );
}