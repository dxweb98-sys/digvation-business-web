import { describe, expect, it } from 'vitest';

import {
  comparisonRange,
  defaultPeriod,
  isDefaultPeriod,
  percentChange,
  presetRange,
} from './dashboard-period.model';

const today = new Date(2026, 11, 24); // 24 Dec 2026

describe('dashboard period model', () => {
  it('resolves every preset against local today', () => {
    expect(presetRange('today', today)).toEqual({ from: '2026-12-24', to: '2026-12-24' });
    expect(presetRange('7d', today)).toEqual({ from: '2026-12-18', to: '2026-12-24' });
    expect(presetRange('30d', today)).toEqual({ from: '2026-11-25', to: '2026-12-24' });
    expect(presetRange('month', today)).toEqual({ from: '2026-12-01', to: '2026-12-24' });
    expect(presetRange('lastMonth', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(presetRange('year', today)).toEqual({ from: '2026-01-01', to: '2026-12-24' });
  });

  it('compares with the equally long period right before, or the same dates last year', () => {
    const period = defaultPeriod(today);
    expect(comparisonRange(period)).toEqual({ from: '2026-10-26', to: '2026-11-24' });
    expect(comparisonRange({ ...period, compare: 'previous_year' })).toEqual({
      from: '2025-11-25',
      to: '2025-12-24',
    });
    expect(comparisonRange({ ...period, compare: 'none' })).toBeNull();
  });

  it('knows when the filter is back at its default', () => {
    const period = defaultPeriod(today);
    expect(isDefaultPeriod(period, today)).toBe(true);
    expect(isDefaultPeriod({ ...period, compare: 'previous_year' }, today)).toBe(false);
    expect(isDefaultPeriod({ ...period, preset: 'custom' }, today)).toBe(false);
  });

  it('reports no change when there is no base to compare with', () => {
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(120, 100)).toBe(20);
  });
});
