import type { StockMeasureType } from '../api/inventory-api';

/**
 * Standard units per measure, as Runtime defines them (factor to the base unit). Display only:
 * Runtime resolves and validates every conversion; the Web never computes stock from these.
 */
export const STANDARD_UNITS: Readonly<
  Record<StockMeasureType, ReadonlyArray<{ unit: string; factor: string }>>
> = {
  WEIGHT: [
    { unit: 'g', factor: '1' },
    { unit: 'kg', factor: '1000' },
  ],
  VOLUME: [
    { unit: 'ml', factor: '1' },
    { unit: 'l', factor: '1000' },
  ],
  LENGTH: [
    { unit: 'cm', factor: '1' },
    { unit: 'm', factor: '100' },
  ],
  COUNT: [
    { unit: 'pcs', factor: '1' },
    { unit: 'dozen', factor: '12' },
  ],
};

export const MEASURE_TYPES: readonly StockMeasureType[] = ['WEIGHT', 'VOLUME', 'LENGTH', 'COUNT'];

export function baseUnitOf(measureType: StockMeasureType): string {
  return STANDARD_UNITS[measureType][0]!.unit;
}

const DECIMAL = /^(0|[1-9]\d{0,14})(\.\d{1,4})?$/;

/** A Runtime decimal string: 0 or more, up to 4 decimals. */
export function isStockDecimal(value: string): boolean {
  return DECIMAL.test(value.trim());
}

export function isPositiveStockDecimal(value: string): boolean {
  const trimmed = value.trim();
  return isStockDecimal(trimmed) && /[1-9]/.test(trimmed);
}

/**
 * Formats a decimal string for display (id-ID: 1.250,5; en: 1,250.5), at most 4 decimals and
 * without trailing zeros. String based: quantities never pass through a JavaScript number.
 */
export function formatQuantity(value: string, locale: 'id' | 'en'): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return value;
  const [, sign, whole, fraction = ''] = match;
  const group = locale === 'id' ? '.' : ',';
  const point = locale === 'id' ? ',' : '.';
  const integer = whole!.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const decimals = fraction.slice(0, 4).replace(/0+$/, '');
  return `${sign}${integer}${decimals ? point + decimals : ''}`;
}
