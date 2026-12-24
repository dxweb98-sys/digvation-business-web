import type { ApiClient } from '@digvation/business-api';

import { buildQueryString } from '../../../shared/api/build-query-string';

import type {
  ActorView,
  DocumentLineInput,
  StockDocument,
  StockItemView,
} from './stock-ledger-api';

/**
 * Runtime purchase orders (/api/v1/inventory/purchase-orders). Prices and totals come back only
 * with inventory:read-cost, so every money field is optional and rendered only when present.
 */
export type PurchaseOrderStatus =
  'DRAFT' | 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';

export type PurchaseOrderCancelReason =
  'WRONG_ENTRY' | 'NOT_BUYING' | 'SUPPLIER_UNAVAILABLE' | 'OTHER';

export interface PurchaseOrderLine extends StockItemView {
  id: string;
  position: number;
  quantity: string;
  unitId: string | null;
  unitName: string;
  factorToBase: string;
  approximate: boolean;
  baseQuantity: string;
  receivedBaseQuantity: string;
  /** Per ordered unit. */
  unitPrice?: string;
  total?: string;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  sellingLocationId: string;
  sellingLocationName: string;
  supplier: { id: string; name: string };
  /** YYYY-MM-DD, business timezone. */
  orderDate: string;
  orderedAt: string | null;
  /** Set when a partly received order was closed with goods still missing. */
  closedShortAt: string | null;
  /** Set only on a cancelled order: why, who and when. */
  cancellation: {
    reason: PurchaseOrderCancelReason;
    note: string | null;
    at: string;
    by: ActorView;
  } | null;
  note: string | null;
  createdBy: ActorView;
  createdAt: string;
  version: number;
  lines: PurchaseOrderLine[];
  total?: string;
}

export interface PurchaseOrderPage {
  items: PurchaseOrder[];
  total: number;
  limit: number;
  offset: number;
}

export interface PurchaseOrderInput {
  supplierId: string;
  orderDate?: string;
  note?: string | null;
  lines: (DocumentLineInput & { unitPrice: string })[];
}

/** Cards above Pesanan pembelian; the values come only with the cost permission. */
export interface PurchaseOrderSummary {
  draft: number;
  waiting: number;
  partiallyReceived: number;
  receivedThisMonth: number;
  outstandingValue?: string;
  receivedThisMonthValue?: string | null;
}

const BASE = '/api/v1/inventory/purchase-orders';

export class PurchaseOrderApi {
  constructor(private readonly client: ApiClient) {}

  list(query: {
    status?: PurchaseOrderStatus;
    supplierId?: string;
    search?: string;
    limit: number;
    offset: number;
  }) {
    return this.client.get<PurchaseOrderPage>(
      `${BASE}?${buildQueryString({
        ...(query.status ? { status: query.status } : {}),
        ...(query.supplierId ? { supplierId: query.supplierId } : {}),
        ...(query.search ? { search: query.search } : {}),
        limit: query.limit,
        offset: query.offset,
      })}`,
    );
  }

  summary() {
    return this.client.get<PurchaseOrderSummary>(`${BASE}/summary`);
  }

  get(id: string) {
    return this.client.get<PurchaseOrder>(`${BASE}/${id}`);
  }

  create(input: PurchaseOrderInput & { sellingLocationId: string }) {
    return this.client.post<PurchaseOrder>(BASE, input);
  }

  update(order: Pick<PurchaseOrder, 'id' | 'version'>, input: PurchaseOrderInput) {
    return this.client.patch<PurchaseOrder>(`${BASE}/${order.id}`, {
      expectedVersion: order.version,
      ...input,
    });
  }

  remove(order: Pick<PurchaseOrder, 'id' | 'version'>) {
    return this.client.delete<void>(`${BASE}/${order.id}?expectedVersion=${order.version}`);
  }

  order(order: Pick<PurchaseOrder, 'id' | 'version'>) {
    return this.transition(order, 'order');
  }

  cancel(
    order: Pick<PurchaseOrder, 'id' | 'version'>,
    input: { reason: PurchaseOrderCancelReason; note?: string },
  ) {
    return this.client.post<PurchaseOrder>(`${BASE}/${order.id}/cancel`, {
      expectedVersion: order.version,
      ...input,
    });
  }

  close(order: Pick<PurchaseOrder, 'id' | 'version'>) {
    return this.transition(order, 'close');
  }

  /** Goods that arrived against an ordered order; Runtime posts a receipt linked to the order. */
  receive(
    order: Pick<PurchaseOrder, 'id' | 'version'>,
    input: {
      documentDate?: string;
      note?: string;
      lines: { purchaseOrderLineId: string; quantity: string }[];
    },
  ) {
    return this.client.post<StockDocument>(`${BASE}/${order.id}/receipts`, {
      expectedVersion: order.version,
      ...input,
    });
  }

  private transition(order: Pick<PurchaseOrder, 'id' | 'version'>, action: string) {
    return this.client.post<PurchaseOrder>(`${BASE}/${order.id}/${action}`, {
      expectedVersion: order.version,
    });
  }
}
