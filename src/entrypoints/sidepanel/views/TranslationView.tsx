import { AlertTriangle, Info, Keyboard, ScanSearch } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { ImagePreview } from '@/components/ImagePreview';
import { SegmentView } from '@/components/SegmentView';
import { StatusIndicator } from '@/components/StatusIndicator';
import { TranslationCard } from '@/components/TranslationCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useTranslation } from '@/hooks/useTranslation';

export function TranslationView() {
  const { state, triggerCapture } = useTranslation();

  const shortcuts = [
    {
      title: 'Region to side panel',
      shortcut: 'Command+Shift+Y / Ctrl+Shift+Y',
      description: 'Opens the selection overlay and shows the full result in the Translate tab.',
    },
    {
      title: 'Inline translate',
      shortcut: 'Command+Shift+L / Ctrl+Shift+L',
      description: 'Shows the result directly on the page and also saves it to History.',
    },
  ];

  return (
    <div className="space-y-4 animate-rise">
      <Card className="space-y-4 overflow-hidden bg-[linear-gradient(135deg,color-mix(in_srgb,var(--secondary)_42%,transparent),transparent_60%),linear-gradient(180deg,color-mix(in_srgb,var(--card)_92%,transparent),transparent)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Current run</p>
            <h2 className="font-display text-lg font-semibold text-foreground">Select a region and translate it.</h2>
          </div>
          <StatusIndicator status={state.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          The extension captures the selected viewport region, crops it offscreen, runs OCR plus translation, and stores the result locally.
        </p>
        <Button className="w-full rounded-[22px] py-3 text-base" onClick={() => void triggerCapture()}>
          <ScanSearch className="h-5 w-5" />
          Select Region To Translate
        </Button>
      </Card>

      <ImagePreview src={state.imagePreview} />

      {state.error ? (
        <Card className="border-destructive/40 bg-destructive/8 text-destructive">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5" />
            <div>
              <p className="font-semibold">Translation failed</p>
              <p className="mt-1 text-sm text-destructive/80">{state.error}</p>
            </div>
          </div>
        </Card>
      ) : null}

      {state.result ? (
        <>
          <TranslationCard result={state.result} />
          <SegmentView segments={state.result.segments} />
        </>
      ) : null}

      {state.status === 'idle' && !state.result ? (
        <EmptyState
          description="Use the capture button above, or trigger the keyboard shortcut to start selecting text on the active page."
          icon={<ScanSearch className="h-6 w-6" />}
          title="No translation yet"
        />
      ) : null}

      <Card className="space-y-4">
        <div className="flex items-start gap-3">
          <Keyboard className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-display text-base font-semibold text-foreground">Shortcuts and modes</h3>
            <p className="mt-1 text-sm text-muted-foreground">Use whichever flow fits the page you are translating.</p>
          </div>
        </div>
        <div className="space-y-3">
          {shortcuts.map((item) => (
            <div className="rounded-2xl border border-border/70 bg-card/60 px-3 py-3" key={item.shortcut}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <span className="rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {item.shortcut}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-display text-base font-semibold text-foreground">Quick guide</h3>
            <p className="mt-1 text-sm text-muted-foreground">A few points that make the extension easier to use.</p>
          </div>
        </div>
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>1. Drag a selection over visible text or images on a standard web page.</p>
          <p>2. Use inline mode when you want the result anchored near the selected content without opening the side panel.</p>
          <p>3. Open the History tab to revisit saved translations, copy results, or retry the same capture.</p>
          <p>4. Browser-internal pages such as extension pages or settings pages may block selection overlays.</p>
        </div>
      </Card>
    </div>
  );
}