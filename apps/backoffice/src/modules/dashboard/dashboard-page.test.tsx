import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { comparisonRange, presetRange, type DashboardPeriod } from './dashboard-period';

vi.mock('@digvation/business-runtime', () => ({
  useRuntime: () => ({ apiBaseUrl: 'http://runtime.test', currency: 'IDR' }),
}));

vi.mock('@digvation/ui', () => ({
  DCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DStatCardGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DStatCard: ({
    label,
    value,
    formatValue,
    note,
  }: {
    label: string;
    value: ReactNode;
    formatValue?: (n: number) => string;
    note?: string;
  }) => (
    <div>
      <span>{label}</span>
      <strong>{typeof value === 'number' && formatValue ? formatValue(value) : value}</strong>
      <em>{note}</em>
    </div>
  ),
  formatCompactCurrency: (value: number) => `compact ${value}`,
}));

vi.mock('../../app/layout/backoffice-page', () => ({
  BackofficePage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock('../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({
    locale: 'id',
    formatMoney: (value: string, currency: string) => `${currency} ${value}`,
  }),
}));

vi.mock('../../app/providers/business-location-context', () => ({
  useBusinessLocation: () => ({
    selectedLocationId: '00000000-0000-4000-8000-000000000010',
    isReady: true,
    isDenied: false,
  }),
}));

vi.mock('../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({
    session: {
      identity: {
        userId: 'user-1',
        displayName: 'Dicky',
        username: 'dicky',
        roles: [],
      },
      business: {
        tenantId: 'tenant-1',
        name: 'Digvation',
        currency: 'IDR',
      },
      access: {
        products: ['POS'],
        capabilities: ['FINANCE_OPERATIONS'],
        foundations: ['AUDIT_ACTIVITY'],
        permissions: ['sales:read', 'expenses:read', 'activity:read'],
      },
      preferences: {
        locale: 'id-ID',
        timezone: 'Asia/Jakarta',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      },
      deployment: { profile: 'SHARED' },
      contextVersion: 'test-context',
    },
    createApiClient: () => ({}),
  }),
}));

const reportCalls = vi.hoisted(() => [] as Array<{ type: string; from: string; to: string }>);

vi.mock('./dashboard-api', () => ({
  DashboardApi: class {
    revenueTrend(query: { granularity: string; compare: string; dateFrom: string }) {
      return Promise.resolve({
        granularity: query.granularity,
        compare: query.compare,
        totals: { current: '1250000.0000' },
      });
    }

    report(type: string, filters: { from: string; to: string }) {
      reportCalls.push({ type, from: filters.from, to: filters.to });
      const empty = {
        summary: {},
        analytics: { trend: [], breakdown: [], breakdowns: {}, ranking: [] },
        items: [],
        total: 0,
      };
      if (type === 'business-performance') {
        return Promise.resolve({
          ...empty,
          summary: {
            finalRevenue: '8849780.0000',
            approvedExpenses: '27540000.0000',
            netRevenue: '-18690220.0000',
            transactionCount: 25,
          },
        });
      }
      if (type === 'transactions') {
        return Promise.resolve({
          ...empty,
          summary: { transactionCount: 5, finalizedCount: 4, voidedCount: 1 },
        });
      }
      return Promise.resolve(empty);
    }
  },
}));

vi.mock('./components/dashboard-period-filter', async () => {
  const model = await import('./dashboard-period');
  return {
    usePeriodFormat: () => ({
      range: (range: { from: string; to: string }) => `${range.from}..${range.to}`,
    }),
    DashboardActiveFilters: () => null,
    DashboardPeriodFilter: ({
      period,
      onChange,
    }: {
      period: DashboardPeriod;
      onChange(period: DashboardPeriod): void;
    }) => (
      <button
        type="button"
        onClick={() => onChange({ ...period, preset: 'today', ...model.presetRange('today') })}
      >
        pilih hari ini
      </button>
    ),
  };
});

vi.mock('./components/transaction-completion-card', () => ({
  TransactionCompletionCard: ({
    finalized,
    total,
    voided,
  }: {
    finalized: number;
    total: number;
    voided: number;
  }) => <div data-testid="transaction-completion">{`${finalized}/${total}/${voided}`}</div>,
}));

vi.mock('./components/revenue-trend-card', () => ({
  RevenueTrendCard: ({
    trend,
    granularity,
    compare,
  }: {
    trend?: { totals: { current: string } };
    granularity: string;
    compare: string;
  }) => (
    <div data-testid="revenue-trend">{`${granularity}/${compare}/${trend?.totals.current ?? ''}`}</div>
  ),
}));
vi.mock('./components/ranking-card', () => ({ RankingCard: () => null }));
vi.mock('./components/payment-mix-card', () => ({ PaymentMixCard: () => null }));
vi.mock('./components/transactions-card', () => ({ TransactionsCard: () => null }));
vi.mock('./components/business-insight-widget', () => ({ BusinessInsightWidget: () => null }));

import { DashboardPage } from './dashboard-page';

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('DashboardPage period filter', () => {
  afterEach(cleanup);

  it('shows the four metrics and the completion gauge for the selected period', async () => {
    renderPage();

    expect(await screen.findByText('Pendapatan · 30 hari')).toBeTruthy();
    expect(screen.getByText('Pengeluaran · 30 hari')).toBeTruthy();
    expect(screen.getByText('Pendapatan bersih · 30 hari')).toBeTruthy();
    expect(screen.getByText('Transaksi · 30 hari')).toBeTruthy();
    expect(screen.getByText('IDR 8849780')).toBeTruthy();
    expect(screen.getByText('IDR 27540000')).toBeTruthy();
    expect(screen.getByText('IDR -18690220')).toBeTruthy();
    expect(screen.getByText('25')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByTestId('transaction-completion').textContent).toBe('4/5/1'),
    );
    await waitFor(() =>
      expect(screen.getByTestId('revenue-trend').textContent).toBe(
        'day/previous_period/1250000.0000',
      ),
    );
  });

  it('loads every report again for the new range, and for the range before it', async () => {
    reportCalls.length = 0;
    renderPage();
    await screen.findByText('Pendapatan · 30 hari');

    const today = presetRange('today');
    fireEvent.click(screen.getByText('pilih hari ini'));

    await waitFor(() =>
      expect(
        reportCalls.some(
          (call) =>
            call.type === 'business-performance' &&
            call.from === today.from &&
            call.to === today.to,
        ),
      ).toBe(true),
    );
    const yesterday = comparisonRange({ preset: 'today', ...today, compare: 'previous_period' });
    expect(
      reportCalls.some(
        (call) =>
          call.type === 'business-performance' &&
          call.from === yesterday?.from &&
          call.to === yesterday?.to,
      ),
    ).toBe(true);
  });
});
