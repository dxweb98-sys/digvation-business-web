import { Check, Clock, X } from 'lucide-react';
import type { ReactNode } from 'react';

export type RecordDetailTone = 'success' | 'warning' | 'danger' | 'brand' | 'neutral';

const TONE_COLOR: Record<RecordDetailTone, string> = {
  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  brand: 'var(--color-brand)',
  neutral: 'var(--color-text-muted)',
};

const TONE_ICON = {
  success: Check,
  warning: Clock,
  danger: X,
  brand: Check,
  neutral: Clock,
} as const;

/** The record's current state as a sentence: coloured strip, marker, title and one detail line. */
export function RecordStatusBanner({
  tone,
  title,
  detail,
  note,
}: {
  tone: RecordDetailTone;
  title: string;
  detail?: string;
  note?: string;
}) {
  const Icon = TONE_ICON[tone];
  const color = TONE_COLOR[tone];
  return (
    <div
      className="flex items-center gap-3 rounded-xl px-4 py-3.5"
      style={{ backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)` }}
    >
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: color }}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold" style={{ color }}>
          {title}
        </p>
        {detail ? <p className="text-xs text-[var(--color-text-muted)]">{detail}</p> : null}
        {note ? <p className="mt-1 text-xs text-[var(--color-text)]">{note}</p> : null}
      </div>
    </div>
  );
}

/** A few headline facts side by side. */
export function RecordStatTiles({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-2.5">{children}</div>;
}

export function RecordStatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-[var(--color-surface-muted)] px-4 py-3">
      <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
      <p className="mt-1 truncate text-base font-bold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

export function RecordDetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold text-[var(--color-text)]">{title}</h3>
      {children}
    </section>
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

/** A person with an initials avatar. */
export function RecordPerson({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="flex size-[26px] items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-brand)_12%,transparent)] text-[10px] font-bold text-[var(--color-brand)]"
      >
        {initials(name) || '-'}
      </span>
      {name}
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
