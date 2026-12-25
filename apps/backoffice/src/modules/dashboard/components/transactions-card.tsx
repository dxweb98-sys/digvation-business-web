import {
  DBadge,
  DCardList,
  DChartFrame,
  DListRow,
  DNumberTicker,
  type BadgeVariant,
} from '@digvation/ui';
import { ReceiptText } from 'lucide-react';

import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { useDashboardI18n } from '../dashboard-i18n';
import type { DashboardRow } from '../dashboard.types';
import { CardEmpty } from './card-empty';
import { useSeeAllLink } from './dashboard-card-header';

/**
 * The dashboard names a Sale's lifecycle in one plain word: open, completed or cancelled. A
 * Sale reversed after completion reads as cancelled here; Transaction History keeps the detail.
 * Cancelled says nothing about a refund.
 */
function saleStatusBadge(row: DashboardRow): { key: string; variant: BadgeVariant } | null {
  if (row.saleStatus === 'VOIDED' || (row.saleStatus === 'FINALIZED' && row.reversed === 'YES'))
    return { key: 'VOIDED', variant: 'danger' };
  if (row.saleStatus === 'FINALIZED') return { key: 'FINALIZED', variant: 'success' };
  if (row.saleStatus === 'OPEN') return { key: 'OPEN', variant: 'info' };
  return null;
}

export function TransactionsCard({
  title,
  periodLabel,
  total,
  transactions,
  emptyMessage,
  formatDateTime,
  formatMoney,
  seeAllHref,
  loading = false,
}: {
  title: string;
  periodLabel: string;
  total: number;
  transactions: readonly DashboardRow[];
  emptyMessage: string;
  formatDateTime(value: DashboardRow[string] | undefined): string;
  formatMoney(value: DashboardRow[string] | undefined): string;
  seeAllHref?: string | undefined;
  loading?: boolean;
}) {
  const { copy } = useBackofficeLocalization();
  const { locale, text } = useDashboardI18n();
  const integer = new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-US');
  const seeAll = useSeeAllLink(seeAllHref);

  return (
    <DChartFrame
      // Rows fade in without sliding: a slide overflows the list for a moment and flashes the scroll hint.
      className="h-full [&_.ds-row-in]:[animation-name:ds-chart-fade]!"
      title={title}
      period={`${integer.format(total)} ${text('transactions').toLowerCase()} · ${periodLabel}`}
      action={seeAll}
      loading={loading}
      skeleton="list"
    >
      {transactions.length === 0 ? (
        <CardEmpty>{emptyMessage}</CardEmpty>
      ) : (
        <DCardList aria-label={title} maxHeight={253}>
          {transactions.map((transaction, index) => {
            const number = String(transaction.saleNumber ?? transaction.invoiceNumber ?? '-');
            const status = saleStatusBadge(transaction);
            return (
              <DListRow
                key={String(transaction.saleNumber ?? transaction.invoiceNumber ?? index)}
                className={`ds-row-in [--i:${index}]`}
                icon={<ReceiptText />}
                title={number}
                detail={formatDateTime(transaction.occurredAt)}
                value={
                  <span className="flex flex-col items-end gap-1">
                    {status ? (
                      <DBadge
                        variant={status.variant}
                        tone="soft"
                        dot
                        className="px-1.5 py-0 text-[10px] leading-4"
                      >
                        {copy(status.key)}
                      </DBadge>
                    ) : null}
                    <DNumberTicker
                      value={Number(transaction.total) || 0}
                      format={(amount) => formatMoney(amount)}
                    />
                  </span>
                }
              />
            );
          })}
        </DCardList>
      )}
    </DChartFrame>
  );
}
