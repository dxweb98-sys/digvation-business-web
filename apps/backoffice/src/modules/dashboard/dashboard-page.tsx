import { useRuntime } from '@digvation/business-runtime';
import { DCard, DStatCard, DStatCardGroup, formatCompactCurrency } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { BackofficePage } from '../../app/layout/backoffice-page';
import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import { useBusinessLocation } from '../../app/providers/business-location-context';
import { useBackofficeAuth } from '../../auth/backoffice-auth-context';
import {
  canAccessReport,
  canShowDashboardWidget,
  isReportAvailable,
} from '../../features/reporting';
import { BusinessInsightWidget } from './components/business-insight-widget';
import {
  DashboardActiveFilters,
  DashboardPeriodFilter,
  usePeriodFormat,
} from './components/dashboard-period-filter';
import { PaymentMixCard } from './components/payment-mix-card';
import { RankingCard } from './components/ranking-card';
import { TopItemsCard } from './components/top-items-card';
import { RevenueTrendCard } from './components/revenue-trend-card';
import { TransactionCompletionCard } from './components/transaction-completion-card';
import { TransactionsCard } from './components/transactions-card';
import { DashboardApi } from './dashboard-api';
import { PRESET_COPY, useDashboardI18n } from './dashboard-i18n';
import { comparisonRange, defaultPeriod, percentChange, type DateRange } from './dashboard-period';
import type {
  DashboardDataset,
  DashboardFilterState,
  DashboardRow,
  RevenueTrendGranularity,
} from './dashboard.types';

function reportHref(type: string, locationId: string, range: DateRange): string {
  const params = new URLSearchParams({
    type,
    sellingLocationId: locationId,
    dateFrom: range.from,
    dateTo: range.to,
  });
  return `/reports?${params.toString()}`;
}

