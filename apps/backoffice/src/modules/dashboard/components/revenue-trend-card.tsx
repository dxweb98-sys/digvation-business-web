import {
  DCard,
  DChartFrame,
  DLineChart,
  type ChartCompare,
  type ChartGranularity,
} from '@digvation/ui';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useDashboardI18n } from '../dashboard-i18n';
import type { RevenueTrend } from '../dashboard.types';
import { trendHasRevenue, trendRows, trendSeries, trendSummary } from '../revenue-trend.model';

export function RevenueTrendCard({
  trend,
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
  const intl = locale === 'id' ? 'id-ID' : 'en-US';
  const day = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intl, { timeZone: 'UTC', ...options }).format(
      new Date(`${value}T00:00:00Z`),
    );
  const period = trend
    ? `${day(trend.period.dateFrom, { day: 'numeric', month: 'short' })} – ${day(trend.period.dateTo, { day: 'numeric', month: 'short', year: 'numeric' })}`
    : undefined;
  const compact = new Intl.NumberFormat(intl, { notation: 'compact', maximumFractionDigits: 1 });
  const [showData, setShowData] = useState(false);
  const [allRows, setAllRows] = useState(false);
  const summary = trendSummary(trend);
  const rows = trendRows(trend);
  const compared = compare !== 'none';
  const bucketLabel = (start: string, end: string) =>
    granularity === 'month'
      ? day(start, { month: 'long', year: 'numeric' })
      : granularity === 'week'
        ? `${day(start, { day: 'numeric', month: 'short' })} – ${day(end, { day: 'numeric', month: 'short' })}`
        : day(start, { weekday: 'long', day: 'numeric', month: 'short' });
  const canShowData = trendHasRevenue(trend) && !failed;
  const unitKey =
    granularity === 'month' ? 'monthsUnit' : granularity === 'week' ? 'weeksUnit' : 'daysUnit';
  const dataTitleKey =
    granularity === 'month'
      ? 'dataPerMonth'
      : granularity === 'week'
        ? 'dataPerWeek'
        : 'dataPerDay';
  const comparedPeriod = trend?.comparisonPeriod
    ? `${day(trend.comparisonPeriod.dateFrom, { day: 'numeric', month: 'short' })} – ${day(trend.comparisonPeriod.dateTo, { day: 'numeric', month: 'short' })}`
    : undefined;
  const shownRows = allRows ? rows : rows.slice(0, 5);
  const bestKey =
    granularity === 'month' ? 'bestMonth' : granularity === 'week' ? 'bestWeek' : 'bestDay';

  if (showData && canShowData) {
    return (
      <DCard
        variant="elevated"
        className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[0_16px_40px_-34px_var(--color-text)]"
      >
        <div className="-mx-5 flex items-start gap-3 border-b border-(--color-border) px-5 pb-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold leading-5 tracking-tight text-(--color-text)">
              {text(dataTitleKey)}
            </h2>
            <p className="mt-1 text-xs leading-4 text-(--color-text-muted)">
              {period}
              {compared && comparedPeriod ? ` · ${text('comparedWith')} ${comparedPeriod}` : ''}
            </p>
          </div>
          <button
            type="button"
            aria-expanded={true}
            onClick={() => {
              setShowData(false);
              setAllRows(false);
            }}
            className="shrink-0 text-xs font-semibold text-(--color-brand) hover:underline"
          >
            {text('hideData')}
          </button>
        </div>
        <div className="mt-1 max-h-96 overflow-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="sticky top-0 bg-(--color-surface) text-(--color-text-muted)">
              <tr>
                <th scope="col" className="py-3 pr-3 font-medium">
                  {text('dateColumn')}
                </th>
                <th scope="col" className="px-3 py-3 text-right font-medium">
                  {text('revenue')}
                </th>
                {compared ? (
                  <>
                    <th scope="col" className="px-3 py-3 text-right font-medium">
                      {text('previousPeriod')}
                    </th>
                    <th scope="col" className="py-3 pl-3 text-right font-medium">
                      {text('differenceColumn')}
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {shownRows.map((row) => (
                <tr key={row.start} className="border-t border-(--color-border)">
                  <th scope="row" className="py-3 pr-3 font-semibold text-(--color-text)">
                    {bucketLabel(row.start, row.end)}
                  </th>
                  <td className="px-3 py-3 text-right text-(--color-text)">
                    {formatMoney(row.current)}
                  </td>
                  {compared ? (
                    <>
                      <td className="px-3 py-3 text-right text-(--color-text-muted)">
                        {row.previous === null ? '—' : formatMoney(row.previous)}
                      </td>
                      <td
                        className={`py-3 pl-3 text-right font-semibold ${
                          row.change === null || row.change === 0
                            ? 'text-(--color-text-muted)'
                            : row.change > 0
                              ? 'text-emerald-600'
                              : 'text-red-600'
                        }`}
                      >
                        {row.change === null
                          ? '—'
                          : `${row.change > 0 ? '▲' : row.change < 0 ? '▼' : ''} ${Math.abs(row.change).toFixed(0)}%`}
                      </td>
                    </>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 5 ? (
          <div className="mt-2 border-t border-(--color-border) pt-3">
            <button
              type="button"
              onClick={() => setAllRows((open) => !open)}
              className="text-xs font-semibold text-(--color-brand) hover:underline"
            >
              {allRows ? text('showLess') : `${text('seeAll')} ${rows.length} ${text(unitKey)}`}
            </button>
          </div>
        ) : null}
      </DCard>
    );
  }

  return (
    <DCard
      variant="elevated"
      className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[0_16px_40px_-34px_var(--color-text)]"
    >
      <DChartFrame
        title={text('revenueTrend')}
        period={period}
        granularity={granularity}
        onGranularityChange={onGranularityChange}
        loading={loading}
        skeleton="trend"
        error={failed ? text('revenueTrendError') : undefined}
        empty={trendHasRevenue(trend) ? undefined : text('noActivity')}
        action={
          seeAllHref ? (
            <Link
              to={seeAllHref}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-(--color-brand) transition-colors hover:bg-(--color-accent-sky)"
            >
              {text('seeAll')}
              <ArrowUpRight aria-hidden="true" className="size-3" />
            </Link>
          ) : undefined
        }
      >
        <div className="mb-4 grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-6 rounded-[10px] bg-(--color-surface-muted) px-5 py-3.5">
          <div>
            <p className="text-xs text-(--color-text-muted)">{text('averagePerDay')}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-(--color-text)">
              {formatMoney(summary.averagePerDay)}
            </p>
          </div>
          <span aria-hidden="true" className="h-11 w-px bg-(--color-border)" />
          <div>
            <p className="text-xs text-(--color-text-muted)">{text(bestKey)}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-(--color-text)">
              {summary.best ? formatMoney(summary.best.value) : '—'}
            </p>
            {summary.best ? (
              <p className="text-xs text-(--color-text-muted)">
                {bucketLabel(
                  summary.best.start,
                  trend?.points.find((point) => point.start === summary.best?.start)?.end ??
                    summary.best.start,
                )}
              </p>
            ) : null}
          </div>
        </div>
        <DLineChart
          aria-label={text('revenueTrend')}
          series={trendSeries(trend, compare, {
            current: text('thisPeriod'),
            previous: text('previousPeriod'),
          })}
          compare={compare}
          onCompareChange={onCompareChange}
          formatValue={(value) => compact.format(value)}
          formatTooltipValue={formatMoney}
          formatLabel={(label) =>
            granularity === 'month'
              ? day(label, { month: 'short', year: '2-digit' })
              : day(label, { day: 'numeric', month: 'short' })
          }
        />
      </DChartFrame>
      {canShowData ? (
        <div className="mt-3 border-t border-(--color-border) pt-3">
          <button
            type="button"
            aria-expanded={false}
            onClick={() => setShowData(true)}
            className="flex w-full items-center justify-between text-xs font-semibold text-(--color-brand) hover:underline"
          >
            {text('showData')}
            <ChevronDown aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}
    </DCard>
  );
}
