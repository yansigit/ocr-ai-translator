import { useCallback, useEffect, useState } from 'react';
import type { UserProfile } from '@shared/types';
import { apiClient } from '@/utils/api-client';

export function useUser() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiClient.user.getProfile();
      setProfile(data);
    } catch {
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return { profile, isLoading, refresh };
}
