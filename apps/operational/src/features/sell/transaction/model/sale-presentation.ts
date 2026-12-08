import { createDecimal } from '@digvation/pos-money';
import { isCorrectionLeg, paymentKind } from './payment-kind';

import type {
  Employee,
  Payment,
  Sale,
  SaleAdjustment,
  SaleLine,
  TaxTreatment,
} from './cashier-transaction.types';

export interface DiscountPresentationRow {
  id: string;
  source: SaleAdjustment['source'];
  scope: SaleAdjustment['scope'];
  saleLineId: string | null;
  label: string;
  amount: string;
  percentage: string | null;
  /** Recorded reason of a manual discount; never used as its title. */
  reason: string | null;
  /**
   * Stable historical identity of what was applied. A Promotion is identified by the Promotion
   * and its snapshotted terms, never by its label, so two unrelated promotions that share a name
   * are never merged. Every other adjustment is its own identity.
   */
  identity: string;
  promotionEffectiveFrom?: string | null;
  promotionEffectiveUntil?: string | null;
}

/** Facts explaining one applied discount, taken from the Sale's own adjustment snapshot. */
export interface DiscountDetails {
  source: SaleAdjustment['source'];
  scope: SaleAdjustment['scope'] | null;
  /** Promotion name, or null for a manual discount. */
  name: string | null;
  percentage: string | null;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  reason: string | null;
}

/**
 * One row per applied Promotion or discount for the Sale summary. Rows with the same identity are
 * one row whose amount is the sum of their own authoritative amounts; nothing is recalculated.
 */
export function aggregateDiscountRows(
  rows: readonly DiscountPresentationRow[],
): DiscountPresentationRow[] {
  const merged = new Map<string, DiscountPresentationRow>();
  for (const row of rows) {
    const existing = merged.get(row.identity);
    if (!existing) {
      merged.set(row.identity, { ...row });
      continue;
    }
    merged.set(row.identity, {
      ...existing,
      amount: createDecimal(existing.amount).plus(row.amount).toFixed(4),
      // The merged row spans several lines, so it belongs to none of them.
      saleLineId: existing.saleLineId === row.saleLineId ? existing.saleLineId : null,
    });
  }
  return [...merged.values()];
}

/** Title and optional supporting note shown for one discount, identical on every surface. */
export interface DiscountPresentationText {
  title: string;
  note: string | null;
}

function discountTitle(word: string, percentage: string | null): string {
  return percentage ? `${word} (${percentage}%)` : word;
}

function reasonNote(reason: string | null | undefined): string | null {
  const note = reason?.trim();
  return note ? note : null;
}

/**
 * A manual discount is titled by what it is ("Diskon (10%)" or "Diskon"); its
 * recorded reason is only supporting text. A promotion keeps its own name.
 */
export function discountPresentation(
  row: Pick<DiscountPresentationRow, 'source' | 'label' | 'percentage' | 'reason'>,
  discountWord: string,
): DiscountPresentationText {
  if (row.source === 'PROMOTION')
    return { title: discountTitle(row.label, row.percentage), note: null };
  return { title: discountTitle(discountWord, row.percentage), note: reasonNote(row.reason) };
}

/** The manual discount set on one sale line, presented like any other manual discount. */
export function lineDiscountPresentation(
  line: Pick<SaleLine, 'discountType' | 'discountValue' | 'discountReason'>,
  discountWord: string,
): DiscountPresentationText {
  return {
    title: discountTitle(discountWord, lineDiscountPercentage(line)),
    note: reasonNote(line.discountReason),
  };
}

type DiscountPresentationSale = Pick<
  Sale,
  | 'adjustments'
  | 'orderDiscountType'
  | 'orderDiscountValue'
  | 'orderDiscountAmount'
  | 'orderDiscountReason'
>;

type TaxPresentationLine = Pick<
  SaleLine,
  'removedAt' | 'itemTaxAmount' | 'itemTaxRate' | 'itemTaxTreatment'
>;

type TaxPresentationSale = Pick<
  Sale,
  'transactionTaxAmount' | 'transactionTaxRate' | 'transactionTaxTreatment'
> & {
  lines: readonly TaxPresentationLine[];
};

function positive(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    return createDecimal(value).greaterThan(0);
  } catch {
    return false;
  }
}

