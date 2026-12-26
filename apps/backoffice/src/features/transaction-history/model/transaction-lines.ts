import type {
  ComponentPricingMode,
  Sale,
  SaleLine,
  SaleLineCompositionComponent,
} from '../api/transaction-history-api';
import { fromMoneyUnits, toMoneyUnits } from './transaction-payment-composition';
import { activeSaleLines } from './transaction-summary';

/** A readable employee, or `null` when no readable identity exists (never a raw id). */
export type EmployeeName = string | null;

/** One performer and, when the work is shared, their share of it in whole percent. */
export interface PerformerShare {
  name: EmployeeName;
  percent: number | null;
}

export interface WorkUnitPresentation {
  unitNumber: number;
  performers: EmployeeName[];
  shares: PerformerShare[];
}

export interface AdditionalComponentPresentation {
  id: string;
  name: string;
  variant: string | null;
  /** Captured composition quantity per Service unit. */
  quantity: string;
  pricingMode: ComponentPricingMode;
  /** Billed contribution; `null` when the component is included in the Service price. */
  chargedAmount: string | null;
  performers: EmployeeName[];
  shares: PerformerShare[];
  /** Who sold this additional Product; a separate attribution from who performed it. */
  soldBy: string | null;
}

export interface ServicePriceAdditionPresentation extends AdditionalComponentPresentation {
  /** What this addition contributes to the whole line; `null` when included in the Service price. */
  lineAmount: string | null;
}

/**
 * How a composed Service line's billed amount is built: the Service before its sale-selected
 * additions plus each priced addition. It only explains the captured gross amount; it never adds.
 */
export interface ServicePriceBreakdown {
  /** Service price per unit before sale-selected additions (fixed composition stays bundled). */
  serviceUnitPrice: string;
  /** `serviceUnitPrice` for the whole line quantity. */
  serviceAmount: string;
  additions: ServicePriceAdditionPresentation[];
  /** Equals the line's captured gross amount. */
  totalAmount: string;
}

export interface TransactionItemPresentation {
  line: SaleLine;
  isService: boolean;
  /** Who performed the Service; for finalized work, the immutable contribution snapshots. */
  performers: EmployeeName[];
  /** Every work unit of a Service, each with who performed it; one implicit unit when none exist. */
  workUnits: WorkUnitPresentation[];
  /** Product salesperson; never a Service performer. */
  soldBy: EmployeeName;
  additionalComponents: AdditionalComponentPresentation[];
  /** Present only when the captured snapshot reconciles exactly; otherwise `null`. */
  priceBreakdown: ServicePriceBreakdown | null;
}

/**
 * Employee identity for a Sale: finalized contribution snapshots first (historical authority),
 * then the readable planned-work identity projected by the Sale read.
 */
export function saleEmployeeNames(sale: Pick<Sale, 'lines' | 'workEmployees'>) {
  const snapshots = new Map<string, string>();
  for (const line of sale.lines) {
    for (const fact of line.contributions ?? [])
      snapshots.set(fact.employeeId, fact.employeeDisplayNameSnapshot);
    for (const component of line.compositionComponents ?? [])
      for (const fact of component.contributions ?? [])
        snapshots.set(fact.employeeId, fact.employeeDisplayNameSnapshot);
  }
  const current = new Map((sale.workEmployees ?? []).map((employee) => [employee.id, employee]));
  return (employeeId: string): EmployeeName =>
    snapshots.get(employeeId) ?? current.get(employeeId)?.displayName ?? null;
}

const unique = <T>(values: readonly T[]) => [...new Set(values)];

function servicePerformers(line: SaleLine, nameOf: (id: string) => EmployeeName) {
  if (line.contributions?.length)
    return unique(line.contributions.map((fact) => fact.employeeDisplayNameSnapshot));
  return unique(
    (line.participations ?? [])
      .filter((participation) => participation.assigned)
      .map((participation) => nameOf(participation.employeeId)),
  );
}

/** Shares are shown only when the work is shared; a missing share means an equal split. */
function performerShares(
  performers: readonly { name: EmployeeName; shareRate: string | null }[],
): PerformerShare[] {
  if (performers.length < 2) return performers.map(({ name }) => ({ name, percent: null }));
  return performers.map(({ name, shareRate }) => ({
    name,
    percent:
      shareRate === null
        ? Math.round(100 / performers.length)
        : Math.round(Number(shareRate) * 100),
  }));
}

function workUnitsOf(line: SaleLine, nameOf: (id: string) => EmployeeName): WorkUnitPresentation[] {
  const units = line.workUnits ?? [];
  // Finalized contributions are the historical authority; planned units that disagree are stale.
  const contributed = new Set(
    (line.contributions ?? []).map((fact) => fact.employeeDisplayNameSnapshot),
  );
  const planned = new Set(units.flatMap((unit) => unit.employeeIds.map(nameOf)));
  const stale =
    contributed.size > 0 &&
    (contributed.size !== planned.size || [...contributed].some((name) => !planned.has(name)));
  if (units.length && !stale)
    return units.map((unit) => {
      const performers = unit.performers?.length
        ? unit.performers
        : unit.employeeIds.map((employeeId) => ({ employeeId, shareRate: null }));
      const named = performers.map(({ employeeId, shareRate }) => ({
        name: nameOf(employeeId),
        shareRate,
      }));
      return {
        unitNumber: unit.unitNumber,
        performers: named.map(({ name }) => name),
        shares: performerShares(named),
      };
    });
  const assigned = (line.participations ?? []).filter((participation) => participation.assigned);
  const named = line.contributions?.length
    ? line.contributions.map((fact) => ({
        name: fact.employeeDisplayNameSnapshot as EmployeeName,
        shareRate: null,
      }))
    : assigned.map((participation) => ({
        name: nameOf(participation.employeeId),
        shareRate: participation.shareRate,
      }));
  return named.length
    ? [{ unitNumber: 1, performers: named.map(({ name }) => name), shares: performerShares(named) }]
    : [];
}

