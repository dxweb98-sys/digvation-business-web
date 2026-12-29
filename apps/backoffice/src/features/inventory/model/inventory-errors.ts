import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import type { InventoryCopy } from '../localization/use-inventory-localization';

/**
 * Runtime returns a stable code and an English message; the Web shows the copy-table text for
 * the code. Two codes carry a value in the message ({unit}, {units}), and
 * UNIT_CHAIN_NOT_ANCHORED has two cases that only the message tells apart.
 */
const MESSAGE_BY_CODE: Record<string, string> = {
  INVENTORY_COSTING_METHOD_UNAVAILABLE: 'FIFO is not available yet. Use moving average.',
  INVENTORY_PLACEMENT_UNAVAILABLE:
    'Separate placement is not available yet. Use Compact placement.',
  OWNER_REQUIRED: 'Only the owner can change the cost method.',
  STOCK_PROFILE_PRODUCT_REQUIRED: 'Only Products can have stock. Services use materials instead.',
  STOCK_PROFILE_VARIANT_REQUIRED: 'This item has variants. Set up stock for each variant.',
  STOCK_PROFILE_LOCKED:
    "This stock profile can't be deleted because the item already has stock movements or stock documents.",
  UNIT_LOCKED: "This unit is used in posted stock documents and can't be changed.",
  STOCK_UNIT_NOT_FOUND: 'This unit does not exist for this item.',
  UNIT_NAME_INVALID: 'Enter a unit name of up to 32 characters.',
  UNIT_LIMIT_REACHED: 'An item can have at most 20 packaging units.',
  STOCK_MEASURE_TYPE_INVALID: 'Choose a measure: Weight, Volume, Length, or Count.',
  MINIMUM_STOCK_INVALID: 'Minimum stock must be 0 or more, with up to 4 decimal places.',
  MINIMUM_STOCK_LOCATION_DUPLICATE: 'Each location can have only one minimum stock.',
  MINIMUM_STOCK_LOCATION_INVALID: 'Choose an active location of this business.',
  BASE_UNIT_LOCKED: 'The measure is locked because this item already has stock movements.',
  UNIT_CHAIN_LOOP: 'A unit cannot refer back to itself. Check the Of unit column.',
  UNIT_QUANTITY_INVALID: 'Contains must be greater than zero, with up to 4 decimals. Example: 60',
  // Suppliers and purchase orders (DIG-267)
  SUPPLIER_NOT_FOUND: 'Choose a supplier from the supplier list.',
  SUPPLIER_INACTIVE: 'This supplier is no longer active. Choose another supplier.',
  SUPPLIER_NOT_ALLOWED: 'An opening balance has no supplier.',
  PURCHASE_ORDER_STATE_INVALID: 'This order cannot be changed in its current state.',
  PURCHASE_ORDER_DATE_IN_FUTURE: 'The order date cannot be later than today.',
  PURCHASE_ORDER_LINE_DUPLICATE: 'Each item can appear only once in an order.',
  PURCHASE_ORDER_NOT_RECEIVABLE: 'This order cannot receive goods in its current state.',
  PURCHASE_ORDER_LINE_NOT_FOUND: 'This line is not part of this order.',
  PURCHASE_RECEIPT_EXCEEDS_ORDER: 'The quantity received is more than what was ordered.',
  // Stock documents and counts (DIG-264)
  OPENING_BALANCE_EXISTS:
    'This item already has an opening balance at this location. Use an adjustment to change the quantity.',
  STOCK_PRICE_NOT_PERMITTED:
    'You cannot enter purchase prices. Save the document as waiting for price.',
  STOCK_PRICE_REQUIRED: 'Fill in the price. Example: 85000',
  STOCK_PRICE_INVALID: 'Price must be greater than zero. Example: 750000',
  STOCK_DOCUMENT_PRICE_MISSING: 'Fill in the price of every line before posting.',
  STOCK_NOT_TRACKED: 'This item is not tracked in stock.',
  STOCK_MEASURED_QUANTITY_NOT_APPROXIMATE:
    'A measured amount can only replace an approximate unit.',
  STOCK_DOCUMENT_LINE_DUPLICATE: 'Each item can appear only once in a document.',
  STOCK_DOCUMENT_TYPE_UNSUPPORTED: 'This action is not available for this document.',
  STOCK_ADJUSTMENT_REASON_INCOMPATIBLE: 'The reason does not fit this adjustment type.',
  STOCK_ADJUSTMENT_REASON_UNAVAILABLE: 'Choose an available reason.',
  STOCK_ADJUSTMENT_REASON_INACTIVE: 'This reason is no longer active. Choose another reason.',
  STOCK_ADJUSTMENT_REASON_NAME_TAKEN: 'This reason name is already used.',
  STOCK_ADJUSTMENT_REASON_NOT_FOUND: 'This reason does not exist.',
  STOCK_ADJUSTMENT_REVIEW_STALE: 'Stock changed since the review. Review it again.',
  STOCK_ADJUSTMENT_VALUATION_MISSING: 'Some added items have no cost price yet.',
  STOCK_ADJUSTMENT_ACKNOWLEDGMENT_REQUIRED: 'Check the items that may already be counted.',
  ADJUSTMENT_BELOW_ZERO: 'An adjustment cannot take stock below zero.',
  VERSION_CONFLICT: 'This document was changed by someone else.',
  IDEMPOTENCY_CONFLICT: 'This request was already sent with different content. Try again.',
  STOCK_LOCATION_INVALID: 'Choose an active location of this business.',
  STOCK_DOCUMENT_POSTED: 'This stock document is already posted and cannot be changed.',
  STOCK_DOCUMENT_NOT_FOUND: 'This stock document does not exist.',
  STOCK_DOCUMENT_LINE_NOT_FOUND: 'This line is not part of this stock document.',
  STOCK_DOCUMENT_DATE_IN_FUTURE: 'The date cannot be in the future.',
  STOCK_COUNT_NOT_FOUND: 'This stock count does not exist.',
  STOCK_COUNT_LINE_NOT_FOUND: 'This item is not part of this stock count.',
  STOCK_COUNT_ENTRY_DUPLICATE: 'Enter each item once.',
  STOCK_COUNT_ITEM_INVALID: 'Choose tracked items of this business.',
  STOCK_COUNT_EMPTY: 'Choose at least one tracked item to count.',
  STOCK_COUNT_INCOMPLETE: 'Enter a counted quantity for every item before posting.',
  STOCK_COUNT_CONFIRMATION_REQUIRED: 'Confirm the variances before posting.',
};

