import type { StockProfile } from '../api/inventory-api';
import type { StockRow } from '../api/stock-ledger-api';

import { multiplyDecimal } from './unit-chain';
import { formatQuantity, STANDARD_UNITS } from './stock-units';

/**
 * Display arithmetic for stock forms. Runtime computes and stores every posted quantity and cost;
 * these helpers only preview a conversion under a field (decision 7) or restate a Runtime error
 * in the unit of the line (decision 6). Decimal strings, never JavaScript numbers.
 */

type Locale = 'id' | 'en';

const scaled = (value: string) => {
  const negative = value.trim().startsWith('-');
  const [whole, fraction = ''] = value.trim().replace(/^-/, '').split('.');
  return {
    digits: BigInt(`${whole}${fraction}` || '0') * (negative ? -1n : 1n),
    scale: fraction.length,
  };
};

/** left ÷ right, rounded half up to `scale` decimals; null when right is zero or invalid. */
export function divideDecimal(left: string, right: string, scale = 4): string | null {
  if (!/^-?\d+(\.\d+)?$/.test(left.trim()) || !/^\d+(\.\d+)?$/.test(right.trim())) return null;
  const a = scaled(left);
  const b = scaled(right);
  if (b.digits === 0n) return null;
  // a/10^sa ÷ b/10^sb × 10^scale = a × 10^(sb + scale) ÷ (b × 10^sa)
  const numerator = a.digits * 10n ** BigInt(b.scale + scale + 1);
  const denominator = b.digits * 10n ** BigInt(a.scale);
  let quotient = numerator / denominator;
  quotient = quotient >= 0n ? (quotient + 5n) / 10n : (quotient - 5n) / 10n;
  const negative = quotient < 0n;
  const text = (negative ? -quotient : quotient).toString().padStart(scale + 1, '0');
  const result = scale
    ? `${text.slice(0, -scale)}.${text.slice(-scale)}`.replace(/\.?0+$/, '')
    : text;
  return `${negative && result !== '0' ? '-' : ''}${result || '0'}`;
}

/** `1.250 g`; an approximate conversion reads `≈ 1.000 g` (decision 12). */
export function quantityText(value: string, unit: string, locale: Locale, approximate = false) {
  return `${approximate ? '≈ ' : ''}${formatQuantity(value, locale)} ${unit}`;
}

/** Packaging breakdown under the base quantity (`20 tube + 50 g`), empty when none fits. */
export function packagingText(row: Pick<StockRow, 'packaging'>, locale: Locale) {
  return row.packaging
    .map((part) => quantityText(part.quantity, part.unitName, locale))
    .join(' + ');
}

/** A unit a line can use: the base unit, other standard units, then every packaging unit. */
export interface LineUnitOption {
  /** `unit:<id>` for packaging units, `std:<name>` for standard units. */
  value: string;
  label: string;
  factorToBase: string;
  approximate: boolean;
}

export function lineUnitOptions(profile: StockProfile): LineUnitOption[] {
  const byId = new Map(profile.units.map((unit) => [unit.id, unit]));
  const approximate = (id: string) => {
    for (let unit = byId.get(id), hops = 0; unit && hops <= byId.size; hops++) {
      if (unit.unitType === 'APPROXIMATE') return true;
      unit = unit.ofUnitId ? byId.get(unit.ofUnitId) : undefined;
    }
    return false;
  };
  return [
    ...STANDARD_UNITS[profile.measureType].map(({ unit, factor }) => ({
      value: `std:${unit}`,
      label: unit,
      factorToBase: factor,
      approximate: false,
    })),
    ...profile.units.map((unit) => ({
      value: `unit:${unit.id}`,
      label: unit.name,
      factorToBase: unit.factorToBase,
      approximate: approximate(unit.id),
    })),
  ];
}

/** The unit fields of a document or count line for one option value. */
export function unitChoice(value: string): { unitId?: string; standardUnit?: string } {
  return value.startsWith('unit:') ? { unitId: value.slice(5) } : { standardUnit: value.slice(4) };
}

/** Base quantity of a line for the hint under its unit; null until the quantity is valid. */
export function baseQuantityPreview(quantity: string, option: LineUnitOption | undefined) {
  if (!option || !/^\d+(\.\d+)?$/.test(quantity.trim()) || !/[1-9]/.test(quantity)) return null;
  return multiplyDecimal(quantity.trim(), option.factorToBase);
}

/** Cost per base unit for the hint under the price (decision 7): price × quantity ÷ base. */
export function costPerBaseUnitPreview(price: string, quantity: string, base: string | null) {
  if (!base || !/^\d+(\.\d+)?$/.test(price.trim()) || !/[1-9]/.test(price)) return null;
  return divideDecimal(multiplyDecimal(price.trim(), quantity.trim()), base, 2);
}

/** A base quantity restated in a line unit (ADJUSTMENT_BELOW_ZERO details, decision 6). */
export function inLineUnit(baseQuantity: string, option: LineUnitOption | undefined) {
  if (!option || option.factorToBase === '1') return null;
  return divideDecimal(baseQuantity, option.factorToBase);
}

/**
 * A base amount for the below-zero error (decision 6): in the line unit with the base unit after
 * it (`7 tube (420 g)`), or only the base unit when the line uses it.
 */
export function inInLineUnitText(
  baseQuantity: string,
  option: LineUnitOption | undefined,
  baseUnit: string,
  locale: Locale,
) {
  const base = quantityText(baseQuantity, baseUnit, locale);
  const converted = inLineUnit(baseQuantity, option);
  return converted === null || !option
    ? base
    : `${quantityText(converted, option.label, locale, option.approximate)} (${base})`;
}
