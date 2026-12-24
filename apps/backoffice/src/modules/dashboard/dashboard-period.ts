import type { RevenueTrendCompare } from './dashboard.types';

const DAY_MS = 86_400_000;

export const PERIOD_PRESETS = ['today', '7d', '30d', 'month', 'lastMonth', 'year'] as const;
export type DashboardPeriodPreset = (typeof PERIOD_PRESETS)[number] | 'custom';
export type DateRange = { from: string; to: string };

export interface DashboardPeriod extends DateRange {
  preset: DashboardPeriodPreset;
  compare: RevenueTrendCompare;
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function presetRange(
  preset: Exclude<DashboardPeriodPreset, 'custom'>,
  today = new Date(),
): DateRange {
  const to = dateKey(today);
  const year = today.getFullYear();
  const month = today.getMonth();
  if (preset === 'today') return { from: to, to };
  if (preset === '7d' || preset === '30d') {
    const days = preset === '7d' ? 7 : 30;
    return { from: dateKey(new Date(year, month, today.getDate() - (days - 1))), to };
  }
  if (preset === 'month') return { from: dateKey(new Date(year, month, 1)), to };
  if (preset === 'lastMonth')
    return { from: dateKey(new Date(year, month - 1, 1)), to: dateKey(new Date(year, month, 0)) };
  return { from: dateKey(new Date(year, 0, 1)), to };
}

export function defaultPeriod(today = new Date()): DashboardPeriod {
  return { preset: '30d', ...presetRange('30d', today), compare: 'previous_period' };
}

export function isDefaultPeriod(period: DashboardPeriod, today = new Date()): boolean {
  const base = defaultPeriod(today);
  return (
    period.preset === base.preset &&
    period.from === base.from &&
    period.to === base.to &&
    period.compare === base.compare
  );
}

/** The range the current period is compared with, or null when no comparison is requested. */
export function comparisonRange(period: DashboardPeriod): DateRange | null {
  if (period.compare === 'none') return null;
  const start = Date.parse(`${period.from}T00:00:00Z`);
  const end = Date.parse(`${period.to}T00:00:00Z`);
  if (period.compare === 'previous_year') {
    const shift = (value: number) => {
      const date = new Date(value);
      date.setUTCFullYear(date.getUTCFullYear() - 1);
      return date.toISOString().slice(0, 10);
    };
    return { from: shift(start), to: shift(end) };
  }
  const spanDays = Math.round((end - start) / DAY_MS) + 1;
  return {
    from: new Date(start - spanDays * DAY_MS).toISOString().slice(0, 10),
    to: new Date(start - DAY_MS).toISOString().slice(0, 10),
  };
}

/** Percentage change, or null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
