import { DChartFrame, DGaugeChart, DNumberTicker } from '@digvation/ui';

import { useDashboardI18n } from '../dashboard-i18n';
import { useSeeAllLink } from './dashboard-card-header';

export function TransactionCompletionCard({
  finalized,
  total,
  voided,
  subtitle,
  seeAllHref,
  loading = false,
}: {
  finalized: number;
  total: number;
  voided: number;
  subtitle: string;
  seeAllHref?: string | undefined;
  loading?: boolean;
}) {
  const { locale, text } = useDashboardI18n();
  const seeAll = useSeeAllLink(seeAllHref);
  const pending = Math.max(0, total - finalized - voided);
  const integer = (value: number) =>
    new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US').format(value);

  return (
    <DChartFrame
      className="h-full"
      title={text('transactionCompletion')}
      period={subtitle}
      action={seeAll}
      loading={loading}
      skeleton="gauge"
    >
      <div className="flex flex-1 items-center justify-center py-2">
        <DGaugeChart
          animate
          size={300}
          value={finalized}
          max={Math.max(total, 1)}
          aria-label={`${integer(finalized)} / ${integer(total)} ${text('finalizedOf')}`}
          caption={
            <>
              <DNumberTicker value={finalized} format={integer} /> / {integer(total)}{' '}
              {text('finalizedOf')}
            </>
          }
        />
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 border-t border-(--color-border) pt-4 text-center text-xs text-(--color-text-muted)">
        {[
          [text('finalized'), finalized],
          [text('inProgress'), pending],
          [text('voided'), voided],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <dt>{label}</dt>
            <dd className="m-0 mt-1 text-base font-semibold text-(--color-text)">
              <DNumberTicker value={Number(value)} format={integer} />
            </dd>
          </div>
        ))}
      </dl>
    </DChartFrame>
  );
}
