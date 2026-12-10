import { DBadge, DButton, type BadgeVariant } from '@digvation/ui';
import type { ReactNode } from 'react';
import type { StockState, Tracking } from './data';
import { useT } from './i18n';

/* Copied from apps/backoffice/src/shared/ui/record-dialog.tsx and features/catalog/ui/catalog-shared.tsx */

export function RecordDialogTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="size-2 rounded-full bg-[var(--color-brand)]" aria-hidden="true" />
      <span>{title}</span>
      {children}
    </span>
  );
}

export function RecordDialogFooter({
  saveLabel,
  disabled = false,
  danger = false,
  extra,
}: {
  saveLabel?: string;
  disabled?: boolean;
  danger?: boolean;
  extra?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {extra ? <div className="mr-auto">{extra}</div> : null}
      <DButton variant="secondary">{t('Cancel')}</DButton>
      <DButton variant={danger ? 'danger' : 'primary'} disabled={disabled}>
        {saveLabel ?? t('Save')}
      </DButton>
    </div>
  );
}

export function RecordPanel({
  children,
  className = '',
  padded = true,
  flat = false,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  flat?: boolean;
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] ${flat ? '' : 'shadow-sm'} ${padded ? 'p-5' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

export function RecordPanelHeader({
  title,
  count,
  trailing,
}: {
  title: string;
  count?: number;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-5 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <RecordSectionLabel>{title}</RecordSectionLabel>
        {count !== undefined ? (
          <span className="rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--color-text-muted)] ring-1 ring-[var(--color-border)]">
            {count}
          </span>
        ) : null}
      </div>
      {trailing ? <div className="flex flex-wrap items-center gap-2">{trailing}</div> : null}
    </div>
  );
}

export function RecordPanelBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function RecordSectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}

export function RecordInfoTile({
  label,
  value,
  hint,
  tone,
  className = '',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'danger' | 'warning';
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5 ${className}`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
        <span>{label}</span>
      </div>
      <div
        className={`mt-1.5 break-words text-sm font-semibold ${
          tone === 'danger'
            ? 'text-[var(--color-danger)]'
            : tone === 'warning'
              ? 'text-[var(--color-warning)]'
              : 'text-[var(--color-text)]'
        }`}
      >
        {value}
      </div>
      {hint ? <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">{hint}</p> : null}
    </div>
  );
}

export function CatalogPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

export function CatalogTabs({
  value,
  tabs,
}: {
  value: string;
  tabs: Array<{ value: string; label: string; count?: number }>;
}) {
  return (
    <div className="border-b border-[var(--color-border)] px-4 pt-3">
      <div role="tablist" className="flex min-w-0 gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const selected = value === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                selected
                  ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab.label}
              {tab.count !== undefined ? (
                <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-[10px]">
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const stockStateMeta: Record<StockState, { label: string; variant: BadgeVariant }> = {
  OK: { label: 'In stock', variant: 'success' },
  LOW: { label: 'Low stock', variant: 'warning' },
  OUT: { label: 'Out of stock', variant: 'danger' },
  NEGATIVE: { label: 'Below zero', variant: 'danger' },
  NONE: { label: 'Not tracked', variant: 'secondary' },
};

export function StockStateBadge({ state }: { state: StockState }) {
  const t = useT();
  const meta = stockStateMeta[state];
  return <DBadge variant={meta.variant}>{t(meta.label)}</DBadge>;
}

export const trackingLabel: Record<Tracking, string> = {
  PER_TRANSACTION: 'Per transaction',
  PERIODIC: 'Periodic',
  NOT_TRACKED: 'Not tracked',
};

const statusMeta: Record<string, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'warning' },
  COUNTING: { label: 'Counting', variant: 'info' },
  POSTED: { label: 'Posted', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  ORDERED: { label: 'Ordered', variant: 'info' },
  PARTIALLY_RECEIVED: { label: 'Partly received', variant: 'warning' },
  RECEIVED: { label: 'Received', variant: 'success' },
  WAITING_FOR_PRICE: { label: 'Waiting for price', variant: 'warning' },
  SAVED: { label: 'Saved', variant: 'success' },
};

export function DocStatus({ value }: { value: string }) {
  const t = useT();
  const meta = statusMeta[value] ?? { label: value, variant: 'secondary' as const };
  return <DBadge variant={meta.variant}>{t(meta.label)}</DBadge>;
}

/** Small section heading used inside dialog panels. */
export function PanelHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--color-text)]">{title}</h3>
      {description ? (
        <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      ) : null}
    </div>
  );
}

/** A table cell pair: main text over a muted line. */
export function Stacked({ main, sub, mono = false }: { main: ReactNode; sub?: ReactNode; mono?: boolean }) {
  return (
    <span className="block min-w-0">
      <span className={`block truncate font-medium text-[var(--color-text)] ${mono ? 'font-mono text-xs' : ''}`}>
        {main}
      </span>
      {sub ? <span className="mt-0.5 block truncate text-xs text-[var(--color-text-muted)]">{sub}</span> : null}
    </span>
  );
}
