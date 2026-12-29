import { DStatCard } from '@digvation/ui';
import { type ReactNode } from 'react';

import './stock-overview.css';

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

/** A summary card above an Inventory list, the same card as on Stok. */
export function SummaryKpi({
  icon,
  tone,
  label,
  value,
  note,
  emphasis,
}: {
  icon: ReactNode;
  tone: 'brand' | 'warning' | 'danger' | 'success';
  label: string;
  value: string;
  note?: string | undefined;
  emphasis?: boolean;
}) {
  return (
    <DStatCard
      tone={emphasis ? 'emphasis' : 'default'}
      {...(!emphasis && { accent: tone })}
      icon={icon}
      label={label}
      value={value}
      {...(note && { note })}
    />
  );
}

/** Cards above a list, laid out like the Stok cards: two per row, one row from desktop up. */
export function SummaryCards({ columns, children }: { columns: 2 | 3 | 4; children: ReactNode }) {
  const grid = {
    2: 'xl:grid-cols-2',
    3: 'xl:grid-cols-3 max-xl:[&>*:last-child]:col-span-2',
    4: 'xl:grid-cols-4',
  }[columns];
  return <div className={`stock-overview-summary grid grid-cols-2 ${grid}`}>{children}</div>;
}