export function percentageFromRate(rate: string | null | undefined): string | null {
  if (!rate) return null;
  try {
    return createDecimal(rate)
      .times(100)
      .toFixed(4)
      .replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
  } catch {
    return null;
  }
}

export function lineBaseUnitPrice(line: Pick<SaleLine, 'effectiveUnitPrice'>): string {
  return line.effectiveUnitPrice;
}

export function lineBaseSubtotal(line: Pick<SaleLine, 'grossAmount'>): string {
  return line.grossAmount;
}

export function lineDiscountPercentage(
  line: Pick<SaleLine, 'discountType' | 'discountValue'>,
): string | null {
  return line.discountType === 'PERCENTAGE' ? percentageFromRate(line.discountValue) : null;
}

/** One discount applied to a sale line, ready to render with its amount. */
export interface LineDiscountRow extends DiscountPresentationText {
  id: string;
  amount: string;
  details: DiscountDetails;
}

/**
 * Discounts on one line from the Runtime adjustments, so a promotion keeps its
 * name and a manual discount reads "Diskon" with its reason as the note.
 */
export function lineDiscountRows(
  sale: Pick<Sale, 'adjustments'>,
  line: Pick<
    SaleLine,
    'id' | 'lineDiscountAmount' | 'discountType' | 'discountValue' | 'discountReason'
  >,
  discountWord: string,
): LineDiscountRow[] {
  const rows = (sale.adjustments ?? [])
    .filter((adjustment) => adjustment.saleLineId === line.id && positive(adjustment.actualAmount))
    .map((adjustment) => ({
      id: adjustment.id,
      amount: adjustment.actualAmount,
      details: {
        source: adjustment.source,
        scope: adjustment.scope,
        name: adjustment.source === 'PROMOTION' ? adjustment.label || 'Promo' : null,
        percentage:
          adjustment.type === 'PERCENTAGE' ? percentageFromRate(adjustment.configuredValue) : null,
        effectiveFrom: adjustment.promotionEffectiveFrom ?? null,
        effectiveUntil: adjustment.promotionEffectiveUntil ?? null,
        reason: adjustment.source === 'MANUAL_DISCOUNT' ? adjustment.reason : null,
      },
      ...discountPresentation(
        {
          source: adjustment.source,
          label: adjustment.label || 'Promo',
          percentage:
            adjustment.type === 'PERCENTAGE'
              ? percentageFromRate(adjustment.configuredValue)
              : null,
          reason: adjustment.source === 'MANUAL_DISCOUNT' ? adjustment.reason : null,
        },
        discountWord,
      ),
    }));
  if (rows.length || !positive(line.lineDiscountAmount)) return rows;
  return [
    {
      id: `${line.id}-discount`,
      amount: line.lineDiscountAmount,
      details: {
        source: 'MANUAL_DISCOUNT' as const,
        scope: 'ITEM' as const,
        name: null,
        percentage: lineDiscountPercentage(line),
        effectiveFrom: null,
        effectiveUntil: null,
        reason: reasonNote(line.discountReason),
      },
      ...lineDiscountPresentation(line, discountWord),
    },
  ];
}

/**
 * Every applied adjustment with a positive Runtime amount, whatever its scope, so the checkout
 * Promo & diskon card lists what is applied. An item-scoped promotion also keeps its marker on
 * the affected line; the card only lists it, and totals stay the Runtime's own.
 */
export function checkoutAdjustmentRows(sale: Pick<Sale, 'adjustments'>): SaleAdjustment[] {
  return (sale.adjustments ?? []).filter((adjustment) => positive(adjustment.actualAmount));
}

/** One adjusted line of a summary entry: the Runtime amount, never a Web sum. */
export interface CheckoutSummaryLine {
  adjustmentId: string;
  scope: SaleAdjustment['scope'];
  itemName: string | null;
  amount: string;
}

export type CheckoutSummaryEntry =
  | {
      kind: 'PROMO_CODE';
      id: string;
      code: string;
      /** Promotion label, or the code itself when no adjustment applies yet. */
      title: string;
      scope: SaleAdjustment['scope'] | null;
      /** Empty when the code is applied but no line qualifies yet. */
      lines: CheckoutSummaryLine[];
    }
  | {
      kind: 'PROMOTION';
      id: string;
      title: string;
      /** True only when no code is applied, so the promotion can only be automatic. */
      automatic: boolean;
      scope: SaleAdjustment['scope'];
      lines: CheckoutSummaryLine[];
    }
  | { kind: 'MANUAL'; id: string; adjustment: SaleAdjustment; itemName: string | null };

