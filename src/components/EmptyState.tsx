import type { ReactNode } from 'react';

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="glass-card animate-rise flex flex-col items-center rounded-[var(--radius)] border border-dashed px-6 py-10 text-center">
      <div className="mb-4 rounded-full bg-primary/12 p-4 text-primary">{icon}</div>
      <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}