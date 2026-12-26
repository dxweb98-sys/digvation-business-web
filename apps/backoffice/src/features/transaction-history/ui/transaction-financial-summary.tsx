import type { Sale } from '../api/transaction-history-api';
import type { DiscountBreakdown } from '../model/transaction-adjustments';
import { toMoneyUnits, fromMoneyUnits } from '../model/transaction-payment-composition';

/** Authoritative Runtime totals; nothing here is recalculated. */
export function TransactionFinancialSummary({
  sale,
  copy,
  formatMoney,
  formatQuantity = (value) => value,
  breakdown,
}: {
  sale: Sale;
  copy: (value: string) => string;
  formatMoney: (amount: string, currency: string) => string;
  formatQuantity?: (value: string) => string;
  /** Explains the discount rows from captured adjustments; used only when it matches the Sale. */
  breakdown?: DiscountBreakdown;
}) {
  const loyaltyLabel = sale.loyaltyRedemption
    ? `${copy('Loyalty redemption')} (${formatQuantity(sale.loyaltyRedemption.points)} ${copy('points')})`
    : null;
  const money = (amount: string) => `−${formatMoney(amount, sale.currency)}`;
  const hasDiscount = /[1-9]/.test(sale.discountAmount);
  // Item discounts are one row; whole-transaction and category ones keep their own names.
  const explained = Boolean(breakdown?.reconciles && breakdown.entries.length);
  const itemEntries = explained
    ? breakdown!.entries.filter(({ adjustment }) => adjustment.scope === 'ITEM')
    : [];
  const otherEntries = explained
    ? breakdown!.entries.filter(({ adjustment }) => adjustment.scope !== 'ITEM')
    : [];
  const itemTotal = fromMoneyUnits(
    itemEntries.reduce((sum, { adjustment }) => sum + toMoneyUnits(adjustment.actualAmount), 0n),
  );

  return (
    <section aria-label={copy('Charges')}>
      <h3 className="border-b border-[var(--color-border)] px-4 pb-3 pt-4 text-sm font-bold text-[var(--color-text)]">
        {copy('Charges')}
      </h3>
      <dl className="pt-2 text-sm">
        <FinancialRow
          label={copy('Subtotal')}
          value={formatMoney(sale.grossAmount, sale.currency)}
        />
        {explained ? (
          <>
            {itemEntries.length ? (
              <FinancialRow label={copy('Item discount')} value={money(itemTotal)} negative />
            ) : null}
            {otherEntries.map(({ adjustment }) => (
              <FinancialRow
                key={adjustment.id}
                label={adjustment.label}
                value={money(adjustment.actualAmount)}
                negative
              />
            ))}
          </>
        ) : (
          <FinancialRow
            label={copy('Discount')}
            value={
              hasDiscount
                ? money(sale.discountAmount)
                : formatMoney(sale.discountAmount, sale.currency)
            }
            negative={hasDiscount}
          />
        )}
        {loyaltyLabel ? (
          <FinancialRow
            label={loyaltyLabel}
            value={money(sale.loyaltyRedemption!.amount)}
            negative
          />
        ) : null}
        <FinancialRow label={copy('Tax')} value={formatMoney(sale.taxAmount, sale.currency)} />
        <div className="mt-1 flex items-center justify-between gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 font-bold text-[var(--color-text)]">
          <dt>{copy('Total')}</dt>
          <dd className="tabular-nums">{formatMoney(sale.totalAmount, sale.currency)}</dd>
        </div>
      </dl>
    </section>
  );
}

function FinancialRow({
  label,
  value,
  negative = false,
}: {
  label: string;
  value: string;
  negative?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-1">
      <dt className="text-[var(--color-text-muted)]">{label}</dt>
      <dd
        className={
          negative
            ? 'font-medium tabular-nums text-[var(--color-danger)]'
            : 'font-medium tabular-nums'
        }
      >
        {value}
      </dd>
    </div>
  );
}
