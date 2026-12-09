import type { ReactNode } from 'react';

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="animate-rise flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-4 text-foreground">{icon}</div>
      <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
