import type { Sale } from '../api/transaction-history-api';
import { transactionPaymentComposition } from './transaction-payment-composition';

export type TransactionEventTone = 'neutral' | 'success' | 'danger';

export interface TransactionEvent {
  at: string;
  tone: TransactionEventTone;
  /** Copy key of the event name. */
  title: string;
  /** Money moved by the event, a Runtime amount. */
  amount?: string;
  actor?: string | null;
}

/** What happened to a transaction, oldest first, from facts Runtime already recorded. */
export function transactionEvents(sale: Sale): TransactionEvent[] {
  const composition = transactionPaymentComposition(sale);
  const events: TransactionEvent[] = [
    { at: sale.createdAt, tone: 'neutral', title: 'Transaction created' },
  ];
  for (const payment of composition.applied) {
    events.push({
      at: payment.terminalAt ?? payment.createdAt,
      tone: 'neutral',
      title: 'Payment received',
      amount: payment.appliedAmount,
    });
  }
  for (const correction of sale.paymentCorrections ?? []) {
    events.push({
      at: correction.createdAt,
      tone: 'neutral',
      title: 'Payment correction saved',
      actor: correction.createdBy,
    });
  }
  for (const refund of composition.refunds) {
    events.push({
      at: refund.terminalAt ?? refund.createdAt,
      tone: 'neutral',
      title: 'Refund recorded',
      amount: refund.appliedAmount,
      actor: refund.createdBy ?? null,
    });
  }
  if (sale.finalizedAt) {
    events.push({ at: sale.finalizedAt, tone: 'success', title: 'Transaction completed' });
  }
  if (sale.reversal) {
    events.push({
      at: sale.reversal.reversedAt,
      tone: 'danger',
      title: 'Transaction reversed event',
      actor: sale.reversal.reversedBy ?? null,
    });
  } else if (sale.voidedAt) {
    events.push({ at: sale.voidedAt, tone: 'danger', title: 'Transaction voided' });
  }
  return events.sort((left, right) => left.at.localeCompare(right.at));
}
