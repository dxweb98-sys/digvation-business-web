import { describe, expect, it } from 'vitest';

import type { RevenueTrend } from './dashboard.types';
import { trendHasRevenue, trendRows, trendSeries, trendSummary } from './revenue-trend.model';

const trend = (overrides: Partial<RevenueTrend['totals']> = {}): RevenueTrend => ({
  granularity: 'day',
  compare: 'previous_period',
  period: { dateFrom: '2026-12-01', dateTo: '2026-12-02' },
  comparisonPeriod: { dateFrom: '2026-11-29', dateTo: '2026-11-30' },
  points: [
    { start: '2026-12-01', end: '2026-12-01', current: '100.0000', previous: '40.0000' },
    { start: '2026-12-02', end: '2026-12-02', current: '0.0000', previous: '0.0000' },
  ],
  totals: {
    current: '100.0000',
    previous: '40.0000',
    difference: '60.0000',
    percentage: 150,
    ...overrides,
  },
  currency: 'IDR',
});
const labels = { current: 'Periode ini', previous: 'Periode sebelumnya' };

describe('revenue trend model', () => {
  it('keeps zero buckets and adds the comparison line only when requested', () => {
    const withCompare = trendSeries(trend(), 'previous_period', labels);
    expect(withCompare.map((line) => line.id)).toEqual(['current', 'previous']);
    expect(withCompare[0]?.points).toEqual([
      { label: '2026-12-01', value: 100 },
      { label: '2026-12-02', value: 0 },
    ]);
    expect(trendSeries(trend(), 'none', labels)).toHaveLength(1);
  });

  it('treats a period without any revenue as empty', () => {
    expect(trendHasRevenue(trend())).toBe(true);
    expect(trendHasRevenue(trend({ current: '0.0000', previous: null }))).toBe(false);
    expect(trendHasRevenue(undefined)).toBe(false);
  });
});

describe('revenue trend summary and rows', () => {
  const daily: RevenueTrend = {
    ...trend(),
    period: { dateFrom: '2026-12-01', dateTo: '2026-12-04' },
    points: [
      { start: '2026-12-01', end: '2026-12-01', current: '100.0000', previous: '50.0000' },
      { start: '2026-12-02', end: '2026-12-02', current: '300.0000', previous: '0.0000' },
      { start: '2026-12-03', end: '2026-12-03', current: '0.0000', previous: null },
    ],
    totals: { current: '400.0000', previous: '50.0000', difference: '350.0000', percentage: 700 },
  };

  it('averages over every calendar day and picks the highest bucket', () => {
    expect(trendSummary(daily)).toEqual({
      averagePerDay: 100,
      best: { start: '2026-12-02', value: 300 },
    });
    expect(trendSummary(undefined)).toEqual({ averagePerDay: 0, best: null });
  });

  it('lists newest first and leaves the change empty when there is no base', () => {
    const rows = trendRows(daily);
    expect(rows.map((row) => row.start)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']);
    expect(rows.map((row) => row.change)).toEqual([null, null, 100]);
  });
});
