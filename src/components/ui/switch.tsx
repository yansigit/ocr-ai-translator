import type { InputHTMLAttributes } from 'react';

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
}

export function Switch({ label, hint, checked, ...props }: SwitchProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-sm text-foreground">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
      <span className="relative inline-flex h-8 w-12 shrink-0 items-center">
        <input checked={checked} className="peer sr-only" type="checkbox" {...props} />
        <span className="absolute inset-0 rounded-full bg-border transition-colors duration-200 peer-checked:bg-foreground peer-focus-visible:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--ring)]" />
        <span className="relative ml-1 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
