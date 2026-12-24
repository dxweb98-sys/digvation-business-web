import { DSkeleton } from '@digvation/ui';
import { PackageCheck, PackageX, TrendingDown, Wallet } from 'lucide-react';

import type { CountSummary, HistorySummary } from '../api/stock-ledger-api';
import type { PurchaseOrderSummary } from '../api/purchase-order-api';
import { compactMoney, SummaryCards, SummaryKpi } from './summary-cards';
import { useStockScreen } from './stock-ui';

function Loading({ count }: { count: 2 | 3 | 4 }) {
  return (
    <SummaryCards columns={count}>
      {Array.from({ length: count }, (_, i) => (
        <DSkeleton key={i} height={84} />
      ))}
    </SummaryCards>
  );
}

/** Cards above Riwayat: the last 30 days; money cards give way to counts without cost access. */
export function HistorySummaryCards({
  summary,
  loading,
}: {
  summary: HistorySummary | undefined;
  loading: boolean;
}) {
  const { copy, locale, canReadCost, money } = useStockScreen();
  if (loading) return <Loading count={4} />;
  if (!summary) return null;
  const others = summary.documents - summary.receipts;
  const differences = summary.adjustments + summary.counts;
  const adjustment = summary.adjustmentValue ?? '0';
  return (
    <SummaryCards columns={4}>
      <SummaryKpi
        icon={<PackageCheck className="size-5" />}
        tone="brand"
        label={copy('Documents · {days} days', { days: String(summary.days) })}
        value={String(summary.documents)}
        note={copy('{received} goods received, {others} others', {
          received: String(summary.receipts),
          others: String(others),
        })}
      />
      <SummaryKpi
        icon={<TrendingDown className="size-5" />}
        tone="warning"
        label={copy('Waiting for price')}
        value={String(summary.waitingForPrice)}
        note={summary.waitingForPrice ? copy('Price not filled in') : undefined}
        noteTone="warning"
      />
      {canReadCost ? (
        <>
          <SummaryKpi
            icon={<PackageX className="size-5" />}
            tone="danger"
            label={copy('Adjustment value')}
            value={compactMoney(adjustment, money, locale)}
            note={copy('From {count} documents', { count: String(summary.adjustments) })}
            noteTone={adjustment.startsWith('-') ? 'danger' : undefined}
          />
          <SummaryKpi
            icon={<Wallet className="size-5" />}
            tone="success"
            label={copy('Goods received value')}
            value={compactMoney(summary.receiptValue ?? '0', money, locale)}
            note={copy('Completed documents')}
          />
        </>
      ) : (
        <>
          <SummaryKpi
            icon={<PackageX className="size-5" />}
            tone="danger"
            label={copy('Stock differences')}
            value={String(differences)}
            note={copy('Counts and adjustments')}
          />
          <SummaryKpi
            icon={<Wallet className="size-5" />}
            tone="success"
            label={copy('Goods received')}
            value={String(summary.receipts)}
            note={copy('Last {days} days', { days: String(summary.days) })}
          />
        </>
      )}
    </SummaryCards>
  );
}

/** Cards above Hitung stok. */
export function CountSummaryCards({
  summary,
  loading,
}: {
  summary: CountSummary | undefined;
  loading: boolean;
}) {
  const { copy, locale, canReadCost, money, formatDateOnly } = useStockScreen();
  if (loading) return <Loading count={3} />;
  if (!summary) return null;
  const last = summary.last;
  const scope = last?.allItems ? copy('All items') : (last?.categoryNames.join(', ') ?? '');
  return (
    <SummaryCards columns={3}>
      <SummaryKpi
        icon={<PackageCheck className="size-5" />}
        tone="brand"
        label={copy('In progress')}
        value={String(summary.inProgress)}
        note={copy('Counting and reviewing')}
      />
      <SummaryKpi
        icon={<TrendingDown className="size-5" />}
        tone="warning"
        label={copy('Needs review')}
        value={String(summary.reviewing)}
        note={summary.reviewing ? copy('Differences not posted yet') : undefined}
        noteTone="warning"
      />
      {canReadCost && last && last.varianceValue != null ? (
        <SummaryKpi
          icon={<PackageX className="size-5" />}
          tone="danger"
          label={copy('Last count difference')}
          value={compactMoney(last.varianceValue, money, locale)}
          note={copy('{number} · {count} items differ', {
            number: last.number,
            count: String(last.differingLines),
          })}
          noteTone={last.varianceValue.startsWith('-') ? 'danger' : undefined}
        />
      ) : (
        <SummaryKpi
          icon={<Wallet className="size-5" />}
          tone="success"
          label={copy('Last posted')}
          value={last?.postedAt ? formatDateOnly(last.postedAt.slice(0, 10)) : '—'}
          note={last ? scope : undefined}
        />
      )}
    </SummaryCards>
  );
}

/** Cards above Pesanan pembelian; money cards give way to counts without cost access. */
export function PurchaseOrderSummaryCards({
  summary,
  loading,
}: {
  summary: PurchaseOrderSummary | undefined;
  loading: boolean;
}) {
  const { copy, locale, canReadCost, money } = useStockScreen();
  if (loading) return <Loading count={4} />;
  if (!summary) return null;
  return (
    <SummaryCards columns={4}>
      <SummaryKpi
        icon={<PackageCheck className="size-5" />}
        tone="brand"
        label={copy('Draft')}
        value={String(summary.draft)}
        note={copy('Not sent to supplier')}
      />
      <SummaryKpi
        icon={<TrendingDown className="size-5" />}
        tone="warning"
        label={copy('Waiting for goods')}
        value={String(summary.waiting)}
        note={summary.partiallyReceived ? copy('Not complete yet') : undefined}
        noteTone="warning"
      />
      {canReadCost ? (
        <>
          <SummaryKpi
            icon={<PackageX className="size-5" />}
            tone="danger"
            label={copy('Value still to arrive')}
            value={compactMoney(summary.outstandingValue ?? '0', money, locale)}
            note={copy('Left from {count} orders', { count: String(summary.waiting) })}
          />
          <SummaryKpi
            icon={<Wallet className="size-5" />}
            tone="success"
            label={copy('Received this month')}
            value={
              summary.receivedThisMonthValue == null
                ? '—'
                : compactMoney(summary.receivedThisMonthValue, money, locale)
            }
            note={copy('{count} deliveries', { count: String(summary.receivedThisMonth) })}
          />
        </>
      ) : (
        <>
          <SummaryKpi
            icon={<PackageX className="size-5" />}
            tone="danger"
            label={copy('Partly received')}
            value={String(summary.partiallyReceived)}
            note={copy('Waiting for the rest')}
          />
          <SummaryKpi
            icon={<Wallet className="size-5" />}
            tone="success"
            label={copy('Received this month')}
            value={String(summary.receivedThisMonth)}
            note={copy('Deliveries')}
          />
        </>
      )}
    </SummaryCards>
  );
}
