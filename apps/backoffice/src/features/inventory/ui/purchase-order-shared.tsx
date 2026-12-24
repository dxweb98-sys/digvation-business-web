import { DBadge, useToast, type BadgeVariant } from '@digvation/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import {
  PurchaseOrderApi,
  type PurchaseOrder,
  type PurchaseOrderStatus,
} from '../api/purchase-order-api';
import { inventoryFailure } from '../model/inventory-errors';
import { remainingInLineUnit } from '../model/purchase-order-draft';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import { useStockScreen } from './stock-ui';

export const purchaseOrderKeys = { all: ['inventory', 'purchase-orders'] as const };

const STATUS_META: Record<PurchaseOrderStatus, { label: string; variant: BadgeVariant }> = {
  DRAFT: { label: 'Draft', variant: 'secondary' },
  ORDERED: { label: 'Ordered', variant: 'warning' },
  PARTIALLY_RECEIVED: { label: 'Partly received', variant: 'warning' },
  RECEIVED: { label: 'Received', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
};

export const PURCHASE_ORDER_STATUSES = Object.keys(STATUS_META) as PurchaseOrderStatus[];

export function purchaseOrderStatusLabel(status: PurchaseOrderStatus) {
  return STATUS_META[status].label;
}

export function PurchaseOrderStatusBadge({ status }: { status: PurchaseOrderStatus }) {
  const { copy } = useInventoryLocalization();
  return (
    <DBadge variant={STATUS_META[status].variant} className="whitespace-nowrap">
      {copy(STATUS_META[status].label)}
    </DBadge>
  );
}

/** The purchase order API, and the refresh and failure handling every order dialog shares. */
export function usePurchaseOrderScreen() {
  const screen = useStockScreen();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => new PurchaseOrderApi(screen.client), [screen.client]);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: purchaseOrderKeys.all });
  };
  /** Returns true when the failure was a version conflict, so the caller reloads. */
  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return false;
    const failure = inventoryFailure(error, screen.copy, '');
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    if (failure.conflict) refresh();
    return failure.conflict;
  };
  return { ...screen, api, showToast, queryClient, refresh, fail };
}

/** The one line under the order number: when it was ordered and how far receiving has come. */
export function purchaseOrderSummary(
  order: PurchaseOrder,
  copy: (key: string, params?: Record<string, string>) => string,
  formatDate: (value: string) => string,
) {
  const date = formatDate(order.orderDate);
  const complete = order.lines.filter((line) => remainingInLineUnit(line) === '0').length;
  switch (order.status) {
    case 'DRAFT':
      return copy('Draft from {date}. Not sent to the supplier yet.', { date });
    case 'ORDERED':
      return copy('Ordered {date}. Waiting for the goods.', { date });
    case 'PARTIALLY_RECEIVED':
      return copy('Ordered {date}. Still waiting for {open} of {total} items.', {
        date,
        open: String(order.lines.length - complete),
        total: String(order.lines.length),
      });
    case 'RECEIVED':
      return copy('Ordered {date}. All goods received.', { date });
    case 'CANCELLED':
      return copy('Ordered {date}. This order was cancelled.', { date });
  }
}
