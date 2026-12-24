import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@digvation/ui', () => ({
  DChartFrame: ({
    title,
    period,
    action,
    error,
    empty,
    summary,
    footer,
    children,
  }: {
    title: ReactNode;
    period?: ReactNode;
    action?: ReactNode;
    error?: ReactNode;
    empty?: ReactNode;
    summary?: ReactNode;
    footer?: ReactNode;
    children?: ReactNode;
  }) => (
    <div>
      <h2>{title}</h2>
      <p>{period}</p>
      {action}
      {error ?? empty ?? (
        <>
          {summary}
          {children}
          {footer}
        </>
      )}
    </div>
  ),
  DCardLink: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  DNumberTicker: ({ value, format }: { value: number; format?: (n: number) => string }) => (
    <span>{format ? format(value) : value}</span>
  ),
  DDialog: ({
    open,
    title,
    footer,
    children,
  }: {
    open: boolean;
    title: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={String(title)}>
        {children}
        {footer}
      </div>
    ) : null,
  DButton: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  DChartDataTable: ({
    columns,
    rows,
  }: {
    columns: Array<{ id: string; label: ReactNode }>;
    rows: Array<{ id: string; cells: Record<string, unknown> }>;
  }) => (
    <table>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.id}>{column.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {columns.map((column) => {
              const cell = row.cells[column.id] as { text?: ReactNode } | ReactNode;
              return (
                <td key={column.id}>
                  {typeof cell === 'object' && cell !== null && 'text' in cell
                    ? cell.text
                    : (cell as ReactNode)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  ),
  DChartKey: () => null,
  DChartCompare: () => null,
  CHART_COMPARE_OPTIONS: ['none', 'previous_period', 'previous_year'],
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
        closeData: 'Tutup',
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
  range: { from: '2026-12-01', to: '2026-12-03' },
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
    expect(screen.getByRole('button', { name: 'Lihat semua' })).toBeTruthy();
  });

  it('draws one line without comparison and hides the link without report access', () => {
    renderCard({ compare: 'none' });
    expect(screen.getByTestId('chart').textContent).toBe('current');
    expect(screen.queryByRole('button', { name: 'Lihat semua' })).toBeNull();
  });

  it('keeps drawing the chart without sales or while loading, and only fails on a server error', () => {
    renderCard({ trend: undefined });
    expect(screen.getByTestId('chart')).toBeTruthy();
    expect(screen.queryByText('Belum ada aktivitas.')).toBeNull();
    cleanup();
    renderCard({ trend: undefined, loading: true });
    expect(screen.getByTestId('chart')).toBeTruthy();
    cleanup();
    renderCard({ failed: true });
    expect(screen.getByText('Tren pendapatan tidak dapat dimuat.')).toBeTruthy();
  });

  it('shows average per day, best day and a data table in a dialog that opens on request', () => {
    renderCard({});
    expect(screen.getByText('Rata-rata per hari')).toBeTruthy();
    expect(screen.getByText('Hari terbaik')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText('150%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tutup/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lists every row in the dialog table', () => {
    const points = Array.from({ length: 8 }, (_, index) => ({
      start: `2026-12-0${index + 1}`,
      end: `2026-12-0${index + 1}`,
      current: '100.0000',
      previous: null,
    }));
    renderCard({ trend: { ...trend, points } });
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.getAllByRole('row')).toHaveLength(9);
  });

  it('leaves out the comparison columns without a comparison', () => {
    renderCard({ compare: 'none' });
    fireEvent.click(screen.getByRole('button', { name: /Lihat data/ }));
    expect(screen.queryByText('Selisih')).toBeNull();
  });
});