/**
 * One entry per promotion or discount for the checkout summary. Promotion adjustments are grouped
 * by promotion. Runtime's promotionMode says which promotion the applied code unlocked: CODE
 * adjustments form the single code entry, AUTOMATIC ones stay their own entries. Without it (an
 * older Runtime), the code is attributed only when at most one promotion applies.
 */
export function checkoutSummaryEntries(
  sale: Pick<Sale, 'adjustments' | 'promotionCode' | 'lines'>,
): CheckoutSummaryEntry[] {
  const itemName = (saleLineId: string | null) =>
    sale.lines.find((line) => line.id === saleLineId)?.itemNameSnapshot ?? null;
  const summaryLine = (adjustment: SaleAdjustment): CheckoutSummaryLine => ({
    adjustmentId: adjustment.id,
    scope: adjustment.scope,
    itemName: itemName(adjustment.saleLineId),
    amount: adjustment.actualAmount,
  });
  const rows = checkoutAdjustmentRows(sale);
  const promotions = new Map<string, SaleAdjustment[]>();
  for (const adjustment of rows) {
    if (adjustment.source !== 'PROMOTION') continue;
    const key = adjustment.promotionId ?? adjustment.id;
    promotions.set(key, [...(promotions.get(key) ?? []), adjustment]);
  }
  const groups = [...promotions.values()];
  const code = sale.promotionCode || null;
  const entries: CheckoutSummaryEntry[] = [];
  const codeEntry = (group: readonly SaleAdjustment[]) => {
    if (!code) return;
    entries.push({
      kind: 'PROMO_CODE',
      id: `code:${code}`,
      code,
      title: group[0]?.label || code,
      scope: group[0]?.scope ?? null,
      lines: group.map(summaryLine),
    });
  };
  const promotionEntry = (group: readonly SaleAdjustment[], automatic: boolean) => {
    const first = group[0]!;
    entries.push({
      kind: 'PROMOTION',
      id: `promotion:${first.promotionId ?? first.id}`,
      title: first.label || 'Promo',
      automatic,
      scope: first.scope,
      lines: group.map(summaryLine),
    });
  };
  const modeKnown = groups.length > 0 && groups.every((group) => group[0]!.promotionMode != null);
  if (modeKnown) {
    const codeGroups = groups.filter((group) => group[0]!.promotionMode === 'CODE');
    const codeAdjustments = codeGroups.flat();
    if (code) codeEntry(codeAdjustments);
    else for (const group of codeGroups) promotionEntry(group, false);
    for (const group of groups)
      if (group[0]!.promotionMode === 'AUTOMATIC') promotionEntry(group, true);
  } else if (code && groups.length <= 1) {
    codeEntry(groups[0] ?? []);
  } else {
    for (const group of groups) promotionEntry(group, !code);
  }
  for (const adjustment of rows) {
    if (adjustment.source !== 'MANUAL_DISCOUNT') continue;
    entries.push({
      kind: 'MANUAL',
      id: adjustment.id,
      adjustment,
      itemName: itemName(adjustment.saleLineId),
    });
  }
  return entries;
}
export function saleDiscountRows(sale: DiscountPresentationSale): DiscountPresentationRow[] {
  const rows = (sale.adjustments ?? [])
    .filter((adjustment) => positive(adjustment.actualAmount))
    .map((adjustment) => ({
      id: adjustment.id,
      source: adjustment.source,
      scope: adjustment.scope,
      saleLineId: adjustment.saleLineId,
      label:
        adjustment.source === 'PROMOTION'
          ? adjustment.label || 'Promo'
          : adjustment.label || 'Diskon manual',
      amount: adjustment.actualAmount,
      percentage:
        adjustment.type === 'PERCENTAGE' ? percentageFromRate(adjustment.configuredValue) : null,
      reason: adjustment.source === 'MANUAL_DISCOUNT' ? adjustment.reason : null,
      identity:
        adjustment.source === 'PROMOTION' && adjustment.promotionId
          ? `PROMOTION:${adjustment.promotionId}:${adjustment.type}:${adjustment.configuredValue}`
          : `ADJUSTMENT:${adjustment.id}`,
      promotionEffectiveFrom: adjustment.promotionEffectiveFrom ?? null,
      promotionEffectiveUntil: adjustment.promotionEffectiveUntil ?? null,
    }));

  const hasManualTransactionRow = rows.some(
    (row) => row.source === 'MANUAL_DISCOUNT' && row.scope === 'TRANSACTION',
  );
  if (
    !hasManualTransactionRow &&
    positive(sale.orderDiscountAmount) &&
    sale.orderDiscountType &&
    sale.orderDiscountValue
  ) {
    rows.push({
      id: 'order-discount',
      source: 'MANUAL_DISCOUNT',
      scope: 'TRANSACTION',
      saleLineId: null,
      label: sale.orderDiscountReason || 'Diskon manual',
      amount: sale.orderDiscountAmount,
      percentage:
        sale.orderDiscountType === 'PERCENTAGE'
          ? percentageFromRate(sale.orderDiscountValue)
          : null,
      reason: sale.orderDiscountReason,
      identity: 'ORDER-DISCOUNT',
      promotionEffectiveFrom: null,
      promotionEffectiveUntil: null,
    });
  }

  return rows;
}

