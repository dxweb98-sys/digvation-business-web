import type { PurchaseOrder } from '../api/purchase-order-api';
import type { LineDraft } from '../ui/document-lines';

import { isPositiveStockDecimal } from './stock-units';
import { multiplyDecimal } from './unit-chain';

/** The editable lines of an order, in the unit and price it was ordered with. */
export function draftLinesOf(order: PurchaseOrder, key: () => string): LineDraft[] {
  return order.lines.map((line) => ({
    key: key(),
    catalogItemId: line.catalogItemId,
    stockProfileId: line.stockProfileId,
    quantity: line.quantity,
    unit: line.unitId ? `unit:${line.unitId}` : `std:${line.unitName}`,
    price: line.unitPrice ?? '',
    measured: '',
  }));
}

const SCALE = 4;

const scaledUnits = (value: string) => {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(`${whole}${fraction.padEnd(SCALE, '0').slice(0, SCALE)}`);
};

/** Sum of quantity × price over the lines that have both; decimal string, never a JS number. */
export function orderTotal(lines: readonly Pick<LineDraft, 'quantity' | 'price'>[]): string {
  const sum = lines.reduce(
    (total, line) =>
      isPositiveStockDecimal(line.quantity) && isPositiveStockDecimal(line.price)
        ? total + scaledUnits(multiplyDecimal(line.quantity.trim(), line.price.trim()))
        : total,
    0n,
  );
  const digits = sum.toString().padStart(SCALE + 1, '0');
  const whole = digits.slice(0, -SCALE);
  const fraction = digits.slice(-SCALE).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}
