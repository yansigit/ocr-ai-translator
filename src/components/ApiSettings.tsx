import { ChevronDown, ShieldCheck } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import type { AppSettings } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { LanguageSelector } from '@/components/LanguageSelector';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

interface ApiSettingsProps {
  draft: AppSettings;
  onChange: (draft: AppSettings) => void;
  onTestConnection: () => void;
  connectionStatus: 'idle' | 'testing' | 'success' | 'error';
  connectionMessage: string | null;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-divider pb-3">
      <h3 className="pb-1 pt-6 text-base font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function NumberRow({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center justify-between gap-4 py-2">
      <span className="text-sm text-foreground">{label}</span>
      <Input className="min-h-10 w-28 text-right" type="number" {...props} />
    </label>
  );
}

export function ApiSettings({
  draft,
  onChange,
  onTestConnection,
  connectionStatus,
  connectionMessage,
}: ApiSettingsProps) {
  return (
    <div>
      <h2 className="text-[22px] font-semibold leading-[26px] tracking-[-0.02em]">Settings</h2>
      <p className="mt-1 text-sm text-muted-foreground">Changes save automatically.</p>

      <Section title="Languages">
        <LanguageSelector
          onSourceChange={(sourceLanguage) => onChange({ ...draft, sourceLanguage })}
          onTargetChange={(targetLanguage) => onChange({ ...draft, targetLanguage })}
          sourceLanguage={draft.sourceLanguage}
          targetLanguage={draft.targetLanguage}
        />
      </Section>

      <Section title="Behavior">
        <div className="divide-y divide-divider">
          <Switch checked={draft.autoOpenSidePanel} label="Auto-open side panel" onChange={(event) => onChange({ ...draft, autoOpenSidePanel: event.target.checked })} />
          <Switch checked={draft.saveHistory} hint="Keeps results on this browser for quick access." label="Save local history" onChange={(event) => onChange({ ...draft, saveHistory: event.target.checked })} />
          <Switch checked={draft.useOfflineFallback} hint="Reads text on your device when the server can't be reached." label="Offline fallback" onChange={(event) => onChange({ ...draft, useOfflineFallback: event.target.checked })} />
        </div>
      </Section>

      <details className="group">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between text-base font-semibold text-foreground">
          Advanced
          <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" strokeWidth={2} />
        </summary>
        <div className="divide-y divide-divider">
          <NumberRow label="Max local history items" min={10} step={10} value={draft.maxHistoryItems} onChange={(event) => onChange({ ...draft, maxHistoryItems: Number(event.target.value) })} />
          <NumberRow label="JPEG quality" max={1} min={0.5} step={0.01} value={draft.imageQuality} onChange={(event) => onChange({ ...draft, imageQuality: Number(event.target.value) })} />
          <NumberRow label="Max dimension" max={4096} min={512} step={128} value={draft.maxImageDimension} onChange={(event) => onChange({ ...draft, maxImageDimension: Number(event.target.value) })} />
          <div className="flex items-center justify-between gap-4 py-3">
            <p aria-live="polite" className="text-sm text-muted-foreground">{connectionMessage ?? 'Having trouble? Check the connection.'}</p>
            <Button className="min-h-9 shrink-0 px-3.5 py-1.5" disabled={connectionStatus === 'testing'} onClick={onTestConnection} variant="secondary">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              {connectionStatus === 'testing' ? 'Testing…' : 'Test connection'}
            </Button>
          </div>
        </div>
      </details>
    </div>
  );
}