export function transactionDiscountPercentage(sale: DiscountPresentationSale): string | null {
  const rows = saleDiscountRows(sale);
  const transactionRows = rows.filter((row) => row.scope === 'TRANSACTION');
  return rows.length === 1 && transactionRows.length === 1
    ? (transactionRows[0]?.percentage ?? null)
    : null;
}

export function saleTaxPercentage(sale: TaxPresentationSale): string | null {
  const percentages = new Set<string>();
  let hasUnknownPositiveRate = false;

  if (positive(sale.transactionTaxAmount)) {
    const percentage = percentageFromRate(sale.transactionTaxRate);
    if (percentage) percentages.add(percentage);
    else hasUnknownPositiveRate = true;
  }

  for (const line of sale.lines) {
    if (line.removedAt !== null || !positive(line.itemTaxAmount)) continue;
    const percentage = percentageFromRate(line.itemTaxRate);
    if (percentage) percentages.add(percentage);
    else hasUnknownPositiveRate = true;
  }

  if (hasUnknownPositiveRate || percentages.size !== 1) return null;
  return [...percentages][0] ?? null;
}

export function saleTaxTreatment(sale: TaxPresentationSale): TaxTreatment | null {
  const treatments = new Set<TaxTreatment>();
  let hasUnknownPositiveTreatment = false;

  if (positive(sale.transactionTaxAmount)) {
    if (sale.transactionTaxTreatment) treatments.add(sale.transactionTaxTreatment);
    else hasUnknownPositiveTreatment = true;
  }

  for (const line of sale.lines) {
    if (line.removedAt !== null || !positive(line.itemTaxAmount)) continue;
    if (line.itemTaxTreatment) treatments.add(line.itemTaxTreatment);
    else hasUnknownPositiveTreatment = true;
  }

  if (hasUnknownPositiveTreatment || treatments.size !== 1) return null;
  return [...treatments][0] ?? null;
}

/** Item-level tax label, in the same words as the summary tax row: "Pajak (11%)". */
export function lineTaxLabel(
  line: Pick<SaleLine, 'itemTaxRate' | 'itemTaxTreatment'>,
  baseLabel = 'Pajak',
  includedLabel = baseLabel === 'Tax' ? 'Tax included' : 'Pajak termasuk',
): string {
  const label = line.itemTaxTreatment === 'INCLUDED' ? includedLabel : baseLabel;
  const percentage = percentageFromRate(line.itemTaxRate);
  return percentage ? `${label} (${percentage}%)` : label;
}

export function saleTaxLabel(
  sale: TaxPresentationSale,
  baseLabel = 'Pajak',
  includedLabel = baseLabel === 'Tax' ? 'Tax included' : 'Pajak termasuk',
): string {
  const label = saleTaxTreatment(sale) === 'INCLUDED' ? includedLabel : baseLabel;
  const percentage = saleTaxPercentage(sale);
  return percentage ? `${label} (${percentage}%)` : label;
}

export function transactionDiscountLabel(
  sale: DiscountPresentationSale,
  baseLabel = 'Promo dan diskon',
): string {
  const percentage = transactionDiscountPercentage(sale);
  return percentage ? `${baseLabel} (${percentage}%)` : baseLabel;
}

