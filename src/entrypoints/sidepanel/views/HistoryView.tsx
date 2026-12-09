import { History, SearchX } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { TranslationHistory } from '@/components/TranslationHistory';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useHistory } from '@/hooks/useHistory';
import { useTranslation } from '@/hooks/useTranslation';
import { TARGET_LANGUAGES } from '@/utils/languages';

export function HistoryView() {
  const { history, isLoading, deleteItem, clearAll } = useHistory();
  const { retryHistory } = useTranslation();
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');

  const filteredHistory = history.filter((item) => {
    const matchesQuery = !query || item.result.originalText.toLowerCase().includes(query.toLowerCase()) || item.result.translatedText.toLowerCase().includes(query.toLowerCase());
    const matchesLanguage = language === 'all' || item.result.targetLanguage === language;
    return matchesQuery && matchesLanguage;
  });

  return (
    <div className="animate-rise space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[22px] font-semibold leading-[26px] tracking-[-0.02em]">History</h2>
        {history.length ? (
          <button
            className="text-sm font-semibold text-foreground underline underline-offset-2"
            onClick={() => {
              if (window.confirm('Delete all saved translations? This cannot be undone.')) void clearAll();
            }}
            type="button"
          >
            Clear all
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-[1fr_8.5rem] gap-2">
        <Input aria-label="Search history" className="rounded-full px-4" placeholder="Search translations" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Select aria-label="Filter by language" className="rounded-full" value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="all">All languages</option>
          {TARGET_LANGUAGES.map((item) => (
            <option key={item.code} value={item.code}>{item.name}</option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-4 pt-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : null}

      {!isLoading && !filteredHistory.length ? (
        history.length ? (
          <EmptyState
            description="Try a different word or language."
            icon={<SearchX className="h-10 w-10" strokeWidth={1.5} />}
            title="No history matches"
          />
        ) : (
          <EmptyState
            description="Translations you make are saved on this browser so you can copy or redo them later."
            icon={<History className="h-10 w-10" strokeWidth={1.5} />}
            title="No translations yet"
          />
        )
      ) : null}

      {!isLoading && filteredHistory.length ? (
        <TranslationHistory
          items={filteredHistory}
          onDelete={(id) => void deleteItem(id)}
          onRetry={(id) => void retryHistory(id)}
        />
      ) : null}
    </div>
  );
}
