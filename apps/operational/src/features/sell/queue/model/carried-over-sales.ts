import type { OperationalQueuePage } from '../../transaction/api/operational-projection-client';
import type {
  QueueSale,
  Sale,
  SalePaymentState,
} from '../../transaction/model/cashier-transaction.types';

/**
 * Business days after which Runtime voids an unpaid unfinished Sale and flags a paid one. Runtime
 * owns the rule and the dates; this only decides which label the queue card shows.
 */
const UNFINISHED_SALE_DAYS = 7;

/**
 * An unfinished Sale from an earlier business date, as Runtime marks it. An older Runtime without
 * these fields leaves every entry in today's list.
 */
export function isCarriedOverSale(sale: QueueSale): sale is Sale {
  return sale.status === 'OPEN' && 'carriedOver' in sale && sale.carriedOver === true;
}

/** Splits one queue tab into earlier-day Sales (oldest first) and today's entries (order kept). */
export function splitCarriedOver<T extends QueueSale>(list: readonly T[]) {
  const carriedOver = list
    .filter((sale): sale is T & Sale => isCarriedOverSale(sale))
    .sort(
      (a, b) =>
        (a.businessDate ?? '').localeCompare(b.businessDate ?? '') ||
        a.createdAt.localeCompare(b.createdAt),
    );
  const today = list.filter((sale) => !isCarriedOverSale(sale));
  return { carriedOver, today };
}

/**
 * Unfinished earlier-day Sales at the location that Runtime counted but did not return (it returns
 * a bounded first page and offers no further paging for them).
 */
export function carriedOverRemainder(
  queue: OperationalQueuePage | undefined,
  locationId: string,
): number {
  const total = queue?.unfinishedCarryOverTotals?.[locationId] ?? 0;
  if (!total) return 0;
  const shown = (queue?.items ?? []).filter(
    (sale) =>
      sale.sellingLocationId === locationId &&
      isCarriedOverSale(sale) &&
      (sale.operationalState === 'QUEUED' || sale.operationalState === 'IN_PROGRESS'),
  ).length;
  return Math.max(0, total - shown);
}

export const salePaymentStateLabel: Record<SalePaymentState, string> = {
  PAID: 'Already paid',
  PARTIALLY_PAID: 'Paid in part',
  PAYMENT_PENDING: 'Awaiting payment',
  UNPAID: 'Not paid yet',
};

/** What the card of a carried-over Sale says, from Runtime's facts only. */
export function carriedOverNotice(sale: Sale) {
  const ageDays = sale.ageDays ?? 0;
  const paymentState = sale.paymentState ?? null;
  const unpaid = paymentState === 'UNPAID';
  return {
    ageDays,
    paymentLabel: paymentState ? salePaymentStateLabel[paymentState] : null,
    autoVoidOn: unpaid ? (sale.autoVoidOn ?? null) : null,
    /** The last business day before Runtime voids it. */
    autoVoidLastDay: unpaid && Boolean(sale.autoVoidOn) && ageDays >= UNFINISHED_SALE_DAYS - 1,
    overdue: paymentState !== null && !unpaid && ageDays >= UNFINISHED_SALE_DAYS,
  };
}