export function employeeDisplayName(
  line: Pick<SaleLine, 'contributions'>,
  employeeId: string,
  employees: readonly Pick<Employee, 'id' | 'displayName'>[],
  unavailableLabel = 'Karyawan tidak tersedia',
): string {
  const snapshot = line.contributions.find(
    (contribution) => contribution.employeeId === employeeId,
  )?.employeeDisplayNameSnapshot;
  if (snapshot?.trim()) return snapshot;
  const current = employees.find((employee) => employee.id === employeeId)?.displayName;
  return current?.trim() || unavailableLabel;
}

type SettlementPayment = Pick<
  Payment,
  'status' | 'method' | 'appliedAmount' | 'tenderedAmount' | 'changeAmount'
> &
  Partial<Pick<Payment, 'kind' | 'correction' | 'refund' | 'providerReference'>>;

export interface SaleSettlement {
  totalPaid: string;
  balanceDue: string;
  /** Successful positive CASH applied to the Sale: what cash settled, not what was handed over. */
  cashApplied: string;
  cashTendered: string | null;
  cashChange: string | null;
  paymentState: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
  /**
   * A VOIDED or reversed Sale: nothing is due any more, whatever its historical total. Its
   * amounts are reconciliation history, never an active receivable.
   */
  closed: boolean;
  /** Succeeded money received before any refund. */
  receivedAmount: string;
  /** Succeeded money returned through refund facts, as a positive amount. */
  refundedAmount: string;
}

/**
 * Presentation projection of recorded payments against the authoritative Sale total. It only
 * sums succeeded payment amounts returned by Runtime; no pricing, tax, or discount rule is applied.
 */
export function saleSettlement(sale: {
  totalAmount: string;
  payments: readonly SettlementPayment[];
  status?: string;
  reversal?: unknown;
}): SaleSettlement {
  const succeeded = sale.payments.filter((payment) => payment.status === 'SUCCEEDED');
  const totalPaid = succeeded.reduce(
    (sum, payment) => sum.plus(createDecimal(String(payment.appliedAmount))),
    createDecimal('0'),
  );
  const balance = createDecimal(String(sale.totalAmount)).minus(totalPaid);
  // A correction leg re-attributes money between routes: it is not cash tendered or cash change.
  const cash = succeeded.filter(
    (payment) => payment.method === 'CASH' && !isCorrectionLeg(payment),
  );
  const cashTendered = cash
    .filter((payment) => payment.tenderedAmount != null)
    .reduce(
      (sum, payment) => sum.plus(createDecimal(String(payment.tenderedAmount))),
      createDecimal('0'),
    );
  // Cash returned through an immutable compensation fact is change given back to the customer.
  // A recorded refund is money returned, listed as a refund, never as change.
  const cashReturned = cash
    .filter(
      (payment) => createDecimal(String(payment.appliedAmount)).lessThan(0) && !payment.refund,
    )
    .reduce(
      (sum, payment) => sum.minus(createDecimal(String(payment.appliedAmount))),
      createDecimal('0'),
    );
  const cashApplied = cash
    .filter((payment) => createDecimal(String(payment.appliedAmount)).greaterThan(0))
    .reduce(
      (sum, payment) => sum.plus(createDecimal(String(payment.appliedAmount))),
      createDecimal('0'),
    );
  const cashChange = cash
    .reduce(
      (sum, payment) => sum.plus(createDecimal(String(payment.changeAmount ?? '0'))),
      createDecimal('0'),
    )
    .plus(cashReturned);
  const hasPending = sale.payments.some((payment) => payment.status === 'PENDING');
  const settled = !hasPending && totalPaid.equals(createDecimal(String(sale.totalAmount)));
  const closed = sale.status === 'VOIDED' || (sale.status === 'FINALIZED' && sale.reversal != null);
  const refunded = succeeded
    .filter(isSucceededRefund)
    .reduce((sum, payment) => sum.plus(refundedAmount(payment)), createDecimal('0'));
  const paymentState: SaleSettlement['paymentState'] =
    closed && refunded.greaterThan(0)
      ? totalPaid.greaterThan(0)
        ? 'PARTIALLY_REFUNDED'
        : 'REFUNDED'
      : settled
        ? 'PAID'
        : totalPaid.greaterThan(0)
          ? 'PARTIALLY_PAID'
          : 'UNPAID';

  return {
    totalPaid: totalPaid.toFixed(4),
    balanceDue: !closed && balance.greaterThan(0) ? balance.toFixed(4) : '0.0000',
    cashApplied: cashApplied.toFixed(4),
    cashTendered: cash.some((payment) => payment.tenderedAmount != null)
      ? cashTendered.toFixed(4)
      : null,
    cashChange: cashChange.greaterThan(0) ? cashChange.toFixed(4) : null,
    paymentState,
    closed,
    receivedAmount: totalPaid.plus(refunded).toFixed(4),
    refundedAmount: refunded.toFixed(4),
  };
}

