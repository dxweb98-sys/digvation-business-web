import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { useCatalogItemDialogAccess } from './use-catalog-item-dialog-access';

const state = vi.hoisted(() => ({
  permissions: [] as string[],
  features: [] as string[],
  createApiClient: () => ({}),
  locations: [{ id: 'l1', code: 'L1', name: 'Kemang' }],
}));

vi.mock('@digvation/business-auth', () => ({
  hasSessionFeature: (_access: unknown, feature: string) => state.features.includes(feature),
}));
vi.mock('@digvation/business-runtime', () => ({
  useRuntime: () => ({ apiBaseUrl: '', currency: 'IDR' }),
}));
vi.mock('../../../../app/providers/business-location-context', () => ({
  useBusinessLocation: () => ({ locations: state.locations, selectedLocationId: 'l1' }),
}));
vi.mock('../../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({
    session: { access: {} },
    createApiClient: state.createApiClient,
  }),
}));
vi.mock('../../../../auth/backoffice-access', () => ({
  canPerformBackofficeAction: (_session: unknown, action: string) =>
    state.permissions.includes(action),
}));

afterEach(() => {
  state.permissions = [];
  state.features = [];
});

const read = (permissions: string[], features: string[]) => {
  state.permissions = permissions;
  state.features = features;
  return renderHook(useCatalogItemDialogAccess).result.current;
};

it.each([
  [['createCatalog', 'readInventory', 'configureInventory'], ['INVENTORY'], true],
  [['readInventory', 'configureInventory'], ['INVENTORY'], false],
  [['createCatalog', 'readInventory'], ['INVENTORY'], false],
  [['createCatalog', 'configureInventory'], ['INVENTORY'], false],
  [['createCatalog', 'readInventory', 'configureInventory'], [], false],
])('allows a tracked Product from a form: %s / %s → %s', (permissions, features, allowed) => {
  expect(read(permissions, features).canCreateTrackedProduct).toBe(allowed);
});

it('keeps the Catalog page rules for product, service and loyalty access', () => {
  expect(read([], ['INVENTORY'])).toMatchObject({
    canSellProducts: false,
    canManageProducts: true,
    canSellServices: false,
    canViewLoyalty: false,
    inventory: undefined,
  });
  expect(
    read(
      ['viewLoyalty', 'configureLoyalty', 'readInventory'],
      ['POS_PRODUCT_SALES', 'POS_SERVICE_SALES', 'LOYALTY_POINTS', 'INVENTORY'],
    ),
  ).toMatchObject({
    canSellProducts: true,
    canSellServices: true,
    canViewLoyalty: true,
    canConfigureLoyalty: true,
    inventory: { canConfigure: false, locations: [{ id: 'l1', name: 'Kemang' }] },
  });
});
