import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-border bg-input px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/40 focus:border-foreground focus:shadow-[inset_0_0_0_1px_var(--foreground)] min-h-11 py-2',
        className,
      )}
      {...props}
    />
  );
}