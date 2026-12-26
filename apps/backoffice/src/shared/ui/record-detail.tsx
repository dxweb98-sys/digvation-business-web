import { DBadge, DDropdown, type BadgeVariant } from '@digvation/ui';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

export type RecordDetailTone = 'success' | 'warning' | 'danger' | 'brand' | 'neutral';

const TONE_COLOR: Record<RecordDetailTone, string> = {
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  brand: 'var(--color-brand)',
  neutral: 'var(--color-text-muted)',
};

/**
 * A detail card: bold title with an optional right-hand count or action, a thin rule, then the body.
 * `lead` sits beside the title (a status chip); `flush` drops the body padding for edge-to-edge tables.
 */
export function RecordCard({
  title,
  ariaLabel,
  lead,
  aside,
  flush = false,
  bare = false,
  children,
}: {
  title: string;
  ariaLabel?: string;
  lead?: ReactNode;
  aside?: ReactNode;
  flush?: boolean;
  /** No border or corners of its own: the caller wraps it in a card with more content. */
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={ariaLabel ?? title}
      className={
        bare
          ? 'bg-[var(--color-surface)]'
          : 'overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]'
      }
    >
      <div className="flex min-h-[46px] items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="text-sm font-bold text-[var(--color-text)]">{title}</h3>
          {lead}
        </div>
        {aside ? (
          <div className="shrink-0 text-xs text-[var(--color-text-muted)]">{aside}</div>
        ) : null}
      </div>
      <div className={flush ? '' : 'p-4'}>{children}</div>
    </section>
  );
}

/** The stack of detail cards inside a record dialog; the cards separate themselves with borders. */
export function RecordDetailBody({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

/**
 * The record's headline card: state badge, title and one detail line on the left, one key figure on
 * the right, and optionally the person it belongs to underneath.
 */
export function RecordSummaryCard({
  ariaLabel,
  badge,
  title,
  subtitle,
  asideLabel,
  asideValue,
  person,
}: {
  ariaLabel: string;
  badge: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  asideLabel: string;
  asideValue: ReactNode;
  person?: { label: string; name: string; trailing?: ReactNode } | undefined;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 bg-[color-mix(in_srgb,var(--color-brand)_5%,transparent)] p-5">
        <div className="min-w-0 space-y-1.5">
          {badge}
          <h2 className="break-words text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {title}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">{subtitle}</p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-[var(--color-text-muted)]">{asideLabel}</p>
          <p className="mt-0.5 text-3xl font-bold tracking-tight tabular-nums text-[var(--color-text)]">
            {asideValue}
          </p>
        </div>
      </div>
      {person ? (
        <div className="flex items-center gap-3 border-t border-[var(--color-border)] px-5 py-3.5">
          <RecordAvatar name={person.name} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[var(--color-text-muted)]">{person.label}</p>
            <p className="break-words text-sm font-bold text-[var(--color-text)]">{person.name}</p>
          </div>
          {person.trailing}
        </div>
      ) : null}
    </section>
  );
}

/** A state as one badge with a leading dot, the way the record boards show it. */
export function RecordStatusBadge({
  variant,
  children,
}: {
  variant: BadgeVariant;
  children: ReactNode;
}) {
  return (
    <DBadge variant={variant}>
      <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 rounded-full bg-current" />
      {children}
    </DBadge>
  );
}

export function RecordFact({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-[var(--color-text)]">{children}</dd>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

/** The round initials marker of a person. */
export function RecordAvatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-brand)_12%,transparent)] text-[10px] font-bold text-[var(--color-brand)]"
    >
      {initials(name) || '-'}
    </span>
  );
}

export interface RecordTimelineStep {
  tone: RecordDetailTone;
  title: string;
  detail?: string | undefined;
}

/** Steps joined by a thin line; the last step ends it. */
export function RecordTimeline({ steps }: { steps: readonly RecordTimelineStep[] }) {
  return (
    <ol>
      {steps.map((step, index) => (
        <li key={`${index}-${step.title}`} className="flex gap-3">
          <div className="flex w-3 flex-col items-center pt-1.5">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  step.tone === 'neutral' ? 'var(--color-border)' : TONE_COLOR[step.tone],
              }}
            />
            {index < steps.length - 1 ? (
              <span className="mt-1 w-0.5 flex-1 bg-[var(--color-border)]" />
            ) : null}
          </div>
          <div className={index < steps.length - 1 ? 'pb-4' : undefined}>
            <p className="text-sm font-medium text-[var(--color-text)]">{step.title}</p>
            {step.detail ? (
              <p className="text-xs text-[var(--color-text-muted)]">{step.detail}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** An (i) beside a card title: a title, then a few one-sentence points. */
export function InfoPopover({
  label,
  title,
  points,
}: {
  label: string;
  title: string;
  points: readonly string[];
}) {
  return (
    <DDropdown
      className="inline-flex items-center"
      placement="bottom-start"
      contentRole="dialog"
      contentPadding={false}
      minWidth={0}
      trigger={() => (
        <button
          type="button"
          aria-label={label}
          className="inline-flex size-5 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
        >
          <Info aria-hidden="true" className="size-3.5" />
        </button>
      )}
    >
      <div className="w-max max-w-64 text-sm">
        <p className="border-b border-[var(--color-border)] px-4 py-3 font-semibold text-[var(--color-text)]">
          {title}
        </p>
        <ul className="space-y-2.5 px-4 py-3.5">
          {points.map((point) => (
            <li key={point} className="flex gap-2.5 leading-5 text-[var(--color-text)]">
              <span
                aria-hidden="true"
                className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--color-text-muted)]/50"
              />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </DDropdown>
  );
}