function componentPerformers(
  component: SaleLineCompositionComponent,
  nameOf: (id: string) => EmployeeName,
) {
  if (component.contributions.length)
    return unique(component.contributions.map((fact) => fact.employeeDisplayNameSnapshot));
  return unique(component.performers.map((performer) => nameOf(performer.employeeId)));
}

/** Customer-chosen additional items of a Service; fixed bill-of-material consumables are not. */
function additionalComponents(line: SaleLine, nameOf: (id: string) => EmployeeName) {
  return (line.compositionComponents ?? [])
    .filter((component) => component.componentSource === 'SALE_SELECTED')
    .sort((left, right) => left.position - right.position)
    .map((component) => ({
      id: component.id,
      name: component.itemNameSnapshot,
      variant: component.variantNameSnapshot,
      quantity: component.quantity,
      pricingMode: component.pricingMode,
      chargedAmount:
        component.pricingMode === 'INCLUDED_IN_SERVICE_PRICE'
          ? null
          : component.extendedContribution,
      performers: componentPerformers(component, nameOf),
      shares: performerShares(
        component.performers.length
          ? component.performers.map((performer) => ({
              name: nameOf(performer.employeeId),
              shareRate: performer.shareRate,
            }))
          : componentPerformers(component, nameOf).map((name) => ({ name, shareRate: null })),
      ),
      soldBy: component.soldByEmployeeNameSnapshot?.trim() || null,
    }));
}

const UNIT_SCALE = 10_000n;

/** `amount × quantity` at four decimals, or `null` when the product needs more precision. */
function timesQuantity(amount: string, quantity: string): string | null {
  const product = toMoneyUnits(amount) * toMoneyUnits(quantity);
  return product % UNIT_SCALE === 0n ? fromMoneyUnits(product / UNIT_SCALE) : null;
}

/**
 * Runtime captures a composed Service as resolvedUnitPrice = base + Σ extendedContribution, so the
 * Service before its sale-selected additions is resolvedUnitPrice minus those priced additions.
 * Only the immutable Sale snapshot is used, never current Catalog prices. A manual override replaced
 * the composed price, so no base is derived for it; any snapshot that does not reconcile exactly
 * to the captured gross amount keeps the plain presentation.
 */
function servicePriceBreakdown(
  line: SaleLine,
  additional: AdditionalComponentPresentation[],
): ServicePriceBreakdown | null {
  const priced = additional.filter(
    (component) => component.chargedAmount !== null && toMoneyUnits(component.chargedAmount) !== 0n,
  );
  if (!priced.length || line.overrideAmount != null) return null;
  const { resolvedUnitPrice, effectiveUnitPrice, grossAmount, quantity } = line;
  if (!resolvedUnitPrice || !effectiveUnitPrice || !grossAmount) return null;
  if (toMoneyUnits(resolvedUnitPrice) !== toMoneyUnits(effectiveUnitPrice)) return null;

  const serviceUnits =
    toMoneyUnits(resolvedUnitPrice) -
    priced.reduce((sum, component) => sum + toMoneyUnits(component.chargedAmount ?? '0'), 0n);
  if (serviceUnits < 0n) return null;
  const serviceUnitPrice = fromMoneyUnits(serviceUnits);
  const serviceAmount = timesQuantity(serviceUnitPrice, quantity);
  const additions = additional.map((component) => ({
    ...component,
    lineAmount:
      component.chargedAmount === null ? null : timesQuantity(component.chargedAmount, quantity),
  }));
  if (
    serviceAmount === null ||
    additions.some((addition) => addition.chargedAmount !== null && addition.lineAmount === null)
  )
    return null;

  const reconciled = additions.reduce(
    (sum, addition) => sum + (addition.lineAmount ? toMoneyUnits(addition.lineAmount) : 0n),
    toMoneyUnits(serviceAmount),
  );
  if (reconciled !== toMoneyUnits(grossAmount)) return null;
  return { serviceUnitPrice, serviceAmount, additions, totalAmount: grossAmount };
}

/** The billed items of a transaction, each with who sold or performed it. */
export function transactionItems(
  sale: Pick<Sale, 'lines' | 'workEmployees'>,
): TransactionItemPresentation[] {
  const nameOf = saleEmployeeNames(sale);
  return activeSaleLines(sale.lines).map((line) => {
    const isService =
      line.itemTypeSnapshot === 'SERVICE' ||
      (line.itemTypeSnapshot === undefined && line.fulfillmentBehaviorSnapshot === 'TRACKED');
    const additional = isService ? additionalComponents(line, nameOf) : [];
    return {
      line,
      isService,
      performers: isService ? servicePerformers(line, nameOf) : [],
      workUnits: isService ? workUnitsOf(line, nameOf) : [],
      soldBy: isService ? null : (line.soldByEmployeeNameSnapshot?.trim() ?? null) || null,
      additionalComponents: additional,
      priceBreakdown: isService ? servicePriceBreakdown(line, additional) : null,
    };
  });
}

/** Lines retired by removal or correction, kept apart from the billed items. */
export function retiredSaleLines(sale: Pick<Sale, 'lines'>): SaleLine[] {
  return sale.lines.filter((line) => Boolean(line.removedAt));
}
