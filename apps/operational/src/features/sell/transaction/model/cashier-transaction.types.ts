export type RecordStatus = 'ACTIVE' | 'INACTIVE';
export type CatalogLifecycle = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type SaleStatus = 'OPEN' | 'FINALIZED' | 'VOIDED';
export type SaleOperationalState = 'UNSUBMITTED' | 'QUEUED' | 'IN_PROGRESS';
/** Runtime's payment state of an unfinished (OPEN) Sale, shown on the queue. */
export type SalePaymentState = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'PAYMENT_PENDING';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'WALLET' | 'QRIS';
export interface PaymentRoute {
  id: string;
  sellingLocationId: string;
  paymentMethod: PaymentMethod;
  currency: string;
  financialAccountId: string;
  financialAccountCode: string | null;
  financialAccountName: string;
  status: RecordStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'EXPIRED';
export type FulfillmentStatus = 'WAITING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED';
export type EmployeeAssignmentMode = 'NONE' | 'OPTIONAL' | 'REQUIRED';
export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export type TaxTreatment = 'INCLUDED' | 'EXCLUDED';

export interface ApiPage<T> {
  items: T[];
  limit: number;
  offset: number;
}

export interface NamedRecord {
  id: string;
  code: string;
  name: string;
  status: RecordStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type SellingLocation = NamedRecord;
export type CatalogCategory = NamedRecord;

export interface EmployeePosition {
  id: string;
  code: string;
  name: string;
  serviceAssignmentEnabled: boolean;
  status: RecordStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  code: string;
  displayName: string;
  positionId?: string | null;
  position?: EmployeePosition | null;
  status: RecordStatus;
  /** Employee-level Service performer opt-in; only one of the gates Runtime combines. */
  servicePerformerEligible?: boolean;
  /** Runtime's effective Service performer decision (employee and Position gates). */
  canPerformServices?: boolean;
  /** Product salesperson eligibility; distinct from Service performer eligibility. */
  productSalesEligible?: boolean;
  canSellProducts?: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceDefinition {
  defaultDurationMinutes: number | null;
  employeeAssignmentMode: EmployeeAssignmentMode;
  allowEmployeeContribution: boolean;
}

/** Read-only Catalog context: a component already fixed for the selected Service/variant. */
export interface FixedComponent {
  componentItemId: string;
  componentVariantId: string | null;
  itemName: string;
  variantName: string | null;
  quantity: string;
}

/** A Product the operator may choose as an additional Service item. */
export interface ComponentCandidateVariant extends NamedRecord {
  catalogItemId: string;
  resolvedPrice: ResolvedPrice | null;
}
export interface ComponentCandidate {
  id: string;
  code: string;
  name: string;
  productUsage: 'STANDALONE_AND_COMPONENT' | 'COMPONENT_ONLY';
  variantSelectionMode: 'REQUIRED' | 'OPTIONAL';
  resolvedPrice: ResolvedPrice | null;
  variants: ComponentCandidateVariant[];
}

export interface CatalogDisplayPrice {
  amount: string;
  currency: string;
  kind: 'EXACT' | 'FROM';
}

export interface CatalogItemImage {
  catalogItemId: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  updatedAt: string;
  url: string;
}

export interface CatalogItem {
  id: string;
  code: string;
  name: string;
  type: 'PRODUCT' | 'SERVICE';
  categoryId: string | null;
  description: string | null;
  lifecycle: CatalogLifecycle;
  fulfillmentBehavior: 'INSTANT' | 'TRACKED';
  /** With active variants: REQUIRED sells variants only; OPTIONAL also sells the item itself. */
  variantSelectionMode?: 'REQUIRED' | 'OPTIONAL';
  /** COMPONENT_ONLY Products are Service components and are never sold on their own. */
  productUsage?: 'STANDALONE_AND_COMPONENT' | 'COMPONENT_ONLY';
  /** Item-level (Product or Service): the operator must choose at least one additional item at sale. */
  requireAdditionalItemAtSale?: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
  serviceDefinition: ServiceDefinition | null;
  displayPrice?: CatalogDisplayPrice | null;
  image?: CatalogItemImage | null;
  resolvedPrice?: ResolvedPrice | null;
  variants?: CatalogVariant[];
  /** Effective fixed components when the item is selected without a variant. */
  fixedComponents?: FixedComponent[];
}

export interface CatalogVariant extends NamedRecord {
  catalogItemId: string;
  resolvedPrice?: ResolvedPrice | null;
  /** Effective fixed components for this variant (its own override, else the default). */
  fixedComponents?: FixedComponent[];
}

export interface ResolvedPrice {
  catalogPriceId: string;
  catalogItemId: string;
  catalogVariantId: string | null;
  locationId: string | null;
  currency: string;
  amount: string;
  effectiveAt: string;
  sourceScope: {
    catalogVariantId: string | null;
    locationId: string | null;
  };
}

export interface OperationalCatalogProjection {
  categories: CatalogCategory[];
  items: CatalogItem[];
}

export interface SaleLineFulfillment {
  saleId: string;
  saleLineId: string;
  status: FulfillmentStatus;
  startedAt: string | null;
  completedAt: string | null;
  canceledAt: string | null;
}

export interface SaleParticipation {
  saleId: string;
  saleLineId: string;
  employeeId: string;
  assigned: boolean;
  shareRate: string | null;
}

/** One unit of a service line's quantity and the employees who perform it. */
export interface SaleLineWorkUnit {
  unitNumber: number;
  employeeIds: string[];
  /** Contribution share of the unit per employee; null share means an equal split. */
  performers?: Array<{ employeeId: string; shareRate: string | null }>;
}

export interface EmployeeContribution {
  saleId: string;
  saleLineId: string;
  employeeId: string;
  employeeCodeSnapshot: string;
  employeeDisplayNameSnapshot: string;
  shareRate: string;
  contributionBaseAmount: string;
  contributionAmount: string;
  finalizedAt: string;
}

export interface PaymentRefundRecord {
  id: string;
  kind: 'MANUAL';
  reason: 'ORDER_ADJUSTMENT' | 'SALE_VOID';
  externalReference: string | null;
  note: string | null;
  adjustmentId: string | null;
  allocations: Array<{ sourcePaymentId: string; amount: string }>;
}

/**
 * What a payment fact IS, decided by Runtime. Money received, money returned, or one leg of a
 * payment correction. Never inferred from the sign of the amount.
 */
export type PaymentKind = 'PAYMENT' | 'REFUND' | 'CORRECTION_IN' | 'CORRECTION_OUT';

export interface Payment {
  id: string;
  saleId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  currency: string;
  appliedAmount: string;
  tenderedAmount: string | null;
  changeAmount: string | null;
  providerReference: string | null;
  /**
   * Runtime always sends the semantic kind. Only the local demo adapters may omit it; readers go
   * through `paymentKind()` so a missing kind is handled in exactly one place.
   */
  kind?: PaymentKind;
  /** The payment correction this fact is a leg of; null for payments and refunds. */
  correction?: { id: string; leg: 'OUT' | 'IN' } | null;
  /**
   * The manual refund this negative payment records. The payment's own method and account are
   * where the money actually left; the allocations name the original payments it was attributed to.
   */
  refund?: PaymentRefundRecord | null;
  financePaymentRouteId?: string | null;
  financeFinancialAccountId?: string | null;
  financeFinancialAccountCodeSnapshot?: string | null;
  financeFinancialAccountNameSnapshot?: string | null;
  idempotencyKey: string;
  createdByActorId: string;
  createdByActorKind: string;
  settledByActorId: string | null;
  settledByActorKind: string | null;
  terminalAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentCorrectionMovement {
  paymentId: string;
  leg: 'OUT' | 'IN';
  method: PaymentMethod;
  paymentRouteId: string;
  financialAccountId: string;
  financialAccountCode: string | null;
  financialAccountName: string | null;
  /** Signed: negative for OUT, positive for IN. */
  amount: string;
}

/** One payment correction: the recording was wrong, the money was not. */
export interface PaymentCorrection {
  id: string;
  reason: string;
  correctsCorrectionId: string | null;
  /** A source payment was already in a COMPLETED settlement; that settlement is untouched. */
  afterSettlement: boolean;
  createdByActorId: string;
  createdByActorKind: string;
  createdBy: string | null;
  createdByPresence: 'USER' | 'SYSTEM' | 'UNAVAILABLE' | null;
  createdAt: string;
  movements: PaymentCorrectionMovement[];
  allocations: Array<{ outPaymentId: string; sourcePaymentId: string; amount: string }>;
}

export interface PaymentCompositionEntry {
  method: PaymentMethod;
  paymentRouteId: string | null;
  financialAccountId: string | null;
  financialAccountCode: string | null;
  financialAccountName: string | null;
  /** Received on this route after corrections, before refunds. */
  receivedAmount: string;
  refundedAmount: string;
  effectiveAmount: string;
}

export interface PaymentComposition {
  entries: PaymentCompositionEntry[];
  totalReceived: string;
  totalRefunded: string;
  /** Net paid; a payment correction never changes it. */
  totalPaid: string;
}

export interface SaleAdjustment {
  id: string;
  source: 'PROMOTION' | 'MANUAL_DISCOUNT';
  scope: 'ITEM' | 'CATEGORY' | 'TRANSACTION';
  type: DiscountType;
  configuredValue: string;
  requestedValue: string | null;
  actualAmount: string;
  promotionId: string | null;
  /** AUTOMATIC or CODE for a Promotion, null for a manual discount; absent from older Runtimes. */
  promotionMode?: 'AUTOMATIC' | 'CODE' | null;
  promotionEffectiveFrom?: string | null;
  promotionEffectiveUntil?: string | null;
  label: string;
  saleLineId: string | null;
  actorId: string | null;
  actorKind: string | null;
  reason: string | null;
  createdAt: string;
}

export interface ContributionPreviewAmount {
  employeeId: string;
  contributionAmount: string;
}

export interface ContributionPreview {
  saleId: string;
  saleLineId: string;
  version: number;
  contributionBaseAmount: string;
  preview: ContributionPreviewAmount[];
  facts: EmployeeContribution[];
}

export type SaleComponentPerformerAssignment = 'SERVICE' | 'OWN';

/**
 * Immutable Sale-time evidence of a Service's resolved composition. It is line detail, never a
 * separate customer-facing or priced Sale line.
 */
export interface SaleLineCompositionComponent {
  /** Stable id suitable for future Inventory correlation. */
  id: string;
  position: number;
  componentSource: 'FIXED_BOM' | 'SALE_SELECTED';
  /** Only for FIXED_BOM components. */
  fixedBomSource: 'SERVICE_DEFAULT' | 'SERVICE_VARIANT_OVERRIDE' | null;
  componentItemId: string;
  componentVariantId: string | null;
  itemCodeSnapshot: string;
  itemNameSnapshot: string;
  variantCodeSnapshot: string | null;
  variantNameSnapshot: string | null;
  quantity: string;
  stockUnitNameSnapshot?: string | null;
  stockFactorToBaseSnapshot?: string | null;
  pricingMode: 'INCLUDED_IN_SERVICE_PRICE' | 'FOLLOW_PRODUCT_PRICE' | 'FIXED_COMPONENT_PRICE';
  /** Product/Variant unit price at transaction time; not the billing contribution. */
  transactionUnitPrice: string | null;
  catalogPriceId: string | null;
  unitContribution: string;
  extendedContribution: string;
  /** SALE_SELECTED of a Service only: who performs it ("Dikerjakan oleh"). */
  performers?: Array<{ employeeId: string; shareRate: string }>;
  /**
   * SALE_SELECTED of a Service only: who performs it, as the operator decided. null until decided;
   * SERVICE follows the main Service performers; OWN uses `performers`.
   */
  performerAssignment?: SaleComponentPerformerAssignment | null;
  /** SALE_SELECTED only: its own Product salesperson ("Dijual oleh"), independent of performers. */
  soldByEmployeeId?: string | null;
  soldByEmployeeCodeSnapshot?: string | null;
  soldByEmployeeNameSnapshot?: string | null;
  /** Immutable finalized work facts for this component, with their snapshots. */
  contributions?: Array<{
    employeeId: string;
    employeeCodeSnapshot: string;
    employeeDisplayNameSnapshot: string;
    shareRate: string;
    contributionBaseAmount: string;
    contributionAmount: string;
  }>;
}

export interface SaleLine {
  id: string;
  materialUsages?: Array<{
    id: string;
    componentId: string | null;
    catalogItemId: string;
    catalogVariantId: string | null;
    itemNameSnapshot: string;
    variantNameSnapshot: string | null;
    standardQuantity: string;
    actualQuantity: string;
    stockUnitNameSnapshot: string;
    reason: string;
  }>;
  compositionComponents?: SaleLineCompositionComponent[];
  saleId: string;
  catalogItemId: string;
  catalogVariantId: string | null;
  catalogPriceId: string;
  itemCodeSnapshot: string;
  itemNameSnapshot: string;
  itemTypeSnapshot: 'PRODUCT' | 'SERVICE';
  variantCodeSnapshot: string | null;
  variantNameSnapshot: string | null;
  /** Optional Product salesperson; never a Service performer or contributor. */
  soldByEmployeeId?: string | null;
  soldByEmployeeCodeSnapshot?: string | null;
  soldByEmployeeNameSnapshot?: string | null;
  fulfillmentBehaviorSnapshot: 'INSTANT' | 'TRACKED';
  employeeAssignmentModeSnapshot: EmployeeAssignmentMode | null;
  allowEmployeeContributionSnapshot: boolean;
  defaultDurationMinutesSnapshot: number | null;
  quantity: string;
  currency: string;
  resolvedUnitPrice: string;
  effectiveUnitPrice: string;
  overrideAmount: string | null;
  overrideReason: string | null;
  overrideActorId?: string | null;
  overrideActorKind?: string | null;
  discountType: DiscountType | null;
  discountValue: string | null;
  discountReason: string | null;
  discountActorId?: string | null;
  discountActorKind?: string | null;
  itemTaxRuleId?: string | null;
  itemTaxCode?: string | null;
  itemTaxName?: string | null;
  itemTaxRate?: string | null;
  itemTaxTreatment?: TaxTreatment | null;
  grossAmount: string;
  lineDiscountAmount: string;
  orderDiscountAllocationAmount: string;
  discountedCustomerBaseAmount: string;
  itemTaxAmount?: string;
  transactionTaxBaseAmount?: string;
  transactionTaxAmount?: string;
  includedTaxAmount: string;
  excludedTaxAmount: string;
  netPreTaxAmount: string;
  taxAmount: string;
  totalAmount: string;
  removedAt: string | null;
  /**
   * Runtime correction lineage: the retired historical line of the same Sale this line replaced.
   * That source keeps its own fulfillment and performer history; this line owns its own work.
   */
  correctedFromLineId?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Runtime authority: mutable preview for OPEN Sales, immutable snapshot once finalized. */
  loyaltyEarning?: {
    state: 'PREVIEW' | 'FINALIZED';
    pointsEarned: string;
  } | null;
  fulfillment: SaleLineFulfillment | null;
  /**
   * Set on a corrected replacement billing line whose work is recorded on its retired historical
   * source line. The replacement owns no fulfillment of its own.
   */
  workLineage?: {
    sourceLineId: string;
    sourceItemName: string;
    status: SaleLineFulfillment['status'];
  } | null;
  participations: SaleParticipation[];
  contributions: EmployeeContribution[];
  /** Runtime per-quantity plan; empty or absent when assigned at line level. */
  workUnits?: SaleLineWorkUnit[];
}

export type SaleCustomerType = 'MEMBER' | 'NON_MEMBER';

/**
 * The Customer a Sale belongs to, as captured on the Sale itself.
 *
 * This is the only authority for who a transaction belongs to. It survives
 * reload, cashier change and tab change because it lives on the Sale, never in
 * browser storage. `null` on a Sale means the Sale was captured before this
 * contract existed: unknown history, never a general customer.
 */
export interface SaleCustomer {
  type: SaleCustomerType;
  referenceId: string | null;
  name: string;
  phoneE164: string;
}

/** Customer identity requested from Runtime, which resolves and normalizes it. */
export type SaleCustomerSelection =
  | { type: 'NON_MEMBER'; name: string; phone: string; referenceId?: string; createNew?: true }
  | { type: 'MEMBER'; referenceId: string };

export interface SaleLoyaltyRedemption {
  membershipId: string;
  points: string;
  pointValue: string;
  amount: string;
}

export interface SaleLoyaltySummary {
  /** Points earned by this finalized Sale, from immutable Loyalty ledger facts. */
  earnedPoints: string;
  /** Positive magnitude of points redeemed by this finalized Sale. */
  redeemedPoints: string;
  /** Historical member balance immediately after this Sale. */
  balanceAfter: string;
}

export interface Sale {
  id: string;
  saleNumber?: string;
  invoiceNumber?: string | null;
  sellingLocationId: string;
  currency: string;
  status: SaleStatus;
  operationalState: SaleOperationalState;
  version: number;
  grossAmount: string;
  discountAmount: string;
  netPreTaxAmount: string;
  taxAmount: string;
  totalAmount: string;
  orderDiscountType: DiscountType | null;
  orderDiscountValue: string | null;
  orderDiscountReason: string | null;
  orderDiscountActorId?: string | null;
  orderDiscountActorKind?: string | null;
  orderDiscountAmount: string;
  transactionTaxRuleId?: string | null;
  transactionTaxCode?: string | null;
  transactionTaxName?: string | null;
  transactionTaxRate?: string | null;
  transactionTaxTreatment?: TaxTreatment | null;
  transactionTaxBaseAmount?: string;
  transactionTaxAmount?: string;
  promotionCode?: string | null;
  adjustments?: SaleAdjustment[];
  loyaltyRedemption?: SaleLoyaltyRedemption | null;
  /**
   * Total points this FINALIZED Sale earned: Runtime's immutable Loyalty EARN fact. Valid for
   * PER_ITEM and TRANSACTION_TOTAL alike; null when the Sale earned nothing. Never derived from
   * line rows or current configuration.
   */
  loyaltyEarning?: { state: 'FINALIZED'; pointsEarned: string } | null;
  loyaltySummary?: SaleLoyaltySummary | null;
  customer?: SaleCustomer | null;
  createdByActorId?: string;
  createdByActorKind?: string;
  finalizedAt: string | null;
  voidedAt: string | null;
  /** Runtime: finalized on a later business date than created (Sale list and detail). */
  completedOnDifferentBusinessDate?: boolean;
  createdAt: string;
  updatedAt: string;
  /**
   * Queue facts from Runtime, relative to today's business date. Absent from an older Runtime,
   * which leaves the Sale in today's list. `paymentState` and `autoVoidOn` are null unless OPEN.
   */
  businessDate?: string;
  ageDays?: number;
  carriedOver?: boolean;
  paymentState?: SalePaymentState | null;
  /** Business date (YYYY-MM-DD) on which Runtime voids this unpaid Sale. */
  autoVoidOn?: string | null;
  lines: SaleLine[];
  payments: Payment[];
  /** Set once Runtime has authoritatively reversed a FINALIZED Sale. */
  reversal?: { reason: string; reversedAt: string } | null;
  /** Runtime's payment corrections of this Sale, oldest first; originals stay untouched. */
  paymentCorrections?: PaymentCorrection[];
  /** Runtime's effective payment composition after payments, refunds and corrections. */
  paymentComposition?: PaymentComposition;
}

export interface OpenSaleSummaryViewModel {
  id: string;
  sellingLocationId: string;
  locationName: string;
  totalAmount: string;
  currency: string;
  activeLineCount: number;
  updatedAt: string;
}

/**
 * A completed transaction as Runtime shows it to a caller without
 * `sales:read-completed`: recognizable for follow-up, with no amounts, lines,
 * payments or receipt content.
 */
export interface CompletedSaleSummary {
  visibility: 'SUMMARY';
  id: string;
  saleNumber: string;
  invoiceNumber: string | null;
  sellingLocationId: string;
  status: 'FINALIZED';
  operationalState: SaleOperationalState;
  customer: Pick<SaleCustomer, 'type' | 'name'> | null;
  itemCount: number;
  /** True once Runtime appended a reversal to this FINALIZED Sale; carries no amount. */
  reversed: boolean;
  finalizedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** One entry of the Operational queue: a full Sale, or a completed-sale summary. */
export type QueueSale = Sale | CompletedSaleSummary;
