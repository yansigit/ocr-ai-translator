import type { TranslationStatus } from '@/lib/types';

const STATUS_LABELS: Record<TranslationStatus, { label: string; tone: string }> = {
  idle: { label: 'Ready', tone: 'bg-muted text-muted-foreground' },
  selecting: { label: 'Selecting region', tone: 'bg-secondary/60 text-secondary-foreground' },
  capturing: { label: 'Capturing screenshot', tone: 'bg-secondary/60 text-secondary-foreground' },
  processing: { label: 'Processing OCR + translation', tone: 'bg-primary/15 text-foreground' },
  streaming: { label: 'Streaming result', tone: 'bg-primary/15 text-foreground' },
  complete: { label: 'Complete', tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  error: { label: 'Needs attention', tone: 'bg-destructive/15 text-destructive' }
};

export function StatusIndicator({ status }: { status: TranslationStatus }) {
  const descriptor = STATUS_LABELS[status];
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${descriptor.tone}`}>{descriptor.label}</span>;
}