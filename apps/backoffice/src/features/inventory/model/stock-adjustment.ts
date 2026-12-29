import type { StockProfile } from '../api/inventory-api';
import type {
  AdjustmentLineInput,
  StockAdjustmentDirection,
  StockAdjustmentReason,
  StockDocumentLine,
} from '../api/stock-ledger-api';

import { multiplyDecimal } from './unit-chain';
import { lineUnitOptions, unitChoice } from './stock-quantity';

/** Runtime's system reasons per direction, with their copy keys. */
export const SYSTEM_REASONS: Record<StockAdjustmentDirection, StockAdjustmentReason[]> = {
  IN: ['FOUND_AGAIN', 'RETURN', 'CORRECTION'],
  OUT: ['DAMAGED', 'LOST', 'INTERNAL_USE', 'CORRECTION'],
};

/** A system reason by code, or a business's own reason by id and name. */
export interface ReasonChoice {
  code: StockAdjustmentReason | null;
  id: string | null;
  name: string | null;
}

export const reasonValue = (reason: ReasonChoice) =>
  reason.id ? `id:${reason.id}` : `code:${reason.code}`;

export interface AdjustmentDraft {
  key: string;
  catalogItemId: string | null;
  stockProfileId: string | null;
  direction: StockAdjustmentDirection | null;
  reason: ReasonChoice | null;
  quantity: string;
  /** `unit:<id>` or `std:<name>`; empty until chosen or the profile is loaded. */
  unit: string;
  error?: string | undefined;
}

let nextKey = 0;
export const emptyAdjustmentLine = (): AdjustmentDraft => ({
  key: `adjustment-${++nextKey}`,
  catalogItemId: null,
  stockProfileId: null,
  direction: null,
  reason: null,
  quantity: '',
  unit: '',
});

/** A saved line as an editable draft, keeping its unit and its reason. */
export function draftOfLine(line: StockDocumentLine): AdjustmentDraft {
  return {
    key: line.id,
    catalogItemId: line.catalogItemId,
    stockProfileId: line.stockProfileId,
    direction: line.direction ?? null,
    reason: line.reason ?? null,
    quantity: line.quantity,
    unit: line.unitId ? `unit:${line.unitId}` : `std:${line.unitName}`,
  };
}

export function adjustmentUnit(line: AdjustmentDraft, profiles: ReadonlyMap<string, StockProfile>) {
  const profile = line.stockProfileId ? profiles.get(line.stockProfileId) : undefined;
  const options = profile ? lineUnitOptions(profile) : [];
  return {
    options,
    option: options.find((o) => o.value === line.unit) ?? options[0],
    baseUnit: profile?.baseUnit ?? '',
  };
}

const negative = (value: string) => value.startsWith('-') && /[1-9]/.test(value);

/** current ± amount in the base unit, exact; used only to preview before Runtime answers. */
export function projectedStock(
  current: string,
  amount: string,
  direction: StockAdjustmentDirection,
) {
  const scaled = (value: string) => BigInt(multiplyDecimal(value.replace(/^-/, ''), '10000'));
  const sum =
    (negative(current) ? -1n : 1n) * scaled(current) +
    (direction === 'IN' ? 1n : -1n) * scaled(amount);
  const digits = (sum < 0n ? -sum : sum).toString().padStart(5, '0');
  const fraction = digits.slice(-4).replace(/0+$/, '');
  return `${sum < 0n ? '-' : ''}${digits.slice(0, -4)}${fraction ? `.${fraction}` : ''}`;
}

export function adjustmentLineInput(
  line: AdjustmentDraft,
  profiles: ReadonlyMap<string, StockProfile>,
): AdjustmentLineInput {
  const { option } = adjustmentUnit(line, profiles);
  return {
    stockProfileId: line.stockProfileId!,
    quantity: line.quantity.trim(),
    ...unitChoice(line.unit || option!.value),
    direction: line.direction!,
    ...(line.reason!.id ? { reasonId: line.reason!.id } : { reason: line.reason!.code! }),
  };
}

/** One key per request body: a retry reuses it, an edited request gets a new one. */
export function idempotencyKeys() {
  let body = '';
  let key = '';
  return (input: unknown) => {
    const next = JSON.stringify(input);
    if (next !== body) {
      body = next;
      key = crypto.randomUUID();
    }
    return key;
  };
}
