import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { Item } from '../../api/catalog-api';
import type { useCatalogItemDialogAccess } from '../api/use-catalog-item-dialog-access';
import { CatalogItemDialog } from './catalog-item-dialog';

/**
 * The Catalog "Add item" editor opened from another form: a Product only, and it has to be tracked
 * in stock so the form that asked for it can select it.
 */
export function CatalogItemQuickCreate({
  access,
  initialName,
  onCreated,
  onClose,
}: {
  access: ReturnType<typeof useCatalogItemDialogAccess>;
  initialName: string;
  onCreated: (item: Item) => void;
  onClose: () => void;
}) {
  const { api, can } = access;
  const client = useQueryClient();
  const categories = useQuery({
    queryKey: ['catalog', 'category-options'],
    queryFn: () => api.listCategories({ limit: 100, offset: 0 }),
  });
  return (
    <CatalogItemDialog
      item={null}
      initialName={initialName}
      requireTracking
      categories={categories.data?.items ?? []}
      currency={access.currency}
      api={api}
      loyaltyApi={access.loyaltyApi}
      canViewLoyalty={access.canViewLoyalty}
      canConfigureLoyalty={access.canConfigureLoyalty}
      canViewPricing={can('viewPricing')}
      compositionLocationId={access.selectedLocationId || null}
      canCreatePricing={can('createPricing')}
      canCreateVariants={can('createCatalog')}
      canUpdateVariants={can('updateCatalog')}
      canManageImage={can('updateCatalog')}
      canEditComposition={false}
      canSellProducts={access.canSellProducts}
      canManageProducts={access.canManageProducts}
      canSellServices={false}
      inventory={access.inventory}
      onClose={onClose}
      onSaved={() => void client.invalidateQueries({ queryKey: ['catalog', 'items'] })}
      onStockSaved={onCreated}
    />
  );
}
