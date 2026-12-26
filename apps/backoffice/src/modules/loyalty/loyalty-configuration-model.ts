import type {
  LoyaltyConfiguration,
  LoyaltyEarnWhileRedeemingPolicy,
  LoyaltyEarningBehavior,
  LoyaltyEarningMode,
  UpdateLoyaltyConfigurationInput,
} from './loyalty-api';

/**
 * The whole editable configuration as text, so switching the earning mode never discards
 * what was typed for the other mode. Runtime stays authoritative for every rule.
 */
export interface LoyaltyConfigurationDraft {
  pointValue: string;
  earningMode: LoyaltyEarningMode;
  behavior: LoyaltyEarningBehavior;
  pointsPerUnit: string;
  amountPerStep: string;
  pointsPerStep: string;
  earnWhileRedeeming: boolean;
}

export interface LoyaltyConfigurationDraftErrors {
  pointValue?: string;
  pointsPerUnit?: string;
  amountPerStep?: string;
  pointsPerStep?: string;
}

// A positive exact decimal with at most four fraction digits: "1", "200000", "0.5", "0.0001".
const POSITIVE_DECIMAL = /^(?:[1-9]\d*(?:\.\d{1,4})?|0\.(?=\d{1,4}$)\d*[1-9]\d*)$/;
const NON_NEGATIVE_INTEGER = /^\d+$/;
const POSITIVE_INTEGER = /^[1-9]\d*$/;

/** Stored amounts arrive as NUMERIC text ("200000.0000"); show them without trailing zeros. */
export function trimDecimal(value: string | null | undefined): string {
  if (!value) return '';
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value;
}

/**
 * A stored amount as readable currency: "1000.0000" IDR → "Rp1.000". Only trailing zeros are
 * dropped, so a meaningful fraction such as "0.5000" stays visible ("Rp0,5").
 */
export function formatLoyaltyMoney(amount: string, currency: string): string {
  const exact = trimDecimal(amount);
  const fractionDigits = exact.split('.')[1]?.length ?? 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
    .format(Number(exact))
    .replace(/[\u00a0\u202f]/g, '');
}

export function draftFromConfiguration(
  configuration: LoyaltyConfiguration,
): LoyaltyConfigurationDraft {
  return {
    pointValue: trimDecimal(configuration.pointValue),
    earningMode: configuration.earningMode,
    behavior: configuration.defaultEarningBehavior,
    pointsPerUnit: String(configuration.defaultFixedPointsPerUnit),
    amountPerStep: trimDecimal(configuration.transactionAmountPerStep),
    pointsPerStep:
      configuration.transactionPointsPerStep === null
        ? ''
        : String(configuration.transactionPointsPerStep),
    earnWhileRedeeming: configuration.earnWhileRedeemingPolicy === 'EARN_WHEN_REDEEMING',
  };
}

/**
 * Validates the draft. Only the active mode's fields are required; the inactive mode's values
 * are kept as they are, but must be valid if they were entered.
 */
export function validateDraft(draft: LoyaltyConfigurationDraft): LoyaltyConfigurationDraftErrors {
  const errors: LoyaltyConfigurationDraftErrors = {};
  if (!draft.pointValue.trim()) errors.pointValue = 'Enter the point value.';

  if (
    draft.earningMode === 'PER_ITEM' &&
    draft.behavior === 'FIXED' &&
    !NON_NEGATIVE_INTEGER.test(draft.pointsPerUnit.trim())
  )
    errors.pointsPerUnit = 'Use a whole number of zero or more.';

  const amount = draft.amountPerStep.trim();
  const points = draft.pointsPerStep.trim();
  const total = draft.earningMode === 'TRANSACTION_TOTAL';
  if ((total || amount) && !POSITIVE_DECIMAL.test(amount))
    errors.amountPerStep = 'Enter an amount greater than 0.';
  if ((total || points) && !POSITIVE_INTEGER.test(points))
    errors.pointsPerStep = 'Enter a whole number greater than 0.';
  return errors;
}

export function isDraftValid(draft: LoyaltyConfigurationDraft): boolean {
  return Object.keys(validateDraft(draft)).length === 0;
}

/** The complete configuration resource. Values for the inactive mode are sent along, not erased. */
export function updateInputFromDraft(
  draft: LoyaltyConfigurationDraft,
  expectedVersion: number,
): UpdateLoyaltyConfigurationInput {
  const earnWhileRedeemingPolicy: LoyaltyEarnWhileRedeemingPolicy = draft.earnWhileRedeeming
    ? 'EARN_WHEN_REDEEMING'
    : 'NO_EARN_WHEN_REDEEMING';
  const amount = draft.amountPerStep.trim();
  const points = draft.pointsPerStep.trim();
  return {
    expectedVersion,
    pointValue: draft.pointValue.trim(),
    earningMode: draft.earningMode,
    defaultEarningBehavior: draft.behavior,
    defaultFixedPointsPerUnit: draft.behavior === 'FIXED' ? Number(draft.pointsPerUnit) : 0,
    earnWhileRedeemingPolicy,
    ...(amount ? { transactionAmountPerStep: amount } : {}),
    ...(points ? { transactionPointsPerStep: Number(points) } : {}),
  };
}

function formatAmount(value: bigint | string, currency: string, locale: string): string {
  const number = typeof value === 'bigint' ? value : Number(value);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  })
    .format(number)
    .replace(/[\u00a0\u202f]/g, ' ');
}

/**
 * Human-readable transaction example for the UI only. Whole-number amounts use exact BigInt
 * multiplication for the second example; nothing here is a rate or a Runtime calculation.
 */
export function transactionEarningExample(input: {
  amountPerStep: string;
  pointsPerStep: string;
  currency: string;
  locale?: string;
  /** Localized word for points, e.g. "poin". */
  pointsWord?: string;
}): { rule: string; sample: { amount: string; points: string } | null } | null {
  const amount = input.amountPerStep.trim();
  const points = input.pointsPerStep.trim();
  if (!POSITIVE_DECIMAL.test(amount) || !POSITIVE_INTEGER.test(points)) return null;
  const locale = input.locale ?? 'id-ID';
  const pointsWord = input.pointsWord ?? 'poin';
  const rule = `${formatAmount(amount, input.currency, locale)} → ${points} ${pointsWord}`;
  if (!/^\d+$/.test(amount) || BigInt(amount) % 2n !== 0n) return { rule, sample: null };
  // Three full steps and half a step: shows that the remainder earns nothing.
  const sampleAmount = BigInt(amount) * 3n + BigInt(amount) / 2n;
  return {
    rule,
    sample: {
      amount: formatAmount(sampleAmount, input.currency, locale),
      points: String(BigInt(points) * 3n),
    },
  };
}