/**
 * Physical cash is worth showing only when it explains something: cash handed over beyond the cash
 * applied to the Sale, or change given back. It is compared with CASH applied, never with the
 * total paid across all methods, so a split payment cannot make exact cash look like news.
 */
export function cashTenderNote(
  settlement: Pick<SaleSettlement, 'cashApplied' | 'cashTendered' | 'cashChange'>,
): { tendered: string; change: string | null } | null {
  if (!settlement.cashTendered) return null;
  const exceedsApplied = createDecimal(settlement.cashTendered).greaterThan(settlement.cashApplied);
  if (!exceedsApplied && !settlement.cashChange) return null;
  return { tendered: settlement.cashTendered, change: settlement.cashChange };
}

type ProgressPayment = Pick<Payment, 'status' | 'appliedAmount'>;

export interface AppliedPaymentComposition<P> {
  /** Payments that actually settle the sale, in the order they were taken. */
  components: P[];
  totalPaid: string;
  /** Every applied payment together covers the total and nothing is still waiting. */
  settled: boolean;
  /** More than one applied payment settled the sale. Failed or cancelled attempts never count. */
  isSplit: boolean;
}

/**
 * How a sale was actually paid. Mirrors Runtime settlement, which only counts succeeded
 * payments; the number of payment records or methods tried says nothing on its own.
 */
export function appliedPaymentComposition<
  P extends ProgressPayment & {
    createdAt?: string;
    kind?: Payment['kind'];
    correction?: Payment['correction'];
  },
>(sale: { totalAmount: string; payments: readonly P[] }): AppliedPaymentComposition<P> {
  const components = sale.payments
    .filter(
      (payment) =>
        payment.status === 'SUCCEEDED' &&
        // The payments as originally recorded; a correction leg is not another payment.
        !isCorrectionLeg(payment) &&
        createDecimal(String(payment.appliedAmount)).greaterThan(0),
    )
    .sort((left, right) => (left.createdAt ?? '').localeCompare(right.createdAt ?? ''));
  const totalPaid = components.reduce(
    (sum, payment) => sum.plus(createDecimal(String(payment.appliedAmount))),
    createDecimal('0'),
  );
  const settled =
    !sale.payments.some((payment) => payment.status === 'PENDING') &&
    totalPaid.greaterThanOrEqualTo(createDecimal(String(sale.totalAmount)));
  return {
    components,
    totalPaid: totalPaid.toFixed(4),
    settled,
    isSplit: settled && components.length > 1,
  };
}

/**
 * A succeeded refund: money that left the business. Runtime's payment kind is the authority; the
 * sign of the amount alone never decides how a movement is named.
 */
export function isSucceededRefund(
  payment: Pick<Payment, 'status' | 'appliedAmount'> &
    Partial<Pick<Payment, 'kind' | 'refund' | 'correction' | 'providerReference'>>,
): boolean {
  return payment.status === 'SUCCEEDED' && paymentKind(payment) === 'REFUND';
}

/** What a refund returned, as a positive amount; the section naming it carries the direction. */
export function refundedAmount(payment: Pick<Payment, 'appliedAmount'>): string {
  return createDecimal(String(payment.appliedAmount)).abs().toFixed(4);
}

export interface PaymentProgress {
  /** Payments Runtime reports as succeeded. */
  paidAmount: string;
  /** Payments Runtime has accepted but that still wait for confirmation. */
  pendingAmount: string;
  /** What is still open for a new payment. */
  remainingAmount: string;
}

