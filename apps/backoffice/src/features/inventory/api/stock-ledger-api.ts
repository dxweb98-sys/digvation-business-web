import type { ApiClient } from '@digvation/business-api';

import { buildQueryString } from '../../../shared/api/build-query-string';

import type { StockTrackingMethod } from './inventory-api';

/**
 * Runtime Inventory stock ledger (/api/v1/inventory, DIG-264). Prices, costs, and values are
 * present only when the caller holds inventory:read-cost; Runtime leaves them out otherwise, so
 * every cost field is optional here and the UI renders it only when it exists.
 */

export type StockState = 'IN_STOCK' | 'LOW' | 'OUT';
export type StockDocumentType = 'OPENING_BALANCE' | 'RECEIPT' | 'ADJUSTMENT';
export type StockDocumentStatus = 'WAITING_FOR_PRICE' | 'POSTED';
export type StockAdjustmentDirection = 'IN' | 'OUT';
export type StockAdjustmentReason =
  'DAMAGED' | 'LOST' | 'INTERNAL_USE' | 'CORRECTION' | 'FOUND_AGAIN' | 'RETURN';
export type StockCountStatus = 'DRAFT' | 'COUNTING' | 'POSTED' | 'CANCELLED';
/** The opening balance of an item at a location (decision 22). */
export type OpeningBalanceStatus = 'NONE' | 'WAITING_FOR_PRICE' | 'POSTED';
export type StockHistoryType = StockDocumentType | 'STOCK_COUNT';
export type StockMovementType =
  | 'OPENING_BALANCE'
  | 'RECEIPT'
  | 'PURCHASE_RECEIPT'
  | 'SALE_ISSUE'
  | 'SERVICE_CONSUMPTION'
  | 'SALE_REVERSAL_RETURN'
  | 'ADJUSTMENT'
  | 'COUNT_VARIANCE'
  | 'PERIODIC_CONSUMPTION'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN';

export interface ActorView {
  id: string;
  display: string | null;
}

export interface StockItemView {
  stockProfileId: string;
  catalogItemId: string;
  catalogVariantId: string | null;
  itemName: string;
  itemCode: string;
  variantName: string | null;
  categoryName: string | null;
  baseUnit: string;
  trackingMethod: StockTrackingMethod;
}

export interface StockRow extends StockItemView {
  sellingLocationId: string;
  /** Base unit, decimal string. */
  quantity: string;
  /** False while the item has no cost price, so an adjustment of it has to wait. */
  hasValuation?: boolean;
  minimumStock: string | null;
  state: StockState;
  /** An opening balance (posted or waiting for price) exists at this location. */
  openingBalanceStatus: OpeningBalanceStatus;
  /** Whole packaging units from the largest down, then the base remainder (decision 12). */
  packaging: { unitName: string; quantity: string }[];
  averageCost?: string;
  value?: string;
}

export interface StockList {
  sellingLocationId: string;
  summary: {
    items: number;
    low: number;
    out: number;
    value?: string;
  };
  items: StockRow[];
}

export interface StockMovement {
  id: string;
  type: StockMovementType;
  /** Signed, base unit. */
  quantity: string;
  quantityAfter: string;
  sourceType: string;
  sourceDocumentId: string;
  sourceNumber: string;
  actor: ActorView;
  reason: string | null;
  note: string | null;
  sellingLocationId: string;
  occurredAt: string;
  unitCost?: string;
  value?: string;
}

export interface StockCard {
  stockProfileId: string;
  baseUnit: string;
  total: number;
  limit: number;
  offset: number;
  firstBelowZero: StockMovement | null;
  items: StockMovement[];
}

export interface StockDocumentLine extends StockItemView {
  id: string;
  position: number;
  quantity: string;
  unitId: string | null;
  unitName: string;
  factorToBase: string;
  approximate: boolean;
  measuredBaseQuantity: string | null;
  baseQuantity: string;
  unitPrice?: string | null;
  unitCost?: string | null;
  value?: string | null;
  /** Adjustment lines only. Stock facts are in the base unit, projected while the document waits. */
  direction?: StockAdjustmentDirection;
  reason?: { code: StockAdjustmentReason | null; id: string | null; name: string | null };
  hasValuation?: boolean;
  stockBefore?: string;
  stockAfter?: string;
}

