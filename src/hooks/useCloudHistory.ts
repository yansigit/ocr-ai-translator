import { useCallback, useState } from 'react';
import type { HistoryItem } from '@shared/types';
import { apiClient } from '@/utils/api-client';

export function useCloudHistory() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async (p = 1) => {
    setIsLoading(true);
    try {
      const data = await apiClient.history.list(p, 20);
      setItems(p === 1 ? data.items : (prev) => [...prev, ...data.items]);
      setTotal(data.total);
      setPage(p);
    } catch {
      // silently fail
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadMore = useCallback(() => load(page + 1), [load, page]);

  const deleteItem = useCallback(async (id: string) => {
    await apiClient.history.delete(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    setTotal((prev) => prev - 1);
  }, []);

  const hasMore = items.length < total;

  return { items, total, isLoading, hasMore, load, loadMore, deleteItem };
}
