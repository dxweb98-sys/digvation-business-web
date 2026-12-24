import { percentChange } from './dashboard-period';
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

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A flat zero trend over the period, so the chart keeps its axes while data loads or the period had no sales. */
export function emptyTrend(
  range: { from: string; to: string },
  granularity: RevenueTrend['granularity'],
  compare: RevenueTrendCompare,
): RevenueTrend {
  const from = Date.parse(`${range.from}T00:00:00Z`);
  const to = Date.parse(`${range.to}T00:00:00Z`);
  const points: RevenueTrend['points'] = [];
  if (granularity === 'month') {
    const end = new Date(to);
    for (
      let cursor = new Date(
        Date.UTC(new Date(from).getUTCFullYear(), new Date(from).getUTCMonth(), 1),
      );
      cursor <= end;
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    ) {
      const last = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0));
      points.push({
        start: isoDay(+cursor),
        end: isoDay(Math.min(+last, to)),
        current: '0',
        previous: null,
      });
    }
  } else {
    const step = (granularity === 'week' ? 7 : 1) * DAY_MS;
    for (let start = from; start <= to; start += step)
      points.push({
        start: isoDay(start),
        end: isoDay(Math.min(start + step - DAY_MS, to)),
        current: '0',
        previous: null,
      });
  }
  return {
    granularity,
    compare,
    period: { dateFrom: range.from, dateTo: range.to },
    comparisonPeriod: null,
    points,
    totals: { current: '0', previous: null, difference: null, percentage: null },
    currency: '',
  };
}