/** A waiting adjustment: READY once every added item has a cost. Null or absent once posted. */
export type AdjustmentConfirmationState = 'AWAITING_COST' | 'READY';

export interface AdjustmentReview {
  documentId: string;
  version: number;
  reviewToken: string;
  confirmationState: AdjustmentConfirmationState;
  lines: AdjustmentReviewLine[];
}

export interface AdjustmentReviewLine {
  lineId: string;
  stockProfileId: string;
  currentQuantity: string;
  signedQuantity: string;
  projectedQuantity: string;
  hasValuation: boolean;
  blockers: ('VALUATION_MISSING' | 'INSUFFICIENT_STOCK' | 'NOT_TRACKED')[];
  requiresAcknowledgment: boolean;
  openingBalance: {
    status: 'POSTED' | 'WAITING_FOR_PRICE';
    documentNumber: string;
    postedAt: string | null;
    quantity: string;
  } | null;
  stockCounts: {
    countId: string;
    countNumber: string;
    postedAt: string;
    countedAt: string;
    countedQuantity: string;
    varianceQuantity: string;
    /** PERIODIC_CONSUMPTION: the shortfall is usage, not a variance. */
    movementType?: StockMovementType | null;
  }[];
}

export interface StockDocument {
  id: string;
  type: StockDocumentType;
  number: string;
  status: StockDocumentStatus;
  sellingLocationId: string;
  sellingLocationName: string;
  reference: string | null;
  /** The supplier chosen from the supplier list; null when none was chosen. */
  supplier?: { id: string; name: string } | null;
  /** The purchase order this receipt was received against; null for a manual document. */
  purchaseOrder?: { id: string; number: string } | null;
  /** YYYY-MM-DD, information only. */
  documentDate: string | null;
  direction: StockAdjustmentDirection | null;
  reason: string | null;
  note: string | null;
  createdBy: ActorView;
  createdAt: string;
  postedBy: ActorView | null;
  postedAt: string | null;
  version: number;
  lineCount: number;
  value?: string | null;
  confirmationState?: AdjustmentConfirmationState | null;
  lines?: StockDocumentLine[];
}

export interface AdjustmentReasonRecord {
  id: string;
  direction: StockAdjustmentDirection;
  name: string;
  active: boolean;
  version: number;
}

export interface AdjustmentLineInput {
  stockProfileId: string;
  quantity: string;
  unitId?: string;
  standardUnit?: string;
  direction: StockAdjustmentDirection;
  reason?: StockAdjustmentReason;
  reasonId?: string;
}

export interface StockCountLine extends StockItemView {
  id: string;
  position: number;
  enteredQuantity: string | null;
  unitId: string | null;
  unitName: string | null;
  countedQuantity: string | null;
  countedAt: string | null;
  countedBy: ActorView | null;
  /** Absent while the count is blind (DRAFT, COUNTING outside review). */
  systemQuantity?: string | null;
  varianceQuantity?: string | null;
  varianceValue?: string | null;
  movementType?: StockMovementType | null;
  periodic?: { opening: string; received: string; since: string | null };
}

export interface StockCount {
  id: string;
  number: string;
  status: StockCountStatus;
  sellingLocationId: string;
  sellingLocationName: string;
  allItems: boolean;
  categoryNames: string[];
  note: string | null;
  createdBy: ActorView;
  createdAt: string;
  startedAt: string | null;
  postedBy: ActorView | null;
  postedAt: string | null;
  cancelledAt: string | null;
  version: number;
  lineCount: number;
  countedCount: number;
  /** COUNT_VARIANCE lines (signed); with inventory:read-cost only. */
  varianceValue?: string | null;
  /** PERIODIC_CONSUMPTION lines as a positive amount; with inventory:read-cost only. */
  usedValue?: string | null;
  lines?: StockCountLine[];
}

