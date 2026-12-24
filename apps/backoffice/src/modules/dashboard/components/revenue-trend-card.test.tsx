import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@digvation/ui', () => ({
  DCard: ({ children }: { children: ReactNode }) => <section>{children}</section>,
  DChartFrame: ({
    title,
    period,
    action,
    error,
    empty,
    children,
  }: {
    title: ReactNode;
    period?: ReactNode;
    action?: ReactNode;
    error?: ReactNode;
    empty?: ReactNode;
    children?: ReactNode;
  }) => (
    <div>
      <h2>{title}</h2>
      <p>{period}</p>
      {action}
      {error ?? empty ?? children}
    </div>
  ),
  DLineChart: ({ series }: { series: Array<{ id: string }> }) => (
    <div data-testid="chart">{series.map((line) => line.id).join(',')}</div>
  ),
}));

vi.mock('../dashboard-i18n', () => ({
  useDashboardI18n: () => ({
    locale: 'id',
    text: (key: string) =>
      ({
        revenueTrend: 'Tren pendapatan',
        revenueTrendError: 'Tren pendapatan tidak dapat dimuat.',
        noActivity: 'Belum ada aktivitas.',
        seeAll: 'Lihat semua',
        thisPeriod: 'Periode ini',
        previousPeriod: 'Periode sebelumnya',
        averagePerDay: 'Rata-rata per hari',
        bestDay: 'Hari terbaik',
        showData: 'Lihat data per hari',
        hideData: 'Sembunyikan data',
        revenue: 'Pemasukan',
        dateColumn: 'Tanggal',
        differenceColumn: 'Selisih',
      })[key] ?? key,
  }),
}));

import type { RevenueTrend } from '../dashboard.types';
import { RevenueTrendCard } from './revenue-trend-card';

const trend: RevenueTrend = {
  granularity: 'day',
  compare: 'previous_period',
  period: { dateFrom: '2026-12-01', dateTo: '2026-12-02' },
  comparisonPeriod: null,
  points: [{ start: '2026-12-01', end: '2026-12-01', current: '100.0000', previous: '40.0000' }],
  totals: { current: '100.0000', previous: '40.0000', difference: '60.0000', percentage: 150 },
  currency: 'IDR',
};

const props = {
  loading: false,
  failed: false,
  granularity: 'day' as const,
  onGranularityChange: () => undefined,
  compare: 'previous_period' as const,
  onCompareChange: () => undefined,
  formatMoney: (value: number) => String(value),
};

const renderCard = (overrides: Partial<Parameters<typeof RevenueTrendCard>[0]>) =>
  render(
    <MemoryRouter>
      <RevenueTrendCard trend={trend} {...props} {...overrides} />
    </MemoryRouter>,
  );

afterEach(cleanup);

describe('RevenueTrendCard', () => {
  it('draws the current and comparison lines with the period and a See all link', () => {
    renderCard({ seeAllHref: '/reports?type=business-performance' });
    expect(screen.getByTestId('chart').textContent).toBe('current,previous');
    expect(screen.getByText('1 Des – 2 Des 2026')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Lihat semua' }).getAttribute('href')).toBe(
      '/reports?type=business-performance',
    );
  });

  it('draws one line without comparison and hides the link without report access', () => {
    renderCard({ compare: 'none' });
    expect(screen.getByTestId('chart').textContent).toBe('current');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the empty and error messages', () => {
    renderCard({ trend: undefined });
    expect(screen.getByText('Belum ada aktivitas.')).toBeTruthy();
    cleanup();
    renderCard({ failed: true });
    expect(screen.getByText('Tren pendapatan tidak dapat dimuat.')).toBeTruthy();
  });

  it('shows average per day, best day and a data table that opens on request', () => {
    renderCard({});
    expect(screen.getByText('Rata-rata per hari')).toBeTruthy();
    expect(screen.getByText('Hari terbaik')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText('▲ 150%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Sembunyikan data/ }));
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows five rows first and every row on request', () => {
    const points = Array.from({ length: 8 }, (_, index) => ({
      start: `2026-12-0${index + 1}`,
      end: `2026-12-0${index + 1}`,
      current: '100.0000',
      previous: null,
    }));
    renderCard({ trend: { ...trend, points } });
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.getAllByRole('row')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: /Lihat semua 8/ }));
    expect(screen.getAllByRole('row')).toHaveLength(9);
  });

  it('leaves out the comparison columns without a comparison', () => {
    renderCard({ compare: 'none' });
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.queryByText('Selisih')).toBeNull();
  });
});
