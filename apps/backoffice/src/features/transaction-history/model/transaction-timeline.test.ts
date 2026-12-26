import { describe, expect, it } from 'vitest';

import type { Sale } from '../api/transaction-history-api';
import { testSale } from './transaction-test-fixtures';
import { transactionEvents } from './transaction-timeline';

const sale = (change: Partial<Sale>): Sale =>
  testSale({ createdAt: '2026-12-12T07:20:00.000Z', finalizedAt: null, payments: [], ...change });

describe('transactionEvents', () => {
  it('starts with the creation of an open transaction', () => {
    expect(transactionEvents(sale({})).map((event) => event.title)).toEqual([
      'Transaction created',
    ]);
  });

  it('adds completion and a reversal, oldest first', () => {
    const events = transactionEvents(
      sale({
        finalizedAt: '2026-12-12T07:32:00.000Z',
        reversal: {
          reason: 'Customer cancelled',
          reversedAt: '2026-12-13T03:00:00.000Z',
          reversedBy: 'Budi Santoso',
        },
      }),
    );
    expect(events.map((event) => event.title)).toEqual([
      'Transaction created',
      'Transaction completed',
      'Transaction reversed event',
    ]);
    expect(events.at(-1)).toMatchObject({ tone: 'danger', actor: 'Budi Santoso' });
  });

  it('records a voided transaction that was never reversed', () => {
    const events = transactionEvents(sale({ voidedAt: '2026-12-12T08:00:00.000Z' }));
    expect(events.at(-1)).toMatchObject({ title: 'Transaction voided', tone: 'danger' });
  });
});