function numberValue(value: DashboardRow[string] | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function welcomeCopy(locale: 'id' | 'en', name: string, hour: number) {
  if (locale === 'id') {
    const greeting =
      hour < 11
        ? 'Selamat pagi'
        : hour < 15
          ? 'Selamat siang'
          : hour < 18
            ? 'Selamat sore'
            : 'Selamat malam';
    return {
      greeting: `${greeting}, ${name}!`,
      title: 'Berikut ringkasan bisnis Anda',
      description:
        'Pantau performa lokasi hari ini dan aktivitas bisnis terbaru dalam satu tampilan.',
    };
  }

  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return {
    greeting: `${greeting}, ${name}!`,
    title: "Here's your business overview",
    description:
      'See how your location is performing today and catch up on the latest business activity.',
  };
}

export function DashboardPage() {
  const { session, createApiClient } = useBackofficeAuth();
  const runtime = useRuntime();
  const { formatMoney } = useBackofficeLocalization();
  const { locale, text } = useDashboardI18n();
  const {
    selectedLocationId: locationId,
    isReady: locationReady,
    isDenied: locationDenied,
  } = useBusinessLocation();
  const [trendGranularity, setTrendGranularity] = useState<RevenueTrendGranularity>('day');
  const [period, setPeriod] = useState(() => defaultPeriod());
  const periodFormat = usePeriodFormat();
  const api = useMemo(
    () => new DashboardApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );

  // Core dashboard availability is independent from report hide preferences.
  const canReadSales = isReportAvailable(session, 'business-performance');
  const canReadExpenses = isReportAvailable(session, 'expenses');
  const canReadCatalog = isReportAvailable(session, 'catalog-performance');
  const canReadEmployees = isReportAvailable(session, 'employee-performance');

  const showTopItems = canShowDashboardWidget(session, 'TOP_ITEMS');
  const showPaymentMix = canShowDashboardWidget(session, 'PAYMENT_MIX');
  const showRecentTransactions = canShowDashboardWidget(session, 'RECENT_TRANSACTIONS');
  const showTopEmployees = canShowDashboardWidget(session, 'TOP_EMPLOYEES');
  const showBusinessInsight = canShowDashboardWidget(session, 'BUSINESS_INSIGHT');

  const range: DateRange = { from: period.from, to: period.to };
  // KPI cards always show a change; the baseline is the previous period unless another was chosen.
  const baseline = comparisonRange(
    period.compare === 'none' ? { ...period, compare: 'previous_period' } : period,
  );
  const todayExpenseFilters: DashboardFilterState = {
    from: defaultPeriod().to,
    to: defaultPeriod().to,
    locationId,
    status: 'APPROVED',
  };
  const periodFilters: DashboardFilterState = { ...range, locationId };
  const comparedFilters: DashboardFilterState | undefined = baseline
    ? { ...baseline, locationId }
    : undefined;
  const reportEnabled = Boolean(session && canReadSales && locationReady);

  const periodPerformance = useQuery({
    queryKey: ['dashboard', 'business-performance', periodFilters],
    queryFn: () => api.report('business-performance', periodFilters),
    enabled: reportEnabled,
  });
  const comparedPerformance = useQuery({
    queryKey: ['dashboard', 'business-performance', 'compared', comparedFilters],
    queryFn: () => api.report('business-performance', comparedFilters!),
    enabled: Boolean(reportEnabled && comparedFilters),
  });
  const periodTransactions = useQuery({
    queryKey: ['dashboard', 'transactions', periodFilters],
    queryFn: () => api.report('transactions', periodFilters, 6),
    enabled: reportEnabled,
  });
  const revenueTrendQuery = useQuery({
    queryKey: ['dashboard', 'revenue-trend', locationId, period, trendGranularity],
    queryFn: () =>
      api.revenueTrend({
        dateFrom: period.from,
        dateTo: period.to,
        granularity: trendGranularity,
        compare: period.compare,
        locationId,
      }),
    enabled: reportEnabled,
  });
  const expenseFilters = (range: DateRange): DashboardFilterState => ({
    ...range,
    locationId,
    status: 'APPROVED',
  });
  const periodExpenses = useQuery({
    queryKey: ['dashboard', 'expenses', 'period', expenseFilters(range)],
    queryFn: () => api.report('expenses', expenseFilters(range)),
    enabled: Boolean(reportEnabled && canReadExpenses),
  });
  const comparedExpenses = useQuery({
    queryKey: ['dashboard', 'expenses', 'compared', baseline && expenseFilters(baseline)],
    queryFn: () => api.report('expenses', expenseFilters(baseline!)),
    enabled: Boolean(reportEnabled && canReadExpenses && baseline),
  });
  const todayExpenses = useQuery({
    queryKey: ['dashboard', 'expenses', 'today', todayExpenseFilters],
    queryFn: () => api.report('expenses', todayExpenseFilters),
    enabled: Boolean(session && canReadExpenses && !canReadSales && locationReady),
  });
  const catalogPerformance = useQuery({
    queryKey: ['dashboard', 'catalog-performance', periodFilters],
    queryFn: () => api.report('catalog-performance', periodFilters, 10),
    enabled: Boolean(session && canReadCatalog && locationReady && showTopItems),
  });
  const employeePerformance = useQuery({
    queryKey: ['dashboard', 'employee-performance', periodFilters],
    queryFn: () => api.report('employee-performance', periodFilters, 10),
    enabled: Boolean(session && canReadEmployees && locationReady && showTopEmployees),
  });

  if (!session) return null;

  const numberLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const formatInteger = (value: number | string) =>
    new Intl.NumberFormat(numberLocale).format(Number(value) || 0);
  const formatDateTime = (value: DashboardRow[string] | undefined) => {
    if (typeof value !== 'string') return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(numberLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  };
  const money = (value: DashboardRow[string] | undefined) =>
    formatMoney(String(value ?? 0), runtime.currency);
  const moneyNumber = (value: number) => formatMoney(String(value), runtime.currency);
  const compactMoney = (value: number) =>
    formatCompactCurrency(value, { currency: runtime.currency, locale: numberLocale });
  const periodShort =
    period.preset === '7d' || period.preset === '30d'
      ? `${period.preset === '7d' ? 7 : 30} ${text('daysUnit')}`
      : text(PRESET_COPY[period.preset]);
  /** The mini trend always draws: a single day or no data becomes a flat line instead of a missing one. */
  const sparkline = (values: number[]) =>
    values.length >= 2 ? values : values.length === 1 ? [values[0]!, values[0]!] : [0, 0];
  const dailySeries = (data: DashboardDataset | undefined, field: 'value' | 'count') => {
    const values = (data?.analytics.trend ?? []).map((point) => Number(point[field] ?? 0));
    return sparkline(values);
  };
  const seriesByLabel = (data: DashboardDataset | undefined) =>
    new Map((data?.analytics.trend ?? []).map((point) => [point.label, Number(point.value ?? 0)]));
  /** Approved expenses per day on the revenue day axis; the expenses report skips days without any. */
  const expenseSeries = (
    revenue: DashboardDataset | undefined,
    expenses: DashboardDataset | undefined,
  ) => {
    const spent = seriesByLabel(expenses);
    const values = (revenue?.analytics.trend ?? []).map((point) => spent.get(point.label) ?? 0);
    return sparkline(values);
  };
  /** Net revenue per day: revenue minus approved expenses on the same day. */
  const netSeries = (
    revenue: DashboardDataset | undefined,
    expenses: DashboardDataset | undefined,
  ) => {
    const spent = seriesByLabel(expenses);
    const values = (revenue?.analytics.trend ?? []).map(
      (point) => Number(point.value ?? 0) - (spent.get(point.label) ?? 0),
    );
    return sparkline(values);
  };
  /** Props of one metric card: value for the period, change against the compared period. */
  const metric = (
    label: string,
    current: DashboardRow[string] | undefined,
    previous: DashboardRow[string] | undefined,
    options: {
      format?: (value: number) => string;
      compact?: (value: number) => string;
      costLike?: boolean;
      trend?: number[] | undefined;
      trendCompare?: number[] | undefined;
    } = {},
  ) => {
    const { format = moneyNumber, compact = compactMoney, costLike = false } = options;
    const value = numberValue(current);
    const base = baseline && previous !== undefined ? numberValue(previous) : undefined;
    const change = base === undefined ? null : percentChange(value, base);
    // No baseline value to divide by: a first-ever amount reads as new, nothing at all reads as flat.
    const isNew = change === null && value > 0 && base !== undefined;
    const direction =
      isNew || (change !== null && change > 0.05)
        ? 'up'
        : change !== null && change < -0.05
          ? 'down'
          : 'flat';
    return {
      label: `${label} · ${periodShort}`,
      value,
      formatValue: format,
      note: base === undefined ? periodText : `${text('fromPrevious')} ${compact(base)}`,
      ...(base === undefined
        ? {}
        : {
            delta: {
              direction,
              text: change === null ? text('newAmount') : `${Math.abs(change).toFixed(0)}%`,
              sentiment:
                direction === 'flat'
                  ? 'neutral'
                  : (direction === 'up') === costLike
                    ? 'negative'
                    : 'positive',
            } as const,
          }),
      ...(options.trend ? { trend: options.trend } : {}),
      ...(options.trend && baseline && options.trendCompare
        ? { trendCompare: options.trendCompare }
        : {}),
    };
  };

  const approvedTodayExpenses = numberValue(todayExpenses.data?.summary.approvedExpenseTotal);
  const periodData = periodPerformance.data;
  const summary = periodData?.summary;
  const comparedSummary = comparedPerformance.data?.summary;
  const transactionSummary = periodTransactions.data?.summary;
  const periodText = periodFormat.range(range);
  const financeAvailable =
    canReadExpenses && summary?.approvedExpenses !== undefined && summary?.netRevenue !== undefined;

  const paymentMix =
    periodData?.analytics.breakdowns?.paymentMethod ?? periodData?.analytics.breakdown ?? [];
  const recentTransactions = periodTransactions.data?.items ?? [];
  const topItems = (catalogPerformance.data?.items ?? []).slice(0, 10).map((row, index) => ({
    id: `${index}:${String(row.itemName ?? '')}`,
    label: String(row.itemName ?? '—'),
    value: numberValue(row.finalRevenue),
    secondaryLabel: `${formatInteger(numberValue(row.transactionCount))} ${text('txShort')}`,
  }));
  const topEmployees = (employeePerformance.data?.items ?? []).slice(0, 10).map((row) => ({
    label: String(row.employeeName ?? '—'),
    secondary: `${formatInteger(numberValue(row.contributedTransactions))} ${text('txShort')} · ${String(row.topCatalogItem ?? '—')}`,
    amount: numberValue(row.contributionRevenue),
  }));

  const firstName =
    session.identity.displayName.trim().split(/\s+/)[0] || (locale === 'id' ? 'Pengguna' : 'there');
  const welcome = welcomeCopy(locale, firstName, new Date().getHours());

  const transactionReportHref = canAccessReport(session, 'transactions')
    ? reportHref('transactions', locationId, range)
    : undefined;
  const catalogReportHref = canAccessReport(session, 'catalog-performance')
    ? reportHref('catalog-performance', locationId, range)
    : undefined;
  const employeeReportHref = canAccessReport(session, 'employee-performance')
    ? reportHref('employee-performance', locationId, range)
    : undefined;
  const paymentReportHref = canAccessReport(session, 'payments')
    ? reportHref('payments', locationId, range)
    : undefined;
  const performanceReportHref = canAccessReport(session, 'business-performance')
    ? reportHref('business-performance', locationId, range)
    : undefined;

  return (
    <BackofficePage>
      {/* The dashboard is dense: it reads at 80% of the shared scale, like a browser zoom. */}
      <div style={{ zoom: 0.8 }}>
        <section className="pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--color-text-muted)]">
                {welcome.greeting}
              </p>
              <h1 className="mt-1 text-[clamp(1.65rem,2vw,2.15rem)] font-semibold tracking-[-0.035em] text-[var(--color-text)]">
                {welcome.title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
                {welcome.description}
              </p>
            </div>
            {canReadSales && locationReady ? (
              <DashboardPeriodFilter period={period} onChange={setPeriod} />
            ) : null}
          </div>
          {canReadSales && locationReady ? (
            <DashboardActiveFilters period={period} onChange={setPeriod} />
          ) : null}
        </section>

        {!canReadSales && !canReadExpenses ? (
          <DCard
            variant="elevated"
            className="mt-5 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <p className="text-sm font-semibold">{text('salesUnavailable')}</p>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              {text('salesUnavailableDescription')}
            </p>
          </DCard>
        ) : null}

        {(canReadSales || canReadExpenses) && !locationReady ? (
          <DCard
            variant="elevated"
            className="mt-5 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <p className="text-sm font-semibold">{text('selectLocation')}</p>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              {locationDenied
                ? text('salesUnavailableDescription')
                : text('selectLocationDescription')}
            </p>
          </DCard>
        ) : null}

        {canReadExpenses && !canReadSales && locationReady ? (
          <DStatCardGroup className="mt-5">
            <DStatCard
              label={`${text('expensesToday')}`}
              value={moneyNumber(approvedTodayExpenses)}
              note={text('today')}
            />
          </DStatCardGroup>
        ) : null}

        {canReadSales && locationReady ? (
          <>
            {periodPerformance.isPending ? (
              <DStatCardGroup className="mt-5 [&>*]:min-h-[216px]">
                {[0, 1, 2, 3].map((index) => (
                  <DStatCard key={index} loading label={text('summaryLoading')} value="" />
                ))}
              </DStatCardGroup>
            ) : periodPerformance.isError || !summary ? (
              <DCard
                variant="elevated"
                className="mt-5 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              >
                <p className="text-sm font-semibold">{text('summaryError')}</p>
              </DCard>
            ) : (
              <DStatCardGroup animate className="mt-5 [&>*]:min-h-[216px]">
                <DStatCard
                  tone="emphasis"
                  {...metric(text('revenue'), summary.finalRevenue, comparedSummary?.finalRevenue, {
                    trend: dailySeries(periodData, 'value'),
                    trendCompare: dailySeries(comparedPerformance.data, 'value'),
                  })}
                />
                {financeAvailable ? (
                  <>
                    <DStatCard
                      {...metric(
                        text('expenses'),
                        summary.approvedExpenses,
                        comparedSummary?.approvedExpenses,
                        {
                          costLike: true,
                          trend: expenseSeries(periodData, periodExpenses.data),
                          trendCompare: expenseSeries(
                            comparedPerformance.data,
                            comparedExpenses.data,
                          ),
                        },
                      )}
                    />
                    <DStatCard
                      {...metric(
                        text('netRevenue'),
                        summary.netRevenue,
                        comparedSummary?.netRevenue,
                        {
                          trend: netSeries(periodData, periodExpenses.data),
                          trendCompare: netSeries(comparedPerformance.data, comparedExpenses.data),
                        },
                      )}
                    />
                  </>
                ) : null}
                <DStatCard
                  {...metric(
                    text('transactions'),
                    summary.transactionCount,
                    comparedSummary?.transactionCount,
                    {
                      format: formatInteger,
                      compact: formatInteger,
                      trend: dailySeries(periodData, 'count'),
                      trendCompare: dailySeries(comparedPerformance.data, 'count'),
                    },
                  )}
                />
              </DStatCardGroup>
            )}

            <section className="mt-4 grid auto-rows-[minmax(548px,auto)] items-stretch gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,0.85fr)]">
              <RevenueTrendCard
                trend={revenueTrendQuery.data}
                range={{ from: period.from, to: period.to }}
                loading={revenueTrendQuery.isLoading}
                failed={revenueTrendQuery.isError}
                granularity={trendGranularity}
                onGranularityChange={setTrendGranularity}
                compare={period.compare}
                onCompareChange={(compare) => setPeriod({ ...period, compare })}
                formatMoney={moneyNumber}
                seeAllHref={performanceReportHref}
              />
              {transactionSummary || periodTransactions.isPending ? (
                <TransactionCompletionCard
                  loading={periodTransactions.isPending}
                  finalized={numberValue(transactionSummary?.finalizedCount)}
                  total={numberValue(transactionSummary?.transactionCount)}
                  voided={numberValue(transactionSummary?.voidedCount)}
                  subtitle={periodText}
                  seeAllHref={transactionReportHref}
                />
              ) : null}
            </section>

            {showTopItems || showPaymentMix || showRecentTransactions ? (
              <section className="mt-4 grid auto-rows-[27rem] gap-4 lg:grid-cols-2 xl:grid-cols-3">
                {showTopItems ? (
                  <TopItemsCard
                    loading={catalogPerformance.isPending}
                    title={text('topItems')}
                    subtitle={periodText}
                    items={topItems}
                    highlightLabel={text('bestSeller')}
                    formatCompact={compactMoney}
                    seeAllHref={catalogReportHref}
                  />
                ) : null}
                {showPaymentMix ? (
                  <PaymentMixCard
                    loading={periodPerformance.isPending}
                    title={text('paymentMix')}
                    subtitle={periodText}
                    points={paymentMix}
                    formatValue={moneyNumber}
                    formatCompact={compactMoney}
                    seeAllHref={paymentReportHref}
                  />
                ) : null}
                {showRecentTransactions ? (
                  <TransactionsCard
                    loading={periodTransactions.isPending}
                    title={text('lastTransactions')}
                    periodLabel={periodText}
                    total={periodTransactions.data?.total ?? 0}
                    transactions={recentTransactions}
                    emptyMessage={text('noRecentTransactions')}
                    formatDateTime={formatDateTime}
                    formatMoney={money}
                    seeAllHref={transactionReportHref}
                  />
                ) : null}
              </section>
            ) : null}

            {showTopEmployees || showBusinessInsight ? (
              <section className="mt-4 grid auto-rows-[minmax(311px,auto)] items-stretch gap-4 lg:grid-cols-2">
                {showTopEmployees ? (
                  <RankingCard
                    loading={employeePerformance.isPending}
                    title={text('topEmployees')}
                    subtitle={periodText}
                    items={topEmployees}
                    formatAmount={moneyNumber}
                    emptyMessage={text('noSummary')}
                    seeAllHref={employeeReportHref}
                  />
                ) : null}
                {showBusinessInsight ? (
                  <BusinessInsightWidget
                    loading={periodPerformance.isPending}
                    current={periodData}
                    previous={comparedPerformance.data}
                    currency={runtime.currency}
                    formatMoney={formatMoney}
                    seeAllHref={performanceReportHref}
                  />
                ) : null}
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </BackofficePage>
  );
}
