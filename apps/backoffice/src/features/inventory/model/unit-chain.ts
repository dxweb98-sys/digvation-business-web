import type { StockUnitDraft } from './stock-profile-draft';
import { STANDARD_PREFIX } from './stock-profile-draft';
import { formatQuantity, isPositiveStockDecimal } from './stock-units';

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

/**
 * The resolved chain lines of a draft ("1 karton = 12 pack = 240 pcs"), one per top unit (a unit
 * no other unit contains). A step through an Approximate unit, and every step after it, shows
 * "≈" (decision 12). Incomplete or looping rows are left out until they are valid.
 */
export function unitChainLines(
  units: readonly StockUnitDraft[],
  standardFactors: ReadonlyMap<string, string>,
  baseUnit: string,
  locale: 'id' | 'en',
): string[] {
  const byKey = new Map(units.map((unit) => [unit.key, unit]));
  const contained = new Set(units.map((unit) => unit.of));
  const lines: string[] = [];
  for (const top of units) {
    if (contained.has(top.key)) continue;
    const parts = [`1 ${top.name.trim()}`];
    let amount = '1';
    let approximate = false;
    let current: StockUnitDraft | undefined = top;
    const seen = new Set<string>();
    let valid = true;
    while (current) {
      if (
        seen.has(current.key) ||
        !current.name.trim() ||
        !isPositiveStockDecimal(current.quantity)
      ) {
        valid = false;
        break;
      }
      seen.add(current.key);
      amount = multiplyDecimal(amount, current.quantity.trim());
      if (current.unitType === 'APPROXIMATE') approximate = true;
      const sign = approximate ? '≈' : '=';
      if (current.of.startsWith(STANDARD_PREFIX)) {
        const standard = current.of.slice(STANDARD_PREFIX.length);
        const factor = standardFactors.get(standard);
        if (!factor) {
          valid = false;
          break;
        }
        parts.push(`${sign} ${formatQuantity(amount, locale)} ${standard}`);
        if (standard !== baseUnit)
          parts.push(
            `${sign} ${formatQuantity(multiplyDecimal(amount, factor), locale)} ${baseUnit}`,
          );
        current = undefined;
      } else {
        const next = byKey.get(current.of);
        if (!next) {
          valid = false;
          break;
        }
        parts.push(`${sign} ${formatQuantity(amount, locale)} ${next.name.trim()}`);
        current = next;
      }
    }
    if (valid && units.length) lines.push(parts.join(' '));
  }
  return lines;
}
