import { ArchiveX, Eraser } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { TranslationHistory } from '@/components/TranslationHistory';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
    <div className="space-y-4 animate-rise">
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">History</h2>
            <p className="text-sm text-muted-foreground">Stored locally on this browser profile.</p>
          </div>
          <Button onClick={() => void clearAll()} variant="ghost">
            <Eraser className="h-4 w-4" />
            Clear all
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
          <Input placeholder="Search original or translated text" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="all">All languages</option>
            {TARGET_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>{item.name}</option>
            ))}
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : null}

      {!isLoading && !filteredHistory.length ? (
        <EmptyState
          description="Completed translations appear here so you can copy or retry them later."
          icon={<ArchiveX className="h-6 w-6" />}
          title="No history matches"
        />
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