import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getGuestUsage } from '@/utils/storage';

const GUEST_DAILY_LIMIT = 5;

interface GuestUsageBannerProps {
  onSignIn: () => void;
}

export function GuestUsageBanner({ onSignIn }: GuestUsageBannerProps) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const load = async () => {
      const usage = await getGuestUsage();
      setCount(usage.count);
    };
    void load();

    // Re-check on storage changes (count updates after translation)
    const listener = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.guestUsage?.newValue) {
        const today = new Date().toISOString().slice(0, 10);
        const val = changes.guestUsage.newValue as { date: string; count: number };
        if (val.date === today) {
          setCount(val.count);
        }
      }
    };
    chrome.storage.local.onChanged.addListener(listener);
    return () => chrome.storage.local.onChanged.removeListener(listener);
  }, []);

  const remaining = Math.max(0, GUEST_DAILY_LIMIT - count);
  const limitReached = remaining === 0;

  if (limitReached) {
    return (
      <div className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm">
        <p className="font-medium text-destructive">Daily free limit reached</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Create a free account for more translations.
        </p>
        <Button className="mt-2 w-full text-xs py-1.5" variant="primary" onClick={onSignIn}>
          Sign up for free
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-xl border border-border/60 bg-card/65 px-3 py-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{count}</span> / {GUEST_DAILY_LIMIT} free translations used today
      {count >= 3 && (
        <>
          {' '}&middot;{' '}
          <button className="underline hover:text-foreground" onClick={onSignIn}>
            Sign up for more
          </button>
        </>
      )}
    </div>
  );
}
