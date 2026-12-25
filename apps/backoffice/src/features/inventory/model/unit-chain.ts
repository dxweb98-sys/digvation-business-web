import type { StockUnitDraft } from './stock-profile-draft';
import { STANDARD_PREFIX } from './stock-profile-draft';
import { isPositiveStockDecimal } from './stock-units';

/** Exact product of two non-negative decimal strings (BigInt, no floating point). */
export function multiplyDecimal(left: string, right: string): string {
  const scaled = (value: string) => {
    const [whole, fraction = ''] = value.split('.');
    return { digits: BigInt(`${whole}${fraction}` || '0'), scale: fraction.length };
  };
  const a = scaled(left);
  const b = scaled(right);
  const scale = a.scale + b.scale;
  const text = (a.digits * b.digits).toString().padStart(scale + 1, '0');
  if (!scale) return text;
  const result = `${text.slice(0, -scale)}.${text.slice(-scale)}`.replace(/\.?0+$/, '');
  return result || '0';
}

/** Exact factor of one packaging unit to the base unit, or null while its chain is incomplete or loops. */
export function unitFactorToBase(
  unit: StockUnitDraft,
  units: readonly StockUnitDraft[],
  standardFactors: ReadonlyMap<string, string>,
): string | null {
  const byKey = new Map(units.map((candidate) => [candidate.key, candidate]));
  const seen = new Set<string>();
  let amount = '1';
  let current: StockUnitDraft | undefined = unit;
  while (current) {
    if (seen.has(current.key) || !isPositiveStockDecimal(current.quantity)) return null;
    seen.add(current.key);
    amount = multiplyDecimal(amount, current.quantity.trim());
    if (current.of.startsWith(STANDARD_PREFIX)) {
      const factor = standardFactors.get(current.of.slice(STANDARD_PREFIX.length));
      return factor ? multiplyDecimal(amount, factor) : null;
    }
    current = byKey.get(current.of);
  }
  return null;
}

/** True when following `of` from this unit comes back to it. */
export function unitLoops(unit: StockUnitDraft, units: readonly StockUnitDraft[]): boolean {
  const byKey = new Map(units.map((candidate) => [candidate.key, candidate]));
  const seen = new Set<string>();
  let current = byKey.get(unit.of);
  while (current) {
    if (current.key === unit.key) return true;
    if (seen.has(current.key)) return false;
    seen.add(current.key);
    current = byKey.get(current.of);
  }
  return false;
}
