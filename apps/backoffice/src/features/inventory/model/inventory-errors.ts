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
    "This stock profile can't be deleted because the item already has stock movements.",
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
};

export interface InventoryFailure {
  code: string;
  message: string;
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
  let message: string;
  if (known) message = copy(known);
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
  return { code, message, conflict: code === 'VERSION_CONFLICT' };
}
