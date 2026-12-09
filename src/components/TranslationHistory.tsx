import { Copy, RefreshCcw, Trash2 } from 'lucide-react';
import type { TranslationHistoryItem } from '@/lib/types';
import { copyText } from '@/utils/image';
import { getLanguageLabel } from '@/utils/languages';

interface TranslationHistoryProps {
  items: TranslationHistoryItem[];
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

function timeAgo(timestamp: number): string {
  const minutes = Math.round((timestamp - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const iconButton = 'inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground';

export function TranslationHistory({ items, onDelete, onRetry }: TranslationHistoryProps) {
  return (
    <ul className="divide-y divide-divider">
      {items.map((item) => (
        <li className="flex gap-3 py-4" key={item.id}>
          <img alt="" className="h-14 w-14 shrink-0 rounded-lg bg-muted object-cover" src={item.imagePreview} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-medium text-foreground">{item.result.translatedText || 'No translation available.'}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.result.originalText || 'No text detected.'}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="truncate text-xs text-muted-foreground">
                <time dateTime={new Date(item.timestamp).toISOString()}>{timeAgo(item.timestamp)}</time> · {getLanguageLabel(item.result.targetLanguage)}
              </p>
              <div className="-mr-2 flex shrink-0">
                <button aria-label="Copy translation" className={iconButton} onClick={() => void copyText(item.result.translatedText)} title="Copy translation" type="button">
                  <Copy className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button aria-label="Translate again" className={iconButton} onClick={() => onRetry(item.id)} title="Translate again" type="button">
                  <RefreshCcw className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button aria-label="Delete" className={`${iconButton} hover:text-destructive`} onClick={() => onDelete(item.id)} title="Delete" type="button">
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
