import type { InputHTMLAttributes } from 'react';

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
}

export function Switch({ label, hint, checked, ...props }: SwitchProps) {
  return (
    <label className="flex items-start justify-between gap-3 rounded-2xl border border-border/70 bg-card/60 px-3 py-3">
      <span>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        {hint ? <span className="mt-1 block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
      <span className="relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-muted p-1 transition">
        <input checked={checked} className="peer sr-only" type="checkbox" {...props} />
        <span className="absolute inset-0 rounded-full border border-border/70 peer-checked:bg-primary" />
        <span className="relative h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}