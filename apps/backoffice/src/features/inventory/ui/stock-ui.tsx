import { DBadge, type BadgeVariant } from '@digvation/ui';
import { useMemo, type ReactNode } from 'react';
import { useRuntime } from '@digvation/business-runtime';

import { useBusinessLocation } from '../../../app/providers/business-location-context';
import { canPerformBackofficeAction, type BackofficeAction } from '../../../auth/backoffice-access';
import { useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import { InventoryApi } from '../api/inventory-api';
import type { StockCount, StockMovementType, StockRow } from '../api/stock-ledger-api';
import { StockLedgerApi } from '../api/stock-ledger-api';
import { useInventoryLocalization } from '../localization/use-inventory-localization';

/** Board kit pieces shared by the stock, document, and count screens (docs/design/inventory). */

export const MOVEMENT_LABEL: Partial<Record<StockMovementType, string>> = {
  OPENING_BALANCE: 'Opening balance',
  RECEIPT: 'Receipt',
  PURCHASE_RECEIPT: 'Purchase receipt',
  SALE_ISSUE: 'Sale',
  SERVICE_CONSUMPTION: 'Service usage',
  SALE_REVERSAL_RETURN: 'Returned from cancellation',
  ADJUSTMENT: 'Adjustment',
  COUNT_VARIANCE: 'Count variance',
  PERIODIC_CONSUMPTION: 'Periodic usage',
};

export const DOCUMENT_LABEL = {
  OPENING_BALANCE: 'Opening balance',
  RECEIPT: 'Receipt',
  ADJUSTMENT: 'Adjustment',
} as const;

export const REASON_LABEL: Record<string, string> = {
  DAMAGED: 'Damaged',
  LOST: 'Lost',
  INTERNAL_USE: 'Internal use',
  CORRECTION: 'Correction',
  FOUND_AGAIN: 'Found again',
  RETURN: 'Returned goods',
  // A movement only says that the business's own reason was used; the document names it.
  TENANT_REASON: 'Business reason',
};

export const TRACKING_LABEL = {
  PER_TRANSACTION: 'Per transaction',
  PERIODIC: 'Periodic',
  NOT_TRACKED: 'Not tracked',
} as const;

const STATUS_META: Record<string, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'warning' },
  COUNTING: { label: 'Counting', variant: 'info' },
  POSTED: { label: 'Posted', variant: 'success' },
  SAVED: { label: 'Saved', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  WAITING_FOR_PRICE: { label: 'Waiting for price', variant: 'warning' },
  READY: { label: 'Ready to confirm', variant: 'info' },
};

export function docStatusLabel(value: string) {
  return STATUS_META[value]?.label ?? value;
}

export function DocStatus({ value }: { value: string }) {
  const { copy } = useInventoryLocalization();
  const meta = STATUS_META[value] ?? { label: value, variant: 'secondary' as const };
  return (
    <DBadge variant={meta.variant} className="whitespace-nowrap">
      {copy(meta.label)}
    </DBadge>
  );
}

/** A stock count reads Counting, Reviewing (every line counted), or Posted. */
export function CountStatus({ count }: { count: StockCount }) {
  const { copy } = useInventoryLocalization();
  if (count.status === 'POSTED') return <DBadge variant="success">{copy('Count posted')}</DBadge>;
  if (count.status === 'COUNTING' && count.lineCount > 0 && count.countedCount >= count.lineCount)
    return <DBadge variant="warning">{copy('Reviewing')}</DBadge>;
  if (count.status === 'COUNTING') return <DBadge variant="secondary">{copy('Counting')}</DBadge>;
  return <DocStatus value={count.status} />;
}

/** Runtime state OUT covers zero and below; the board badges below zero separately. */
export function stockBadge(row: Pick<StockRow, 'quantity' | 'state'>) {
  if (row.quantity.startsWith('-')) return { label: 'Below zero', variant: 'danger' as const };
  if (row.state === 'OUT') return { label: 'Out of stock', variant: 'danger' as const };
  if (row.state === 'LOW') return { label: 'Low stock', variant: 'warning' as const };
  return { label: 'In stock', variant: 'success' as const };
}

export function StockStateBadge({ row }: { row: Pick<StockRow, 'quantity' | 'state'> }) {
  const { copy } = useInventoryLocalization();
  const meta = stockBadge(row);
  return <DBadge variant={meta.variant}>{copy(meta.label)}</DBadge>;
}

/** A table cell pair: main text over a muted line. */
export function Stacked({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <span className="block min-w-0">
      <span className="block truncate text-[var(--color-text)]">{main}</span>
      {sub ? <span className="block truncate text-[var(--color-text)]">{sub}</span> : null}
    </span>
  );
}

export function itemLabel(row: { itemName: string; variantName: string | null }) {
  return row.variantName ? `${row.itemName} · ${row.variantName}` : row.itemName;
}

/**
 * Everything a stock screen needs from the session: the APIs, the active location, money
 * formatting in the business currency, and the permission checks. Cost fields are rendered only
 * when `canReadCost` is true; Runtime also leaves them out of the response without the permission.
 */
export function useStockScreen() {
  const { session, createApiClient } = useBackofficeAuth();
  const runtime = useRuntime();
  const location = useBusinessLocation();
  const localization = useInventoryLocalization();
  const client = useMemo(
    () => createApiClient(runtime.apiBaseUrl),
    [createApiClient, runtime.apiBaseUrl],
  );
  const ledger = useMemo(() => new StockLedgerApi(client), [client]);
  const inventory = useMemo(() => new InventoryApi(client), [client]);
  const can = (action: BackofficeAction) =>
    Boolean(session && canPerformBackofficeAction(session, action));
  const currency = session?.business.currency ?? 'IDR';
  return {
    ...localization,
    client,
    ledger,
    inventory,
    can,
    canReadCost: can('readStockCost'),
    locationId: location.selectedLocationId,
    locations: location.locations,
    locationName: (id: string) => {
      const found = location.locations.find((l) => l.id === id);
      return found?.displayName ?? found?.name ?? found?.code ?? '';
    },
    money: (amount: string) => localization.formatMoney(amount, currency),
  };
}