/** One Riwayat row: a stock document, or a stock count once it is finished. */
export interface StockHistoryEntry {
  kind: 'DOCUMENT' | 'COUNT';
  id: string;
  type: StockHistoryType;
  number: string;
  status: StockDocumentStatus;
  /** YYYY-MM-DD in the business timezone. */
  date: string;
  /** When it was recorded; the list shows the time next to the date. */
  recordedAt?: string;
  sellingLocationId: string;
  sellingLocationName: string;
  reference?: string | null;
  note?: string | null;
  allItems?: boolean;
  categoryNames?: string[];
  lineCount: number;
  /** First line's item; the list shows it with the number of other items. */
  firstItemName?: string | null;
  recordedBy: ActorView;
  value?: string | null;
  usedValue?: string | null;
  confirmationState?: AdjustmentConfirmationState | null;
}

/** Cards above Riwayat; the values come only with the cost permission. */
export interface HistorySummary {
  days: number;
  documents: number;
  receipts: number;
  adjustments: number;
  counts: number;
  waitingForPrice: number;
  adjustmentValue?: string | null;
  receiptValue?: string | null;
}

/** Cards above Hitung stok. */
export interface CountSummary {
  inProgress: number;
  reviewing: number;
  last: {
    number: string;
    postedAt: string | null;
    allItems: boolean;
    categoryNames: string[];
    differingLines: number;
    varianceValue?: string | null;
  } | null;
}

export interface DocumentLineInput {
  stockProfileId: string;
  quantity: string;
  unitId?: string;
  standardUnit?: string;
  unitPrice?: string;
  measuredBaseQuantity?: string;
}

interface Page<T> {
  items: T[];
  limit: number;
  offset: number;
}

const BASE = '/api/v1/inventory';

export class StockLedgerApi {
  constructor(private readonly client: ApiClient) {}

  listStock(sellingLocationId: string) {
    return this.client.get<StockList>(`${BASE}/stock?${buildQueryString({ sellingLocationId })}`);
  }

  stockCard(stockProfileId: string, sellingLocationId: string, limit: number, offset: number) {
    return this.client.get<StockCard>(
      `${BASE}/stock-profiles/${stockProfileId}/stock-card?${buildQueryString({ sellingLocationId, limit, offset })}`,
    );
  }

  listDocuments(query: {
    type?: StockDocumentType;
    status?: StockDocumentStatus;
    sellingLocationId?: string;
    limit: number;
    offset: number;
  }) {
    return this.client.get<Page<StockDocument>>(
      `${BASE}/stock-documents?${buildQueryString(query)}`,
    );
  }

  listHistory(query: {
    type?: StockHistoryType;
    status?: StockDocumentStatus;
    q?: string;
    sellingLocationId?: string;
    limit: number;
    offset: number;
  }) {
    return this.client.get<Page<StockHistoryEntry> & { total: number }>(
      `${BASE}/stock-history?${buildQueryString(query)}`,
    );
  }

  historySummary(sellingLocationId: string) {
    return this.client.get<HistorySummary>(
      `${BASE}/stock-history/summary?${buildQueryString({ sellingLocationId })}`,
    );
  }

  countSummary(sellingLocationId: string) {
    return this.client.get<CountSummary>(
      `${BASE}/stock-counts/summary?${buildQueryString({ sellingLocationId })}`,
    );
  }

  getDocument(id: string) {
    return this.client.get<StockDocument>(`${BASE}/stock-documents/${id}`);
  }

  createDocument(
    kind: 'opening-balances' | 'receipts',
    input: {
      sellingLocationId: string;
      documentDate?: string;
      reference?: string;
      note?: string;
      supplierId?: string;
      lines: DocumentLineInput[];
    },
  ) {
    return this.client.post<StockDocument>(`${BASE}/stock-documents/${kind}`, input);
  }

