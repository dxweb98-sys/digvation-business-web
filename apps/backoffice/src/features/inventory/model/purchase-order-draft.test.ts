import { describe, expect, it } from 'vitest';

import type { PurchaseOrder } from '../api/purchase-order-api';

import { draftLinesOf, orderTotal } from './purchase-order-draft';

describe('Purchase order draft', () => {
  it('sums quantity times price exactly, ignoring unfinished lines', () => {
    expect(
      orderTotal([
        { quantity: '12', price: '85000' },
        { quantity: '0.5', price: '120000.25' },
        { quantity: '', price: '5000' },
      ]),
    ).toBe('1080000.125');
    expect(orderTotal([])).toBe('0');
  });

  it('restores lines in the unit and price they were ordered with', () => {
    let n = 0;
    const lines = draftLinesOf(
      {
        lines: [
          {
            stockProfileId: 'p1',
            catalogItemId: 'c1',
            quantity: '3',
            unitId: 'u1',
            unitName: 'karton',
            unitPrice: '98000',
          },
          {
            stockProfileId: 'p2',
            catalogItemId: 'c2',
            quantity: '2',
            unitId: null,
            unitName: 'kg',
          },
        ],
      } as unknown as PurchaseOrder,
      () => `k${++n}`,
    );
    expect(lines.map(({ stockProfileId, unit, price }) => [stockProfileId, unit, price])).toEqual([
      ['p1', 'unit:u1', '98000'],
      ['p2', 'std:kg', ''],
    ]);
  });
});
