import {
  CHART_COMPARE_OPTIONS,
  DButton,
  DChartCompare,
  DChartDataTable,
  DChartFrame,
  DChartKey,
  DDialog,
  DLineChart,
  DNumberTicker,
  type ChartCompare,
  type ChartDataRow,
  type ChartGranularity,
} from '@digvation/ui';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { useDashboardI18n } from '../dashboard-i18n';
import type { RevenueTrend } from '../dashboard.types';
import {
  emptyTrend,
  trendHasRevenue,
  trendRows,
  trendSeries,
  trendSummary,
} from '../revenue-trend';
import { useSeeAllLink } from './dashboard-card-header';

export function RevenueTrendCard({
  trend: loadedTrend,
  range,
  loading,
  failed,
  granularity,
  onGranularityChange,
  compare,
  onCompareChange,
  formatMoney,
  seeAllHref,
}: {
  trend: RevenueTrend | undefined;
  range: { from: string; to: string };
  loading: boolean;
  failed: boolean;
  granularity: ChartGranularity;
  onGranularityChange(value: ChartGranularity): void;
  compare: ChartCompare;
  onCompareChange(value: ChartCompare): void;
  formatMoney(value: number): string;
  seeAllHref?: string | undefined;
}) {
  const { locale, text } = useDashboardI18n();
  // The chart never gives way to a message: while loading or without sales it draws a flat zero line.
  const trend = loadedTrend ?? emptyTrend(range, granularity, compare);
  const intl = locale === 'id' ? 'id-ID' : 'en-US';
  const day = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intl, { timeZone: 'UTC', ...options }).format(
      new Date(`${value}T00:00:00Z`),
    );
  const period = `${day(trend.period.dateFrom, { day: 'numeric', month: 'short' })} – ${day(trend.period.dateTo, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const compact = new Intl.NumberFormat(intl, { notation: 'compact', maximumFractionDigits: 1 });
  const [showData, setShowData] = useState(false);
  const summary = trendSummary(trend);
  const rows = trendRows(trend);
  const compared = compare !== 'none';
  const bucketLabel = (start: string, end: string) =>
    granularity === 'month'
      ? day(start, { month: 'long', year: 'numeric' })
      : granularity === 'week'
        ? `${day(start, { day: 'numeric', month: 'short' })} – ${day(end, { day: 'numeric', month: 'short' })}`
        : day(start, { weekday: 'long', day: 'numeric', month: 'short' });
  // Loaded but without sales: keep the axes, draw no line and show no value.
  const noSales = !loading && !trendHasRevenue(loadedTrend);
  const canShowData = trendHasRevenue(loadedTrend) && !loading && !failed;
  const dataTitleKey =
    granularity === 'month'
      ? 'dataPerMonth'
      : granularity === 'week'
        ? 'dataPerWeek'
        : 'dataPerDay';
  const comparedPeriod = trend.comparisonPeriod
    ? `${day(trend.comparisonPeriod.dateFrom, { day: 'numeric', month: 'short' })} – ${day(trend.comparisonPeriod.dateTo, { day: 'numeric', month: 'short' })}`
    : undefined;
  const seeAll = useSeeAllLink(seeAllHref);
  const bestKey =
    granularity === 'month' ? 'bestMonth' : granularity === 'week' ? 'bestWeek' : 'bestDay';

  const tableRows: ChartDataRow[] = rows.map((row) => ({
    id: row.start,
    cells: {
      date: bucketLabel(row.start, row.end),
      revenue: formatMoney(row.current),
      ...(compared
        ? {
            previous: {
              text: row.previous === null ? '-' : formatMoney(row.previous),
              tone: 'muted' as const,
            },
            difference:
              row.change === null
                ? { text: '-', tone: 'muted' as const }
                : {
                    text: `${Math.abs(row.change).toFixed(0)}%`,
                    tone:
                      row.change > 0.05
                        ? ('positive' as const)
                        : row.change < -0.05
                          ? ('negative' as const)
                          : ('muted' as const),
                  },
          }
        : {}),
    },
  }));

  const stat = (label: string, value: number | null, note?: string) => (
    <div className="flex flex-col gap-1">
      <span className="text-xs leading-[15px] text-(--color-text-muted)">{label}</span>
      {loading ? (
        <span
          aria-hidden="true"
          className="h-6 w-24 animate-pulse rounded-md bg-(--color-surface-muted)"
        />
      ) : (
        <span className="text-xl font-semibold leading-6 text-(--color-text)">
          {value === null ? '-' : <DNumberTicker value={value} format={formatMoney} />}
        </span>
      )}
      {note ? (
        <span className="text-xs leading-[15px] text-(--color-text-muted)">{note}</span>
      ) : null}
    </div>
  );

  return (
    <DChartFrame
      className="h-full"
      title={text('revenueTrend')}
      period={period}
      action={seeAll}
      granularity={granularity}
      onGranularityChange={onGranularityChange}
      aria-busy={loading || undefined}
      error={
        failed ? (
          <span className="flex min-h-[24.5rem] items-center">{text('revenueTrendError')}</span>
        ) : undefined
      }
      footerDivider={false}
      summary={
        <div className="inline-flex max-w-full flex-wrap items-center gap-6 self-start rounded-[10px] bg-[color-mix(in_srgb,var(--color-surface-muted)_55%,var(--color-surface))] px-5 py-3.5">
          {stat(text('averagePerDay'), noSales ? null : Number(summary.averagePerDay))}
          <span aria-hidden="true" className="h-11 w-px bg-(--color-border)" />
          {stat(
            text(bestKey),
            noSales ? null : summary.best ? Number(summary.best.value) : 0,
            loading || !summary.best
              ? undefined
              : bucketLabel(
                  summary.best.start,
                  trend.points.find((point) => point.start === summary.best?.start)?.end ??
                    summary.best.start,
                ),
          )}
        </div>
      }
      legend={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <DChartKey items={[{ label: text('thisPeriod') }]} />
          <DChartCompare
            labelled
            placement="bottom"
            value={compare}
            options={CHART_COMPARE_OPTIONS}
            onChange={onCompareChange}
          />
        </div>
      }
      footer={
        canShowData ? (
          <button
            type="button"
            onClick={() => setShowData(true)}
            className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-xs font-medium text-(--color-brand)"
          >
            {text(dataTitleKey === 'dataPerDay' ? 'showData' : dataTitleKey)}
            <ChevronDown aria-hidden="true" className="size-3.5" />
          </button>
        ) : undefined
      }
    >
      <DDialog
        open={showData && canShowData}
        onClose={() => setShowData(false)}
        size="lg"
        title={text(dataTitleKey)}
        description={`${period ?? ''}${compared && comparedPeriod ? ` · ${text('comparedWith')} ${comparedPeriod}` : ''}`}
        footer={
          <div className="flex justify-end">
            <DButton variant="outline" onClick={() => setShowData(false)}>
              {text('closeData')}
            </DButton>
          </div>
        }
      >
        <DChartDataTable
          aria-label={text(dataTitleKey)}
          columns={[
            { id: 'date', label: text('dateColumn') },
            { id: 'revenue', label: text('revenue'), align: 'right' },
            ...(compared
              ? [
                  { id: 'previous', label: text('previousPeriod'), align: 'right' as const },
                  { id: 'difference', label: text('differenceColumn'), align: 'right' as const },
                ]
              : []),
          ]}
          rows={tableRows}
        />
      </DDialog>
      <DLineChart
        animate
        loading={loading}
        className={noSales ? '[&_svg_path]:hidden' : ''}
        showPoints={noSales ? 'none' : 'hover'}
        tooltip={noSales ? 'none' : 'attached'}
        aria-label={text('revenueTrend')}
        series={trendSeries(trend, compare, {
          current: text('thisPeriod'),
          previous: text('previousPeriod'),
        })}
        compare={compare}
        hideLegend
        formatValue={(value) => compact.format(value)}
        formatTooltipValue={formatMoney}
        formatLabel={(label) =>
          granularity === 'month'
            ? day(label, { month: 'short', year: '2-digit' })
            : day(label, { day: 'numeric', month: 'short' })
        }
      />
    </DChartFrame>
  );
}
