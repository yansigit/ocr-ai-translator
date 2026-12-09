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
      <div className="mb-6 rounded-[var(--radius)] border border-border p-4">
        <p className="text-sm font-semibold text-foreground">You've used today's free translations</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a free account to keep translating. Guest translations reset tomorrow.
        </p>
        <Button className="mt-3 w-full" variant="primary" onClick={onSignIn}>
          Sign up for free
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground">{count}</span> / {GUEST_DAILY_LIMIT} free translations used today
        </span>
        {count >= 3 ? (
          <button className="font-semibold text-foreground underline underline-offset-2" onClick={onSignIn} type="button">
            Get more
          </button>
        ) : null}
      </div>
      <div
        aria-label="Free translations used today"
        aria-valuemax={GUEST_DAILY_LIMIT}
        aria-valuemin={0}
        aria-valuenow={count}
        className="mt-2 h-1 overflow-hidden rounded-full bg-accent"
        role="progressbar"
      >
        <div className="h-full rounded-full bg-foreground transition-[width] duration-300" style={{ width: `${(count / GUEST_DAILY_LIMIT) * 100}%` }} />
      </div>
    </div>
  );
}
