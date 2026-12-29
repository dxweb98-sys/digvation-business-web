import type { PurchaseOrder, PurchaseOrderLine } from '../api/purchase-order-api';
import type { LineDraft } from '../ui/document-lines';

import { divideDecimal } from './stock-quantity';
import { isPositiveStockDecimal } from './stock-units';
import { multiplyDecimal } from './unit-chain';

/** The editable lines of an order, in the unit and price it was ordered with. */
export function draftLinesOf(order: PurchaseOrder, key: () => string): LineDraft[] {
  return order.lines.map((line) => ({
    confirmed: isPositiveStockDecimal(line.unitPrice ?? ''),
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
  return decimalText(sum);
}

export function adjustedQuantity(current: string, amount: string, direction: 'IN' | 'OUT') {
  const next = scaledUnits(current) + (direction === 'IN' ? 1n : -1n) * scaledUnits(amount);
  return next < 0n ? null : decimalText(next);
}

function decimalText(sum: bigint) {
  const digits = sum.toString().padStart(SCALE + 1, '0');
  const whole = digits.slice(0, -SCALE);
  const fraction = digits.slice(-SCALE).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** What is still to come on an order line, in the unit the line was ordered in. */
export function remainingInLineUnit(
  line: Pick<PurchaseOrderLine, 'baseQuantity' | 'receivedBaseQuantity' | 'factorToBase'>,
): string {
  const left = scaledUnits(line.baseQuantity) - scaledUnits(line.receivedBaseQuantity);
  if (left <= 0n) return '0';
  const digits = left.toString().padStart(SCALE + 1, '0');
  const base = `${digits.slice(0, -SCALE)}.${digits.slice(-SCALE)}`;
  return divideDecimal(base, line.factorToBase) ?? '0';
}

/** What has arrived on an order line, in the unit the line was ordered in. */
export function receivedInLineUnit(
  line: Pick<PurchaseOrderLine, 'receivedBaseQuantity' | 'factorToBase'>,
): string {
  return divideDecimal(line.receivedBaseQuantity, line.factorToBase) ?? '0';
}
