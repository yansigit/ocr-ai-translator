import { AlertCircle, ChevronDown, Loader2, ScanText } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { ImagePreview } from '@/components/ImagePreview';
import { SegmentView } from '@/components/SegmentView';
import { TranslationCard } from '@/components/TranslationCard';
import { Button } from '@/components/ui/button';
import type { TranslationStatus } from '@/lib/types';
import { useTranslation } from '@/hooks/useTranslation';

const SHORTCUT_HINT = /Mac/i.test(navigator.platform) ? '⌘⇧Y' : 'Ctrl+Shift+Y';
const BUSY: TranslationStatus[] = ['capturing', 'processing', 'streaming'];

const STATUS_COPY: Partial<Record<TranslationStatus, string>> = {
  selecting: 'Drag over the page to select text',
  capturing: 'Capturing…',
  processing: 'Reading and translating…',
  streaming: 'Translating…',
};

const shortcuts = [
  {
    title: 'Region to side panel',
    shortcut: 'Command+Shift+Y / Ctrl+Shift+Y',
    description: 'Opens the selection overlay and shows the full result here.',
  },
  {
    title: 'Inline translate',
    shortcut: 'Command+Shift+L / Ctrl+Shift+L',
    description: 'Shows the result right on the page and also saves it to History.',
  },
];

export function TranslationView() {
  const { state, triggerCapture } = useTranslation();
  const busy = BUSY.includes(state.status);

  return (
    <div className="animate-rise space-y-6">
      <div className="space-y-2">
        <Button className="min-h-12 w-full text-base" disabled={busy} onClick={() => void triggerCapture()}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} /> : <ScanText className="h-5 w-5" strokeWidth={2} />}
          {busy ? STATUS_COPY[state.status] : 'Select area to translate'}
        </Button>
        <p aria-live="polite" className="min-h-4 text-center text-xs text-muted-foreground">
          {state.status === 'selecting' ? STATUS_COPY.selecting : `Or press ${SHORTCUT_HINT} on any page`}
        </p>
      </div>

      {state.error ? (
        <div className="flex gap-3 rounded-[var(--radius)] bg-destructive/8 p-4" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" strokeWidth={2} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">Couldn't translate that</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{state.error}</p>
            <button className="mt-2 text-sm font-semibold text-foreground underline underline-offset-2" onClick={() => void triggerCapture()} type="button">
              Try again
            </button>
          </div>
        </div>
      ) : null}

      <ImagePreview src={state.imagePreview} />

      {state.result ? (
        <>
          <TranslationCard result={state.result} />
          <SegmentView segments={state.result.segments} />
        </>
      ) : null}

      {state.status === 'idle' && !state.result ? (
        <EmptyState
          description="Select any area on a page, even text inside images, and the translation shows up here."
          icon={<ScanText className="h-10 w-10" strokeWidth={1.5} />}
          title="Translate what you see"
        />
      ) : null}

      <details className="group border-t border-divider">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between text-sm font-semibold text-foreground">
          Shortcuts and modes
          <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" strokeWidth={2} />
        </summary>
        <ul className="divide-y divide-divider">
          {shortcuts.map((item) => (
            <li className="py-3" key={item.shortcut}>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-sm text-foreground">{item.title}</p>
                <kbd className="rounded-md border border-border px-1.5 py-0.5 font-sans text-[11px] text-muted-foreground">{item.shortcut}</kbd>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
            </li>
          ))}
        </ul>
        <h3 className="pt-4 text-sm font-semibold text-foreground">Quick guide</h3>
        <ul className="list-disc space-y-1.5 pb-4 pl-5 pt-2 text-xs text-muted-foreground">
          <li>Drag a selection over visible text or images on a standard web page.</li>
          <li>Use inline mode to keep the result next to the content without opening this panel.</li>
          <li>Open the History tab to revisit saved translations, copy results, or retry the same capture.</li>
          <li>Browser pages such as settings or other extensions block the selection overlay.</li>
        </ul>
      </details>
    </div>
  );
}
