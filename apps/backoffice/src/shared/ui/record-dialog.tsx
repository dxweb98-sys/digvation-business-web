import { DButton } from '@digvation/ui';
import { SquarePen } from 'lucide-react';
import type { ReactNode } from 'react';

import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';

/**
 * Presentation primitives of the Backoffice record dialog family (Catalog hierarchy):
 * brand-marked title, rounded bordered panels, quiet section labels, info tiles, and footer.
 * They carry no business meaning; each feature composes them with its own copy and badges.
 */

const EMPTY_VALUE = '—';

/** Dialog title: action, then optional identity/status badges. */
export function RecordDialogTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{title}</span>
      {children}
    </span>
  );
}

export function RecordDialogFooter({
  onClose,
  onSave,
  disabled = false,
  saving = false,
  saveLabel,
  outlineCancel = false,
}: {
  /** `true` renders the cancel button outlined, matching the Inventory boards. */
  outlineCancel?: boolean;
  onClose: () => void;
  onSave: () => void;
  disabled?: boolean;
  saving?: boolean;
  saveLabel?: string;
}) {
  const { copy } = useBackofficeLocalization();
  return (
    <div className="flex justify-end gap-2">
      <DButton
        variant={outlineCancel ? 'outline' : 'secondary'}
        onClick={onClose}
        disabled={saving}
      >
        {copy('Cancel')}
      </DButton>
      <DButton onClick={onSave} disabled={disabled} loading={saving}>
        {saveLabel ?? copy('Save')}
      </DButton>
    </div>
  );
}

export function RecordPanel({
  children,
  className = '',
  ariaLabel,
  padded = true,
  flat = false,
}: {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
  /** `false` lets a `RecordPanelHeader` + `RecordPanelBody` span the card edge to edge. */
  padded?: boolean;
  /** Bordered without elevation, for panels that sit beside other flat cards. */
  flat?: boolean;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] ${flat ? '' : 'shadow-sm'} ${padded ? 'p-5' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

/** Card header strip: quiet label, optional count, and a trailing state on a muted surface. */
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

export function RecordPanelBody({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function RecordSectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
      {children}
    </p>
  );
}

/** Card heading: bold title with a thin rule beneath. */
export function RecordSectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="border-b border-[var(--color-border)] pb-3 text-sm font-semibold text-[var(--color-text)]">
      {children}
    </h3>
  );
}

export function RecordInfoTile({
  label,
  value,
  icon,
  mono = false,
  hint,
  tone,
  summary = false,
  className = '',
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  mono?: boolean;
  /** Muted line under the value. */
  hint?: ReactNode | undefined;
  /** Colours the value for a warning or a problem (stock below minimum or below zero). */
  tone?: 'danger' | 'warning' | undefined;
  /** Quiet summary card: the icon sits in a circle beside the label and value. */
  summary?: boolean;
  className?: string;
}) {
  const empty = value === null || value === undefined || value === '';
  const valueClass = `break-words text-sm ${summary ? 'mt-0.5 font-medium' : 'mt-1.5 font-semibold'} ${
    empty
      ? 'text-[var(--color-text-muted)]'
      : tone === 'danger'
        ? 'text-[var(--color-danger)]'
        : tone === 'warning'
          ? 'text-[var(--color-warning)]'
          : 'text-[var(--color-text)]'
  } ${mono && !empty ? 'font-mono' : ''}`;
  if (summary) {
    const danger = tone === 'danger' && !empty;
    return (
      <div
        className={`flex min-w-0 items-center gap-3 rounded-xl border p-3.5 ${
          danger
            ? 'border-[var(--color-danger)]/20 bg-[var(--color-danger)]/5'
            : 'border-[var(--color-border)] bg-[var(--color-surface-muted)]/40'
        } ${className}`}
      >
        {icon ? (
          <span
            className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
              danger
                ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)]'
                : 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'
            }`}
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <div className="text-xs text-[var(--color-text-muted)]">{label}</div>
          <div className={valueClass}>{empty ? EMPTY_VALUE : value}</div>
        </div>
      </div>
    );
  }
  return (
    <div
      className={`min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5 ${className}`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
        {icon ? <span className="text-[var(--color-brand)]">{icon}</span> : null}
        <span>{label}</span>
      </div>
      <div className={valueClass}>{empty ? EMPTY_VALUE : value}</div>
      {hint ? (
        <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

/** Card with a quiet header strip: bold title on the left, an optional action on the right. */
export function RecordCard({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
    >
      <div className="flex min-h-14 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-5 py-2.5">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">{title}</h3>
        {trailing}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** A small label over its value, for summary grids. */
export function RecordFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-[var(--color-text)]">{children}</dd>
    </div>
  );
}

/** Blue result box of a form: the rule in one line, an example, then a quiet note. */
export function RecordCallout({
  rule,
  example,
  note,
}: {
  rule: string;
  example?: string | null | undefined;
  note: string;
}) {
  return (
    <div
      role="note"
      className="rounded-xl border border-[#CFE0FD] bg-[#F5F8FF] px-4 py-3.5 text-[var(--color-text)]"
    >
      <p className="text-lg font-bold text-[#1D4ED8]">{rule}</p>
      {example ? <p className="mt-1.5 text-sm font-medium">{example}</p> : null}
      <p
        className={`text-xs leading-5 text-[var(--color-text-muted)] ${example ? 'mt-2.5 border-t border-[#CFE0FD] pt-2.5' : 'mt-2'}`}
      >
        {note}
      </p>
    </div>
  );
}

/** Centered empty state of a list page: what is missing, then what to do about it. */
export function RecordEmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="py-10 text-center">
      <p className="text-sm font-semibold text-(--color-text)">{title}</p>
      <p className="mt-1 text-sm text-(--color-text-muted)">{description}</p>
    </div>
  );
}

/** The blue-tinted edit action of a summary card: "Ubah pajak", "Ubah informasi". */
export function RecordEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#B9CEF7] bg-[#EAF1FF] px-3.5 text-[13px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DCE8FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand)"
    >
      <SquarePen className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}
