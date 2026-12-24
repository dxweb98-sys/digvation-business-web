import type { ReactNode } from 'react';

/** Empty state of a list card: one soft panel that fills whatever height the card has. */
export function CardEmpty({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex min-h-40 flex-1 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-surface-muted)_55%,var(--color-surface))] p-5 text-center text-sm text-(--color-text)"
    >
      {children}
    </div>
  );
}
