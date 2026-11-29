import { Clock3, Copy, RefreshCcw, Trash2 } from 'lucide-react';
import type { TranslationHistoryItem } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { copyText } from '@/utils/image';
import { getLanguageLabel } from '@/utils/languages';

interface TranslationHistoryProps {
  items: TranslationHistoryItem[];
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
}

export function TranslationHistory({ items, onDelete, onRetry }: TranslationHistoryProps) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <Card className="space-y-3" key={item.id}>
          <div className="flex gap-3">
            <img alt="Captured translation preview" className="h-20 w-20 rounded-2xl border border-border/60 object-cover" src={item.imagePreview} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" />
                {new Date(item.timestamp).toLocaleString()}
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-medium text-foreground">{item.result.originalText || 'No text detected.'}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {getLanguageLabel(item.result.targetLanguage)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button className="flex-1 min-w-0" onClick={() => void copyText(item.result.translatedText)} variant="secondary">
              <Copy className="h-4 w-4" />
              Copy
            </Button>
            <Button className="flex-1 min-w-0" onClick={() => onRetry(item.id)} variant="ghost">
              <RefreshCcw className="h-4 w-4" />
              Retry
            </Button>
            <Button className="flex-1 min-w-0" onClick={() => onDelete(item.id)} variant="danger">
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}