import { describe, expect, it } from 'vitest';

import type { LoyaltyConfiguration } from './loyalty-api';
import {
  draftFromConfiguration,
  formatLoyaltyMoney,
  isDraftValid,
  transactionEarningExample,
  updateInputFromDraft,
  validateDraft,
  type LoyaltyConfigurationDraft,
} from './loyalty-configuration-model';

const stored: LoyaltyConfiguration = {
  configured: true,
  earningMode: 'PER_ITEM',
  defaultEarningBehavior: 'FIXED',
  defaultFixedPointsPerUnit: 2,
  transactionAmountPerStep: null,
  transactionPointsPerStep: null,
  earnWhileRedeemingPolicy: 'NO_EARN_WHEN_REDEEMING',
  pointValue: '1000.0000',
  currency: 'IDR',
  version: 4,
};

const draft = (changes: Partial<LoyaltyConfigurationDraft> = {}): LoyaltyConfigurationDraft => ({
  ...draftFromConfiguration(stored),
  ...changes,
});

describe('draftFromConfiguration', () => {
  it('loads an existing tenant as PER_ITEM, not earning while redeeming, with no transaction step', () => {
    expect(draftFromConfiguration(stored)).toEqual({
      pointValue: '1000',
      earningMode: 'PER_ITEM',
      behavior: 'FIXED',
      pointsPerUnit: '2',
      amountPerStep: '',
      pointsPerStep: '',
      earnWhileRedeeming: false,
    });
  });

  it('shows stored transaction settings without trailing zeros and reflects earning while redeeming', () => {
    expect(
      draftFromConfiguration({
        ...stored,
        earningMode: 'TRANSACTION_TOTAL',
        transactionAmountPerStep: '200000.0000',
        transactionPointsPerStep: 1,
        earnWhileRedeemingPolicy: 'EARN_WHEN_REDEEMING',
      }),
    ).toMatchObject({
      earningMode: 'TRANSACTION_TOTAL',
      amountPerStep: '200000',
      pointsPerStep: '1',
      earnWhileRedeeming: true,
    });
  });
});

// validateDraft returns localization keys; the section renders them through copy().
describe('validateDraft', () => {
  it('needs no transaction settings while PER_ITEM is active', () => {
    expect(isDraftValid(draft())).toBe(true);
  });

  it('requires a complete step while TRANSACTION_TOTAL is active', () => {
    expect(validateDraft(draft({ earningMode: 'TRANSACTION_TOTAL' }))).toEqual({
      amountPerStep: 'Enter an amount greater than 0.',
      pointsPerStep: 'Enter a whole number greater than 0.',
    });
  });

  it.each(['0', '0.0000', '-5', 'abc', '1e5', '200.000,5'])(
    'rejects a non-positive or malformed amount per step (%s)',
    (amountPerStep) => {
      expect(
        validateDraft(
          draft({ earningMode: 'TRANSACTION_TOTAL', amountPerStep, pointsPerStep: '1' }),
        ).amountPerStep,
      ).toBeDefined();
    },
  );

  it.each(['200000', '50000', '0.5', '0.0001', '1250.75'])(
    'accepts a positive exact amount per step (%s)',
    (amountPerStep) => {
      expect(
        validateDraft(
          draft({ earningMode: 'TRANSACTION_TOTAL', amountPerStep, pointsPerStep: '1' }),
        ).amountPerStep,
      ).toBeUndefined();
    },
  );

  it.each(['0', '-1', '1.5', 'x', ' '])(
    'rejects points per step that are not a positive integer (%s)',
    (pointsPerStep) => {
      expect(
        validateDraft(
          draft({ earningMode: 'TRANSACTION_TOTAL', amountPerStep: '200000', pointsPerStep }),
        ).pointsPerStep,
      ).toBeDefined();
    },
  );

  it('accepts more than one point per step', () => {
    expect(
      isDraftValid(
        draft({ earningMode: 'TRANSACTION_TOTAL', amountPerStep: '50000', pointsPerStep: '2' }),
      ),
    ).toBe(true);
  });

  it('still rejects an invalid inactive-mode value that was entered', () => {
    expect(validateDraft(draft({ amountPerStep: '-1', pointsPerStep: '1' })).amountPerStep).toBe(
      'Enter an amount greater than 0.',
    );
  });

  it('keeps point value independent of the transaction step', () => {
    const errors = validateDraft(
      draft({
        pointValue: '',
        earningMode: 'TRANSACTION_TOTAL',
        amountPerStep: '200000',
        pointsPerStep: '1',
      }),
    );
    expect(errors).toEqual({ pointValue: 'Enter the point value.' });
  });

  it('does not ask for points per unit when the default excludes items or the mode is TRANSACTION_TOTAL', () => {
    expect(isDraftValid(draft({ behavior: 'EXCLUDED', pointsPerUnit: '' }))).toBe(true);
    expect(
      isDraftValid(
        draft({
          earningMode: 'TRANSACTION_TOTAL',
          pointsPerUnit: '',
          amountPerStep: '200000',
          pointsPerStep: '1',
        }),
      ),
    ).toBe(true);
  });
});

