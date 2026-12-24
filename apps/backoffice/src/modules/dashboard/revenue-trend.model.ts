import { percentChange } from './dashboard-period.model';
import type { RevenueTrend, RevenueTrendCompare } from './dashboard.types';

const DAY_MS = 86_400_000;

/** One line per period, aligned by bucket; the comparison line only exists when it was requested. */
export function trendSeries(
  trend: RevenueTrend | undefined,
  compare: RevenueTrendCompare,
  labels: { current: string; previous: string },
) {
  const points = trend?.points ?? [];
  const series = [
    {
      id: 'current',
      label: labels.current,
      points: points.map((point) => ({ label: point.start, value: Number(point.current) })),
    },
  ];
  if (compare !== 'none')
    series.push({
      id: 'previous',
      label: labels.previous,
      points: points.map((point) => ({ label: point.start, value: Number(point.previous ?? 0) })),
    });
  return series;
}

export function trendHasRevenue(trend: RevenueTrend | undefined): boolean {
  return Number(trend?.totals.current ?? 0) !== 0 || Number(trend?.totals.previous ?? 0) !== 0;
}

/** Average revenue per calendar day of the period, and the bucket with the highest revenue. */
export function trendSummary(trend: RevenueTrend | undefined) {
  if (!trend) return { averagePerDay: 0, best: null };
  const days =
    Math.round(
      (Date.parse(`${trend.period.dateTo}T00:00:00Z`) -
        Date.parse(`${trend.period.dateFrom}T00:00:00Z`)) /
        DAY_MS,
    ) + 1;
  const best = trend.points.reduce<{ start: string; value: number } | null>((top, point) => {
    const value = Number(point.current);
    return value > 0 && (!top || value > top.value) ? { start: point.start, value } : top;
  }, null);
  return { averagePerDay: Number(trend.totals.current) / Math.max(1, days), best };
}

/** Table rows, newest bucket first; `change` is null without a comparison or a base. */
export function trendRows(trend: RevenueTrend | undefined) {
  return [...(trend?.points ?? [])].reverse().map((point) => {
    const current = Number(point.current);
    const previous = point.previous === null ? null : Number(point.previous);
    return {
      start: point.start,
      end: point.end,
      current,
      previous,
      change: previous === null ? null : percentChange(current, previous),
    };
  });
}
