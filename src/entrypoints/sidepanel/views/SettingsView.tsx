import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiSettings } from '@/components/ApiSettings';
import { EmptyState } from '@/components/EmptyState';
import { useConnectionStatus } from '@/hooks/useConnectionStatus';
import { useSettings } from '@/hooks/useSettings';
import type { AppSettings } from '@/lib/types';

export function SettingsView() {
  const { settings, isLoading, updateSettings } = useSettings();
  const { status, result, testConnection } = useConnectionStatus();
  const [draft, setDraft] = useState<AppSettings | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  if (isLoading || !draft) {
    return (
      <EmptyState
        description="Loading settings."
        icon={<SlidersHorizontal className="h-6 w-6" />}
        title="Preparing settings"
      />
    );
  }

  return (
    <div className="animate-rise space-y-4">
      <ApiSettings
        connectionMessage={result ? (result.success ? `Connected (${result.model})` : result.error ?? 'Connection failed') : null}
        connectionStatus={status}
        draft={draft}
        onChange={(nextDraft) => {
          setDraft(nextDraft);
          void updateSettings(nextDraft);
        }}
        onTestConnection={() => void testConnection()}
      />
    </div>
  );
}
