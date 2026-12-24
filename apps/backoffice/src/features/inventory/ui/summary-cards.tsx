import { type ReactNode } from 'react';

const COMPACT_UNITS: Record<string, [number, string][]> = {
  id: [
    [1e12, 'triliun'],
    [1e9, 'miliar'],
    [1e6, 'juta'],
  ],
  en: [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
  ],
};

/** A large amount for a summary card ("Rp 3,22 juta"); the exact amount stays on the card. */
export function compactMoney(amount: string, money: (amount: string) => string, locale: string) {
  const value = Number(amount);
  const unit = (COMPACT_UNITS[locale] ?? COMPACT_UNITS.en!).find(
    ([size]) => Math.abs(value) >= size,
  );
  if (!unit) return money(amount);
  const symbol = money('0').replace(/[\d.,\s]+/g, '');
  const figure = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
    value / unit[0],
  );
  return `${value < 0 ? '-' : ''}${symbol} ${figure.replace('-', '')}${locale === 'id' ? ' ' : ''}${unit[1]}`;
}

const KPI_TONE = {
  brand: 'bg-[var(--color-brand)]/10 text-[var(--color-brand)]',
  warning: 'bg-[var(--color-warning)]/10 text-[var(--color-warning)]',
  danger: 'bg-[var(--color-danger)]/10 text-[var(--color-danger)]',
  success: 'bg-[var(--color-success)]/10 text-[var(--color-success)]',
} as const;

/** A summary card above an Inventory list: icon tile, label, the figure, and a short note. */
export function SummaryKpi({
  icon,
  tone,
  label,
  value,
  note,
  noteTone,
}: {
  icon: ReactNode;
  tone: keyof typeof KPI_TONE;
  label: string;
  value: string;
  note?: string | undefined;
  noteTone?: 'warning' | 'danger' | undefined;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${KPI_TONE[tone]}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--color-text)]">{label}</p>
        <p className="mt-1 truncate text-3xl font-semibold tabular-nums">{value}</p>
        {note ? (
          <p
            className={
              noteTone
                ? `mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${KPI_TONE[noteTone]}`
                : 'mt-2 text-xs text-[var(--color-text-muted)]'
            }
          >
            {note}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Cards above a list: a swipeable row on a phone, a grid from tablet up. */
export function SummaryCards({ columns, children }: { columns: 2 | 3 | 4; children: ReactNode }) {
  const grid = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }[columns];
  return (
    <div
      className={`[display:flex] snap-x gap-4 overflow-x-auto pb-1 sm:[display:grid] grid-cols-2 sm:overflow-visible sm:pb-0 ${grid} [&>*]:min-w-[250px] [&>*]:snap-start sm:[&>*]:min-w-0`}
    >
      {children}
    </div>
  );
}
