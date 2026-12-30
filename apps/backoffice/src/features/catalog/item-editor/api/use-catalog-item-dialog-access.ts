import { hasSessionFeature } from '@digvation/business-auth';
import { useRuntime } from '@digvation/business-runtime';
import { useMemo } from 'react';

import { useBusinessLocation } from '../../../../app/providers/business-location-context';
import {
  canPerformBackofficeAction,
  type BackofficeAction,
} from '../../../../auth/backoffice-access';
import { useBackofficeAuth } from '../../../../auth/backoffice-auth-context';
import { LoyaltyApi } from '../../../../modules/loyalty/loyalty-api';
import { InventoryApi } from '../../../inventory/api/inventory-api';
import { CatalogApi } from '../../api/catalog-api';

/** What the signed-in user may do in the Catalog item editor, wherever it is opened from. */
export function useCatalogItemDialogAccess() {
  const { session, createApiClient } = useBackofficeAuth();
  const { apiBaseUrl, currency } = useRuntime();
  const { locations, selectedLocationId } = useBusinessLocation();
  const api = useMemo(
    () => new CatalogApi(createApiClient(apiBaseUrl)),
    [apiBaseUrl, createApiClient],
  );
  const loyaltyApi = useMemo(
    () => new LoyaltyApi(createApiClient(apiBaseUrl)),
    [apiBaseUrl, createApiClient],
  );
  const inventoryApi = useMemo(
    () => new InventoryApi(createApiClient(apiBaseUrl)),
    [apiBaseUrl, createApiClient],
  );

  const can = (action: BackofficeAction) =>
    Boolean(session && canPerformBackofficeAction(session, action));
  const has = (feature: Parameters<typeof hasSessionFeature>[1]) =>
    Boolean(session && hasSessionFeature(session.access, feature));
  const hasLoyalty = has('LOYALTY_POINTS');
  const canSellProducts = has('POS_PRODUCT_SALES');

  // Entitlement, not business type, decides: the Stok tab needs the INVENTORY grant and inventory:read.
  const inventory = useMemo(
    () =>
      has('INVENTORY') && can('readInventory')
        ? {
            api: inventoryApi,
            canConfigure: can('configureInventory'),
            locations: locations.map((location) => ({
              id: location.id,
              name: location.name ?? location.displayName ?? location.code,
            })),
          }
        : undefined,
    // `has` and `can` read the session only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, inventoryApi, locations],
  );

  return {
    session,
    api,
    loyaltyApi,
    currency,
    inventory,
    selectedLocationId,
    can,
    canSellProducts,
    canManageProducts: canSellProducts || has('INVENTORY'),
    canSellServices: has('POS_SERVICE_SALES'),
    canConfigureComposition: has('CATALOG_SERVICE_COMPOSITION'),
    canViewLoyalty: hasLoyalty && can('viewLoyalty'),
    canConfigureLoyalty: hasLoyalty && can('configureLoyalty'),
    /** A tracked Product needs both Catalog creation and stock configuration. */
    canCreateTrackedProduct: can('createCatalog') && Boolean(inventory?.canConfigure),
  };
}
