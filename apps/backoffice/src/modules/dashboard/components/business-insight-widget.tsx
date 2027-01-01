import { DCard } from '@digvation/ui';

import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { useDashboardI18n } from '../dashboard-i18n';
import type { DashboardDataset } from '../dashboard.types';
import { DashboardCardHeader } from './dashboard-card-header';

function numeric(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function BusinessInsightWidget({
  current,
  previous,
  currency = 'IDR',
  formatMoney,
  seeAllHref,
}: {
  current: DashboardDataset | undefined;
  previous: DashboardDataset | undefined;
  currency?: string;
  formatMoney(value: string, currency: string): string;
  seeAllHref?: string | undefined;
}) {
  const { copy } = useBackofficeLocalization();
  const { locale, text } = useDashboardI18n();
  const revenue = numeric(current?.summary.finalRevenue);
  const transactions = numeric(current?.summary.transactionCount);
  const average = numeric(current?.summary.averageTransactionValue);
  const previousRevenue = numeric(previous?.summary.finalRevenue);
  const previousTransactions = numeric(previous?.summary.transactionCount);
  const hasBase = previous !== undefined;
  const revenueChange = hasBase ? change(revenue, previousRevenue) : null;
  const transactionChange = hasBase ? change(transactions, previousTransactions) : null;
  const paymentPoints = [
    ...(current?.analytics.breakdowns?.paymentMethod ?? current?.analytics.breakdown ?? []),
  ];
  paymentPoints.sort((a, b) => numeric(b.value) - numeric(a.value));
  const dominantPayment = paymentPoints[0];
  const integer = new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US');

  const revenueInsight =
    revenueChange === null
      ? revenue > 0
        ? hasBase
          ? locale === 'id'
            ? `Pendapatan mencapai ${formatMoney(String(revenue), currency)} tanpa pembanding pada periode sebelumnya.`
            : `Revenue reached ${formatMoney(String(revenue), currency)} with no comparable revenue in the previous period.`
          : locale === 'id'
            ? `Pendapatan mencapai ${formatMoney(String(revenue), currency)}.`
            : `Revenue reached ${formatMoney(String(revenue), currency)}.`
        : text('noRevenueMonth')
      : `${revenueChange >= 0 ? text('revenueHigher') : text('revenueLower')} ${Math.abs(revenueChange).toFixed(1)}% ${text('previousMonthSuffix')}`;

  const transactionInsight =
    transactionChange === null
      ? transactions > 0
        ? hasBase
          ? locale === 'id'
            ? `${integer.format(transactions)} transaksi tercatat, sementara periode sebelumnya belum memiliki transaksi.`
            : `${integer.format(transactions)} transactions were recorded while the previous period had none.`
          : locale === 'id'
            ? `${integer.format(transactions)} transaksi tercatat.`
            : `${integer.format(transactions)} transactions were recorded.`
        : text('noTransactionsMonth')
      : `${transactionChange >= 0 ? text('transactionHigher') : text('transactionLower')} ${Math.abs(transactionChange).toFixed(1)}% ${text('previousMonthSuffix')}`;

  const insights = [
    revenueInsight,
    transactionInsight,
    transactions > 0
      ? `${text('averageTransactionValue')} ${locale === 'id' ? 'adalah' : 'is'} ${formatMoney(String(average), currency)}.`
      : null,
    dominantPayment ? `${copy(dominantPayment.label)} ${text('leadingPayment')}` : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <DCard
      variant="elevated"
      className="h-full rounded-(--radius-card) border border-(--color-border) bg-(--color-surface) p-5 shadow-[0_16px_40px_-34px_var(--color-text)]"
    >
      <DashboardCardHeader
        title={text('businessInsight')}
        subtitle={hasBase ? text('insightComparison') : undefined}
        actionHref={seeAllHref}
      />

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {insights.map((insight) => (
          <div
            key={insight}
            className="rounded-xl bg-(--color-surface-muted) px-3 py-3 text-xs leading-5 text-(--color-text-muted)"
          >
            {insight}
          </div>
        ))}
      </div>

      <p className="mt-4 text-[10px] leading-4 text-(--color-text-muted)">
        {text('insightSource')}
      </p>
    </DCard>
  );
}
