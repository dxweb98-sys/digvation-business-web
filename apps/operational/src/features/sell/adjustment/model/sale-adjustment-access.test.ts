import { describe, expect, it } from 'vitest';

import {
  canAdjustOrder,
  correctionSourceOf,
  offersOrderAdjustment,
  offersSubmittedDiscount,
  PROGRESSED_ADJUSTMENT_PERMISSION,
  SUBMITTED_DISCOUNT_PERMISSION,
  saleLineAdjustmentMode,
} from './sale-adjustment-access';

const sale = (operationalState: string) => ({ operationalState }) as never;
const UPDATE = ['sales:update'];
const BOTH = ['sales:update', 'sales:adjust-progressed'];

describe('canAdjustOrder', () => {
  it('uses the canonical Runtime permission key', () => {
    expect(PROGRESSED_ADJUSTMENT_PERMISSION).toBe('sales:adjust-progressed');
  });

  it.each(['UNSUBMITTED', 'QUEUED'])('keeps the existing rules for a %s Sale', (state) => {
    expect(canAdjustOrder(sale(state), UPDATE)).toBe(true);
    expect(canAdjustOrder(sale(state), [])).toBe(true);
  });

  it('hides Adjust Order for an IN_PROGRESS Sale with only sales:update', () => {
    expect(canAdjustOrder(sale('IN_PROGRESS'), UPDATE)).toBe(false);
  });

  it('offers it with both permissions', () => {
    expect(canAdjustOrder(sale('IN_PROGRESS'), BOTH)).toBe(true);
  });

  it('still requires sales:update; the extra permission alone is not enough', () => {
    expect(canAdjustOrder(sale('IN_PROGRESS'), ['sales:adjust-progressed'])).toBe(false);
    expect(canAdjustOrder(sale('IN_PROGRESS'), [])).toBe(false);
  });
});

describe('saleLineAdjustmentMode', () => {
  const line = (status: string | null) => ({ fulfillment: status ? { status } : null }) as never;

  it.each(['UNSUBMITTED', 'QUEUED'])(
    'keeps ordinary editing for a not-yet-started line of a %s Sale',
    (state) => {
      expect(saleLineAdjustmentMode(sale(state), line('WAITING'))).toBe('EDIT');
      expect(saleLineAdjustmentMode(sale(state), line(null))).toBe('EDIT');
    },
  );

  it('routes an existing line of an IN_PROGRESS Sale through the audited correction', () => {
    expect(saleLineAdjustmentMode(sale('IN_PROGRESS'), line('IN_PROGRESS'))).toBe('CORRECTION');
    expect(saleLineAdjustmentMode(sale('IN_PROGRESS'), line('WAITING'))).toBe('CORRECTION');
    expect(saleLineAdjustmentMode(sale('IN_PROGRESS'), line(null))).toBe('CORRECTION');
  });

  it('never offers completed work for correction', () => {
    expect(saleLineAdjustmentMode(sale('IN_PROGRESS'), line('COMPLETED'))).toBe('LOCKED');
    expect(saleLineAdjustmentMode(sale('QUEUED'), line('COMPLETED'))).toBe('LOCKED');
  });
});

describe('correctionSourceOf', () => {
  const source = { id: 'source', itemNameSnapshot: 'Haircut' };
  const sale = { lines: [source, { id: 'replacement', correctedFromLineId: 'source' }] } as never;

  it('resolves the historical source of a corrected line on the same Sale only', () => {
    expect(correctionSourceOf(sale, { correctedFromLineId: 'source' })).toBe(source);
    expect(correctionSourceOf(sale, { correctedFromLineId: 'elsewhere' })).toBeNull();
    expect(correctionSourceOf(sale, { correctedFromLineId: null })).toBeNull();
    expect(correctionSourceOf(sale, {})).toBeNull();
  });
});

describe('offersOrderAdjustment', () => {
  const at = (status: string, operationalState: string) => ({ status, operationalState }) as never;

  it('offers queued and in-progress OPEN Sales, as the queue card does', () => {
    expect(offersOrderAdjustment(at('OPEN', 'QUEUED'), UPDATE)).toBe(true);
    expect(offersOrderAdjustment(at('OPEN', 'IN_PROGRESS'), BOTH)).toBe(true);
    expect(offersOrderAdjustment(at('OPEN', 'IN_PROGRESS'), UPDATE)).toBe(false);
  });

  it('keeps completed, cancelled and unsubmitted Sales out', () => {
    expect(offersOrderAdjustment(at('FINALIZED', 'QUEUED'), BOTH)).toBe(false);
    expect(offersOrderAdjustment(at('VOIDED', 'QUEUED'), BOTH)).toBe(false);
    expect(offersOrderAdjustment(at('OPEN', 'UNSUBMITTED'), BOTH)).toBe(false);
  });
});

describe('offersSubmittedDiscount', () => {
  const PERMITTED = ['sales:discount-submitted'];
  const queued = (
    operationalState: string,
    payments: Array<{ status: string }> = [],
    status = 'OPEN',
  ) => ({ status, operationalState, payments }) as never;

  it('uses the canonical Runtime permission key', () => {
    expect(SUBMITTED_DISCOUNT_PERMISSION).toBe('sales:discount-submitted');
  });

  it('offers it for an unpaid QUEUED or IN_PROGRESS Sale with the permission', () => {
    expect(offersSubmittedDiscount(queued('QUEUED'), PERMITTED)).toBe(true);
    expect(offersSubmittedDiscount(queued('IN_PROGRESS'), PERMITTED)).toBe(true);
    expect(offersSubmittedDiscount(queued('QUEUED', [{ status: 'FAILED' }]), PERMITTED)).toBe(true);
  });

  it('never offers it without the permission', () => {
    expect(offersSubmittedDiscount(queued('QUEUED'), ['sales:discount', 'sales:update'])).toBe(
      false,
    );
  });

  it('leaves carts, paid, pending and closed Sales to their existing flows', () => {
    expect(offersSubmittedDiscount(queued('UNSUBMITTED'), PERMITTED)).toBe(false);
    expect(offersSubmittedDiscount(queued('QUEUED', [{ status: 'SUCCEEDED' }]), PERMITTED)).toBe(
      false,
    );
    expect(offersSubmittedDiscount(queued('QUEUED', [{ status: 'PENDING' }]), PERMITTED)).toBe(
      false,
    );
    expect(offersSubmittedDiscount(queued('QUEUED', [], 'FINALIZED'), PERMITTED)).toBe(false);
  });
});
