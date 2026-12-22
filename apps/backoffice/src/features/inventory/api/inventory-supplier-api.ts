import type { ApiClient } from '@digvation/business-api';

import { buildQueryString } from '../../../shared/api/build-query-string';

/** Runtime suppliers (/api/v1/inventory/suppliers): stock core, no purchasing entitlement needed. */
export interface InventorySupplier {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  version: number;
}

export interface InventorySupplierPage {
  items: InventorySupplier[];
  total: number;
  limit: number;
  offset: number;
}

export interface InventorySupplierInput {
  name: string;
  address: string | null;
  phone: string | null;
}

export class InventorySupplierApi {
  constructor(private readonly client: ApiClient) {}

  list(query: { search?: string; active?: boolean; limit: number; offset: number }) {
    return this.client.get<InventorySupplierPage>(
      `/api/v1/inventory/suppliers?${buildQueryString({
        ...(query.search ? { search: query.search } : {}),
        ...(query.active === undefined ? {} : { active: String(query.active) }),
        limit: query.limit,
        offset: query.offset,
      })}`,
    );
  }

  create(input: InventorySupplierInput) {
    return this.client.post<InventorySupplier>('/api/v1/inventory/suppliers', input);
  }

  update(supplier: Pick<InventorySupplier, 'id' | 'version'>, input: InventorySupplierInput) {
    return this.client.patch<InventorySupplier>(`/api/v1/inventory/suppliers/${supplier.id}`, {
      expectedVersion: supplier.version,
      ...input,
    });
  }

  deactivate(supplier: Pick<InventorySupplier, 'id' | 'version'>) {
    return this.client.post<InventorySupplier>(
      `/api/v1/inventory/suppliers/${supplier.id}/deactivate`,
      { expectedVersion: supplier.version },
    );
  }

  reactivate(supplier: Pick<InventorySupplier, 'id' | 'version'>) {
    return this.client.post<InventorySupplier>(
      `/api/v1/inventory/suppliers/${supplier.id}/reactivate`,
      { expectedVersion: supplier.version },
    );
  }
}
