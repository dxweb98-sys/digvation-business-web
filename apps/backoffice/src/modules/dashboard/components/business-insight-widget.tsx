import { DChartFrame, DFindingList, type FindingItem } from '@digvation/ui';

import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { useDashboardI18n } from '../dashboard-i18n';
import type { DashboardDataset } from '../dashboard.types';
import { CardEmpty } from './card-empty';
import { useSeeAllLink } from './dashboard-card-header';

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
  loading = false,
}: {
  current: DashboardDataset | undefined;
  previous: DashboardDataset | undefined;
  currency?: string;
  formatMoney(value: string, currency: string): string;
  seeAllHref?: string | undefined;
  loading?: boolean;
}) {
  const { copy } = useBackofficeLocalization();
  const seeAll = useSeeAllLink(seeAllHref);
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

  const tone = (value: number | null): 'positive' | 'negative' | 'neutral' =>
    value === null || Math.abs(value) < 0.05 ? 'neutral' : value > 0 ? 'positive' : 'negative';

  const insights: FindingItem[] = [
    { id: 'revenue', text: revenueInsight, tone: tone(revenueChange) },
    { id: 'transactions', text: transactionInsight, tone: tone(transactionChange) },
    ...(transactions > 0
      ? [
          {
            id: 'average',
            text: `${text('averageTransactionValue')} ${locale === 'id' ? 'adalah' : 'is'} ${formatMoney(String(average), currency)}.`,
            tone: 'neutral' as const,
          },
        ]
      : []),
    ...(dominantPayment
      ? [
          {
            id: 'payment',
            text: `${copy(dominantPayment.label)} ${text('leadingPayment')}`,
            tone: 'neutral' as const,
          },
        ]
      : []),
  ];

  return (
    <DChartFrame
      className="h-full"
      title={text('businessInsight')}
      period={hasBase ? text('insightComparison') : undefined}
      action={seeAll}
      loading={loading}
      skeleton="insight"
    >
      {revenue === 0 && transactions === 0 ? (
        <CardEmpty>{text('noSummary')}</CardEmpty>
      ) : (
        <div className="flex flex-col gap-4">
          <DFindingList aria-label={text('businessInsight')} items={insights} />
          <p className="m-0 text-xs text-(--color-text-muted)">{text('insightSource')}</p>
        </div>
      )}
    </DChartFrame>
  );
}