/** Presentation projection of Runtime payment state for an open checkout. */
export function paymentProgress(sale: {
  totalAmount: string;
  payments: readonly ProgressPayment[];
}): PaymentProgress {
  const sum = (status: Payment['status']) =>
    sale.payments
      .filter((payment) => payment.status === status)
      .reduce(
        (total, payment) => total.plus(createDecimal(String(payment.appliedAmount))),
        createDecimal('0'),
      );
  const paid = sum('SUCCEEDED');
  const pending = sum('PENDING');
  const remaining = createDecimal(String(sale.totalAmount)).minus(paid).minus(pending);
  return {
    paidAmount: paid.toFixed(4),
    pendingAmount: pending.toFixed(4),
    remainingAmount: remaining.greaterThan(0) ? remaining.toFixed(4) : '0.0000',
  };
}

export type PaymentIntentOutcome = 'COMPLETES' | 'LEAVES_BALANCE';

export interface PaymentIntent extends PaymentProgress {
  amount: string;
  remainingAfter: string;
  outcome: PaymentIntentOutcome;
  /** The transaction is, or will be, settled by more than one payment. */
  isSplit: boolean;
}

/**
 * Describes what the payment being prepared will do before it is sent. Runtime still decides
 * whether the payment is accepted and whether the transaction is settled.
 */
export function paymentIntent(
  sale: { totalAmount: string; payments: readonly ProgressPayment[] },
  amount: string,
): PaymentIntent {
  const progress = paymentProgress(sale);
  const applied = createDecimal(amount || '0');
  const after = createDecimal(progress.remainingAmount).minus(applied);
  const hasEarlierPayment =
    createDecimal(progress.paidAmount).greaterThan(0) ||
    createDecimal(progress.pendingAmount).greaterThan(0);
  const settlesBalance = after.lessThanOrEqualTo(0);
  return {
    ...progress,
    amount: applied.toFixed(4),
    remainingAfter: settlesBalance ? '0.0000' : after.toFixed(4),
    outcome: settlesBalance ? 'COMPLETES' : 'LEAVES_BALANCE',
    isSplit: hasEarlierPayment || !settlesBalance,
  };
}

/** Presents an authoritative service duration in whole hours and minutes. */
export function formatServiceDuration(
  minutes: number | null | undefined,
  labels: { hour: string; minute: string },
): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} ${labels.minute}`;
  return rest === 0
    ? `${hours} ${labels.hour}`
    : `${hours} ${labels.hour} ${rest} ${labels.minute}`;
}

/**
 * Which explanation a line with sale-selected additions needs about its discounts, mirroring the
 * Runtime pricing policy: an item-scoped discount (manual item discount, or an ITEM/CATEGORY
 * Promotion) reduces only the main item, while a transaction discount is shared by the whole line,
 * additions included. An overridden line price has no separate main item, so nothing is claimed.
 *
 * - `ITEM_ONLY`: an item-scoped discount applies and the additions carry no discount at all.
 * - `ITEM_AND_TRANSACTION`: the additions are outside the item discount but share a transaction one.
 * - `null`: no additions, no item-scoped discount, or an overridden price.
 */
export type AdditionDiscountNote = 'ITEM_ONLY' | 'ITEM_AND_TRANSACTION' | null;

export function additionDiscountNote(
  sale: { adjustments?: readonly SaleAdjustment[] | null },
  line: Pick<
    SaleLine,
    | 'id'
    | 'compositionComponents'
    | 'discountType'
    | 'lineDiscountAmount'
    | 'orderDiscountAllocationAmount'
    | 'overrideAmount'
  >,
): AdditionDiscountNote {
  const hasAddition = (line.compositionComponents ?? []).some(
    (component) => component.componentSource === 'SALE_SELECTED',
  );
  if (!hasAddition || line.overrideAmount !== null) return null;
  const lineAdjustments = (sale.adjustments ?? []).filter(
    (adjustment) => adjustment.saleLineId === line.id && positive(adjustment.actualAmount),
  );
  const itemScoped =
    (line.discountType !== null && positive(line.lineDiscountAmount)) ||
    lineAdjustments.some((adjustment) => adjustment.scope !== 'TRANSACTION');
  if (!itemScoped) return null;
  return positive(line.orderDiscountAllocationAmount) ? 'ITEM_AND_TRANSACTION' : 'ITEM_ONLY';
}