  /** The key makes a retry of the same request return the first document, not a second one. */
  createAdjustment(
    input: {
      sellingLocationId: string;
      documentDate?: string;
      note?: string;
      lines: AdjustmentLineInput[];
    },
    idempotencyKey: string,
  ) {
    return this.client.post<StockDocument>(`${BASE}/stock-documents/adjustments`, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  /** Replaces the note and lines of a waiting adjustment; it never posts. */
  updateAdjustment(
    document: Pick<StockDocument, 'id' | 'version'>,
    input: { note?: string; lines: AdjustmentLineInput[] },
    idempotencyKey: string,
  ) {
    return this.client.put<StockDocument>(
      `${BASE}/stock-documents/adjustments/${document.id}`,
      { expectedVersion: document.version, ...input },
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
  }

  reviewAdjustment(id: string) {
    return this.client.get<AdjustmentReview>(`${BASE}/stock-documents/adjustments/${id}/review`);
  }

  postAdjustment(
    review: Pick<AdjustmentReview, 'documentId' | 'version' | 'reviewToken'>,
    acknowledgedLineIds: string[],
  ) {
    return this.client.post<StockDocument>(
      `${BASE}/stock-documents/adjustments/${review.documentId}/post`,
      { expectedVersion: review.version, reviewToken: review.reviewToken, acknowledgedLineIds },
    );
  }

  deleteAdjustment(document: Pick<StockDocument, 'id' | 'version'>) {
    return this.client.delete<void>(
      `${BASE}/stock-documents/adjustments/${document.id}?${buildQueryString({ expectedVersion: document.version })}`,
    );
  }

  listAdjustmentReasons(direction: StockAdjustmentDirection) {
    return this.client.get<AdjustmentReasonRecord[]>(
      `${BASE}/adjustment-reasons?${buildQueryString({ direction })}`,
    );
  }

  createAdjustmentReason(input: { direction: StockAdjustmentDirection; name: string }) {
    return this.client.post<AdjustmentReasonRecord>(`${BASE}/adjustment-reasons`, input);
  }

  savePrices(
    document: Pick<StockDocument, 'id' | 'version'>,
    prices: { lineId: string; unitPrice: string }[],
  ) {
    return this.client.put<StockDocument>(`${BASE}/stock-documents/${document.id}/prices`, {
      expectedVersion: document.version,
      lines: prices,
    });
  }

  postDocument(document: Pick<StockDocument, 'id' | 'version'>) {
    return this.client.post<StockDocument>(`${BASE}/stock-documents/${document.id}/post`, {
      expectedVersion: document.version,
    });
  }

  deleteDocument(document: Pick<StockDocument, 'id' | 'version'>) {
    return this.client.delete<void>(
      `${BASE}/stock-documents/${document.id}?${buildQueryString({ expectedVersion: document.version })}`,
    );
  }

  listCounts(query: {
    status?: StockCountStatus;
    sellingLocationId?: string;
    limit: number;
    offset: number;
  }) {
    return this.client.get<Page<StockCount>>(`${BASE}/stock-counts?${buildQueryString(query)}`);
  }

  getCount(id: string) {
    return this.client.get<StockCount>(`${BASE}/stock-counts/${id}`);
  }

  reviewCount(id: string) {
    return this.client.get<StockCount>(`${BASE}/stock-counts/${id}/review`);
  }

  createCount(input: { sellingLocationId: string; stockProfileIds?: string[] }) {
    return this.client.post<StockCount>(`${BASE}/stock-counts`, input);
  }

  startCount(count: Pick<StockCount, 'id' | 'version'>) {
    return this.client.post<StockCount>(`${BASE}/stock-counts/${count.id}/start`, {
      expectedVersion: count.version,
    });
  }

  enterCounts(
    count: Pick<StockCount, 'id'>,
    entries: { lineId: string; quantity: string; unitId?: string; standardUnit?: string }[],
  ) {
    return this.client.put<StockCount>(`${BASE}/stock-counts/${count.id}/entries`, { entries });
  }

  postCount(count: Pick<StockCount, 'id' | 'version'>) {
    return this.client.post<StockCount>(`${BASE}/stock-counts/${count.id}/post`, {
      expectedVersion: count.version,
      confirm: true,
    });
  }

  cancelCount(count: Pick<StockCount, 'id' | 'version'>) {
    return this.client.post<StockCount>(`${BASE}/stock-counts/${count.id}/cancel`, {
      expectedVersion: count.version,
    });
  }
}
