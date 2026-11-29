import { ShieldCheck } from 'lucide-react';
import type { AppSettings } from '@/lib/types';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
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

export function ApiSettings({
  draft,
  onChange,
  onTestConnection,
  connectionStatus,
  connectionMessage,
}: ApiSettingsProps) {
  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>Connection</CardTitle>
            <CardDescription>Changes save automatically. Check the connection if you are experiencing issues.</CardDescription>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/60 p-3">
          <Button onClick={onTestConnection} variant="secondary">
            <ShieldCheck className="h-4 w-4" />
            {connectionStatus === 'testing' ? 'Testing...' : 'Test connection'}
          </Button>
          {connectionMessage ? <p className="text-sm text-muted-foreground">{connectionMessage}</p> : null}
        </div>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Languages</CardTitle>
        <CardDescription>Control source detection and output translation language.</CardDescription>
        <LanguageSelector
          onSourceChange={(sourceLanguage) => onChange({ ...draft, sourceLanguage })}
          onTargetChange={(targetLanguage) => onChange({ ...draft, targetLanguage })}
          sourceLanguage={draft.sourceLanguage}
          targetLanguage={draft.targetLanguage}
        />
      </Card>

      <Card className="space-y-4">
        <CardTitle>Behavior</CardTitle>
        <div className="space-y-3">
          <Switch checked={draft.autoOpenSidePanel} label="Auto-open side panel" onChange={(event) => onChange({ ...draft, autoOpenSidePanel: event.target.checked })} />
          <Switch checked={draft.saveHistory} hint="Stores translation results locally for quick access." label="Save local history" onChange={(event) => onChange({ ...draft, saveHistory: event.target.checked })} />
          <Switch checked={draft.useOfflineFallback} hint="Uses Tesseract OCR when the server is unreachable." label="Offline fallback" onChange={(event) => onChange({ ...draft, useOfflineFallback: event.target.checked })} />
          <label className="space-y-2 text-sm text-muted-foreground">
            <span className="block font-medium text-foreground">Max local history items</span>
            <Input min={10} step={10} type="number" value={draft.maxHistoryItems} onChange={(event) => onChange({ ...draft, maxHistoryItems: Number(event.target.value) })} />
          </label>
        </div>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Image Processing</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-2 text-sm text-muted-foreground">
            <span className="block font-medium text-foreground">JPEG quality</span>
            <Input max={1} min={0.5} step={0.01} type="number" value={draft.imageQuality} onChange={(event) => onChange({ ...draft, imageQuality: Number(event.target.value) })} />
          </label>
          <label className="space-y-2 text-sm text-muted-foreground">
            <span className="block font-medium text-foreground">Max dimension</span>
            <Input max={4096} min={512} step={128} type="number" value={draft.maxImageDimension} onChange={(event) => onChange({ ...draft, maxImageDimension: Number(event.target.value) })} />
          </label>
        </div>
      </Card>
    </div>
  );
}