/**
 * Codes with more than one Runtime message: the English message picks the copy row, and an
 * unknown message falls back to the first row.
 */
const MESSAGES_BY_CODE: Record<string, readonly string[]> = {
  STOCK_LINE_UNIT_INVALID: [
    'This unit does not exist for this item.',
    'Choose one unit for this line.',
  ],
  STOCK_LINE_QUANTITY_INVALID: ['Quantity must be greater than zero.', 'Quantity is too large.'],
  STOCK_COUNT_STATE_INVALID: [
    'This stock count is already posted and cannot be changed.',
    'This stock count is cancelled.',
    'This stock count is not in the right step for this action.',
  ],
};

export interface InventoryFailure {
  code: string;
  message: string;
  /** Runtime error details, for example ADJUSTMENT_BELOW_ZERO {stockProfileId, available, requested}. */
  details: Record<string, unknown> | null;
  /** Version conflicts reload the data and use the existing warning pattern. */
  conflict: boolean;
}

export function inventoryFailure(
  error: unknown,
  copy: InventoryCopy,
  baseUnit: string,
): InventoryFailure {
  const value = error && typeof error === 'object' ? (error as Record<string, unknown>) : {};
  const runtimeMessage = typeof value.message === 'string' ? value.message : '';
  const normalized = normalizeBackofficeApiError(error, copy('Could not save. Try again.'));
  const { code } = normalized;
  const known = MESSAGE_BY_CODE[code];
  const several = MESSAGES_BY_CODE[code];
  let message: string;
  if (known) message = copy(known);
  else if (several) message = copy(several.find((text) => text === runtimeMessage) ?? several[0]!);
  else if (code === 'UNIT_CHAIN_NOT_ANCHORED')
    message = runtimeMessage.startsWith('Choose one unit')
      ? copy('Choose one unit that this unit contains.')
      : copy('The smallest packaging unit must point to {unit}.', { unit: baseUnit });
  else if (code === 'UNIT_NAME_DUPLICATE')
    message = copy('A unit named "{unit}" already exists for this item.', {
      unit: /"(.*)"/.exec(runtimeMessage)?.[1] ?? '',
    });
  else if (code === 'UNIT_CROSS_MEASURE')
    message = copy('Choose {units} or another packaging unit of this item.', {
      units: /^Choose (.+) or another/.exec(runtimeMessage)?.[1] ?? baseUnit,
    });
  else message = copy(normalized.safeMessage);
  const details =
    value.details && typeof value.details === 'object'
      ? (value.details as Record<string, unknown>)
      : null;
  return { code, message, details, conflict: code === 'VERSION_CONFLICT' };
}
