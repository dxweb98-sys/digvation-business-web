import type { ApiClient } from '@digvation/business-api';

import { buildQueryString } from '../../../shared/api/build-query-string';

export type InventoryCostingMethod = 'MOVING_AVERAGE' | 'FIFO';
export type InventoryPlacement = 'COMPACT' | 'SEPARATE';
export type StockMeasureType = 'WEIGHT' | 'VOLUME' | 'LENGTH' | 'COUNT';
export type StockTrackingMethod = 'PER_TRANSACTION' | 'PERIODIC' | 'NOT_TRACKED';
export type StockUnitType = 'FIXED' | 'APPROXIMATE' | 'BULK';

export interface InventorySettings {
  costingMethod: InventoryCostingMethod;
  placement: InventoryPlacement;
  version: number;
}

export interface StockUnit {
  id: string;
  name: string;
  /** How many of the referenced unit one of this unit contains; decimal string. */
  quantity: string;
  ofUnitId: string | null;
  ofStandardUnit: string | null;
  unitType: StockUnitType;
  position: number;
  /** Exact factor to the base unit, resolved by Runtime. */
  factorToBase: string;
}

export interface MinimumStock {
  sellingLocationId: string;
  /** Base unit, decimal string. */
  quantity: string;
}

export interface StockProfile {
  id: string;
  catalogItemId: string;
  catalogVariantId: string | null;
  measureType: StockMeasureType;
  baseUnit: string;
  trackingMethod: StockTrackingMethod;
  version: number;
  /** True once stock movements exist: the measure is then locked. */
  locked: boolean;
  /** Method that applies at the next posted stock count that includes this profile, or null. */
  pendingTrackingMethod: StockTrackingMethod | null;
  units: StockUnit[];
  minimumStocks: MinimumStock[];
  /** Opening balance per location; a location that is not listed has none yet. */
  openingBalances: { sellingLocationId: string; status: 'WAITING_FOR_PRICE' | 'POSTED' }[];
}

export interface StockUnitInput {
  name: string;
  quantity: string;
  ofUnitId: string | null;
  ofStandardUnit: string | null;
  unitType: StockUnitType;
}

interface Page<T> {
  items: T[];
  limit: number;
  offset: number;
}

export type InventoryImportKind = 'profiles' | 'opening' | 'compositions';
export interface InventoryImportIssue {
  row: number;
  column: string;
  code: string;
  message: string;
}
export interface InventoryImportResult {
  locationMismatches?: Array<{ row: number; code: string }>;
  records: Array<{
    key: string;
    rows: number[];
    status: 'READY' | 'REJECTED' | 'IMPORTED' | 'UNKNOWN' | 'NOT_PROCESSED';
    errors: InventoryImportIssue[];
    warnings: InventoryImportIssue[];
  }>;
  ready: number;
  rejected: number;
  imported: number;
  unknown: number;
  notProcessed: number;
  setupCheck?: {
    status: 'AVAILABLE' | 'NOT_PERMITTED' | 'UNAVAILABLE';
    items: Array<{ serviceName: string; componentName: string; componentCode: string }>;
  };
}

/** Runtime Inventory stock foundation (/api/v1/inventory). Every write sends expectedVersion. */
export class InventoryApi {
  constructor(private readonly client: ApiClient) {}

  importTemplate(kind: InventoryImportKind, locale: 'id' | 'en', locationId?: string) {
    return this.client.getBinary(
      `/api/v1/inventory/imports/${kind}/template?${buildQueryString({ lang: locale, ...(locationId ? { locationId } : {}) })}`,
    );
  }

  importFile(
    kind: InventoryImportKind,
    file: File,
    commit: boolean,
    locationId?: string,
    confirmLocations = false,
  ) {
    const type = file.name.toLowerCase().endsWith('.csv')
      ? 'text/csv'
      : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    return this.client.putBinary<InventoryImportResult>(
      `/api/v1/inventory/imports/${kind}?${buildQueryString({ commit: String(commit), ...(locationId ? { locationId } : {}), ...(confirmLocations ? { confirmLocations: 'true' } : {}) })}`,
      file,
      type,
    );
  }

  getSettings() {
    return this.client.get<InventorySettings>('/api/v1/inventory/settings');
  }

  getProfile(id: string) {
    return this.client.get<StockProfile>(`/api/v1/inventory/stock-profiles/${id}`);
  }

  /** Every profile of one Catalog item: the item's own or one per variant, over all pages. */
  async listItemProfiles(catalogItemId: string) {
    const items: StockProfile[] = [];
    for (;;) {
      const page = await this.client.get<Page<StockProfile>>(
        `/api/v1/inventory/stock-profiles?${buildQueryString({ catalogItemId, limit: 100, offset: items.length })}`,
      );
      items.push(...page.items);
      if (page.items.length < 100) return items;
    }
  }

  createProfile(input: {
    catalogItemId: string;
    catalogVariantId: string | null;
    measureType: StockMeasureType;
    trackingMethod: StockTrackingMethod;
    minimumStocks: MinimumStock[];
  }) {
    return this.client.post<StockProfile>('/api/v1/inventory/stock-profiles', input);
  }

  updateProfile(
    profile: Pick<StockProfile, 'id' | 'version'>,
    input: {
      measureType?: StockMeasureType;
      trackingMethod?: StockTrackingMethod;
      minimumStocks?: MinimumStock[];
    },
  ) {
    return this.client.patch<StockProfile>(`/api/v1/inventory/stock-profiles/${profile.id}`, {
      expectedVersion: profile.version,
      ...input,
    });
  }

  addUnit(profile: Pick<StockProfile, 'id' | 'version'>, unit: StockUnitInput) {
    return this.client.post<StockProfile>(`/api/v1/inventory/stock-profiles/${profile.id}/units`, {
      expectedVersion: profile.version,
      ...unit,
    });
  }

  updateUnit(profile: Pick<StockProfile, 'id' | 'version'>, unitId: string, unit: StockUnitInput) {
    return this.client.put<StockProfile>(
      `/api/v1/inventory/stock-profiles/${profile.id}/units/${unitId}`,
      { expectedVersion: profile.version, ...unit },
    );
  }

  removeUnit(profile: Pick<StockProfile, 'id' | 'version'>, unitId: string) {
    return this.client.delete<StockProfile>(
      `/api/v1/inventory/stock-profiles/${profile.id}/units/${unitId}?${buildQueryString({ expectedVersion: profile.version })}`,
    );
  }
}