describe('updateInputFromDraft (the save request)', () => {
  it('sends the complete configuration with the Runtime expectedVersion', () => {
    expect(
      updateInputFromDraft(
        draft({
          earningMode: 'TRANSACTION_TOTAL',
          amountPerStep: '200000',
          pointsPerStep: '1',
          earnWhileRedeeming: true,
        }),
        4,
      ),
    ).toEqual({
      expectedVersion: 4,
      pointValue: '1000',
      earningMode: 'TRANSACTION_TOTAL',
      defaultEarningBehavior: 'FIXED',
      defaultFixedPointsPerUnit: 2,
      earnWhileRedeemingPolicy: 'EARN_WHEN_REDEEMING',
      transactionAmountPerStep: '200000',
      transactionPointsPerStep: 1,
    });
  });

  it('keeps the per-item defaults and the entered transaction values when PER_ITEM is active', () => {
    const input = updateInputFromDraft(draft({ amountPerStep: '50000', pointsPerStep: '2' }), 4);

    expect(input).toMatchObject({
      earningMode: 'PER_ITEM',
      defaultEarningBehavior: 'FIXED',
      defaultFixedPointsPerUnit: 2,
      transactionAmountPerStep: '50000',
      transactionPointsPerStep: 2,
      earnWhileRedeemingPolicy: 'NO_EARN_WHEN_REDEEMING',
    });
  });

  it('omits transaction fields that were never set, so Runtime keeps what it has', () => {
    const input = updateInputFromDraft(draft(), 4);

    expect(input).not.toHaveProperty('transactionAmountPerStep');
    expect(input).not.toHaveProperty('transactionPointsPerStep');
  });

  it('sends zero fixed points when the default excludes items', () => {
    expect(
      updateInputFromDraft(draft({ behavior: 'EXCLUDED', pointsPerUnit: '7' }), 4),
    ).toMatchObject({ defaultEarningBehavior: 'EXCLUDED', defaultFixedPointsPerUnit: 0 });
  });

  it('maps the earn-while-redeeming toggle independently of the mode', () => {
    for (const earningMode of ['PER_ITEM', 'TRANSACTION_TOTAL'] as const) {
      const base = draft({ earningMode, amountPerStep: '200000', pointsPerStep: '1' });
      expect(
        updateInputFromDraft({ ...base, earnWhileRedeeming: true }, 4).earnWhileRedeemingPolicy,
      ).toBe('EARN_WHEN_REDEEMING');
      expect(
        updateInputFromDraft({ ...base, earnWhileRedeeming: false }, 4).earnWhileRedeemingPolicy,
      ).toBe('NO_EARN_WHEN_REDEEMING');
    }
  });
});

// The UI prefixes the rule with copy('Every') ("Setiap").
describe('transactionEarningExample', () => {
  it('states the rule and a sample where the remainder earns nothing', () => {
    expect(
      transactionEarningExample({ amountPerStep: '10000', pointsPerStep: '1', currency: 'IDR' }),
    ).toEqual({ rule: 'Rp 10.000 → 1 poin', sample: { amount: 'Rp 35.000', points: '3' } });
  });

  it('scales the sample points by exact integer math', () => {
    expect(
      transactionEarningExample({ amountPerStep: '50000', pointsPerStep: '2', currency: 'IDR' }),
    ).toEqual({ rule: 'Rp 50.000 → 2 poin', sample: { amount: 'Rp 175.000', points: '6' } });
  });

  it('shows only the rule for a step that cannot be halved, and nothing for invalid input', () => {
    expect(
      transactionEarningExample({ amountPerStep: '0.5', pointsPerStep: '1', currency: 'IDR' })
        ?.sample,
    ).toBeNull();
    expect(
      transactionEarningExample({ amountPerStep: '0', pointsPerStep: '1', currency: 'IDR' }),
    ).toBeNull();
    expect(
      transactionEarningExample({ amountPerStep: '200000', pointsPerStep: '1.5', currency: 'IDR' }),
    ).toBeNull();
  });
});

describe('formatLoyaltyMoney', () => {
  it('drops only trailing zeros of a stored whole-number amount', () => {
    expect(formatLoyaltyMoney('1000.0000', 'IDR')).toBe('Rp1.000');
    expect(formatLoyaltyMoney('200000', 'IDR')).toBe('Rp200.000');
  });

  it('keeps every meaningful fraction digit exactly as stored', () => {
    expect(formatLoyaltyMoney('0.5000', 'IDR')).toBe('Rp0,5');
    expect(formatLoyaltyMoney('1250.7500', 'IDR')).toBe('Rp1.250,75');
    expect(formatLoyaltyMoney('0.0001', 'IDR')).toBe('Rp0,0001');
  });
});
