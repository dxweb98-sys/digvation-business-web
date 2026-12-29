import {
  DButton,
  DConfirmDialog,
  DDataTable,
  DDialog,
  DInfoNote,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeDollarSign,
  Briefcase,
  ChevronRight,
  Clock,
  PackagePlus,
  Pencil,
  Tag,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { LoyaltyApi } from '../../../modules/loyalty/loyalty-api';
import type {
  CatalogApi,
  CatalogManagementItem,
  Category,
  DefaultPrice,
  Variant,
} from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';
import {
  explicitVariantPriceRange,
  variantPriceState,
  type VariantPriceState,
} from '../model/catalog-price-history';
import { sellingModel, sellingModelCopy } from '../model/catalog-selling';
import { sameAmount } from '../item-editor/model/variant-price-draft';
import { CatalogItemStockSettings } from './catalog-item-stock-settings';
import { useInventoryLocalization } from '../../inventory/localization/use-inventory-localization';
import { CatalogItemThumbnail } from './catalog-item-thumbnail';
import { CatalogServiceMaterials, type MaterialRow } from './catalog-service-materials';
import type { InventoryApi } from '../../inventory/api/inventory-api';
import type { StockLedgerApi } from '../../inventory/api/stock-ledger-api';
import { formatQuantity } from '../../inventory/model/stock-units';
import { CatalogVariantDetailDialog } from './catalog-variant-detail-dialog';
import { CatalogLoyaltyTile } from './catalog-loyalty-section';
import { ItemPriceHistory, VariantPriceLabel } from './catalog-pricing';
import { CatalogPanel, PriceLabel, Status } from './catalog-shared';

const HISTORY_PREVIEW = 5;

type SellingOptionRow =
  { kind: 'item'; id: string } | { kind: 'variant'; id: string; variant: Variant };

const keys = {
  prices: (itemId: string) => ['catalog', 'prices', itemId] as const,
  variants: (itemId: string) => ['catalog', 'variants', itemId] as const,
  variantPrice: (itemId: string, variantId: string, currency: string, effectiveAt: string) =>
    ['catalog', 'variant-price', itemId, variantId, currency, effectiveAt] as const,
};

function DetailFact({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="min-w-0 px-4 first:pl-0">
      <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
        <span className="text-[var(--color-text-muted)]">{icon}</span>
        <span>{label}</span>
      </div>
      <p className="mt-1 break-words text-sm font-semibold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

export function CatalogItemDetailDialog({
  item,
  categories,
  defaultPrice,
  defaultPriceLoading,
  currency,
  effectiveAt,
  api,
  loyaltyApi,
  canViewLoyalty,
  canUpdate,
  canViewPricing,
  inventoryApi,
  stockApi,
  locationId,
  locationName,
  pricingLocations = [],
  pricingTenantId,
  canCreatePricing,
  canCancelPricing,
  onPricingChanged,
  onVariantsChanged,
  stockJustSaved = false,
  onClose,
  onEdit,
}: {
  item: CatalogManagementItem | null;
  categories: Category[];
  defaultPrice: DefaultPrice | undefined;
  defaultPriceLoading: boolean;
  currency: string;
  effectiveAt: string;
  api: CatalogApi;
  loyaltyApi: LoyaltyApi;
  canViewLoyalty: boolean;
  canUpdate: boolean;
  canViewPricing: boolean;
  inventoryApi?: InventoryApi | undefined;
  stockApi?: StockLedgerApi | undefined;
  locationId?: string | null;
  locationName?: string | undefined;
  pricingLocations?: ReadonlyArray<{ id: string; name: string }>;
  pricingTenantId?: string | undefined;
  canCreatePricing: boolean;
  canCancelPricing: boolean;
  onPricingChanged: () => void;
  onVariantsChanged: () => void;
  /** Opens on the stock settings that were just saved with a new Product. */
  stockJustSaved?: boolean;
  onClose: () => void;
  onEdit: (item: CatalogManagementItem, tab?: 'pricing') => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const { copy, formatMoney, locale } = useCatalogLocalization();
  const [showAllHistory, setShowAllHistory] = useState(false);
  const { copy: inventoryCopy } = useInventoryLocalization();
  const [activeDetailTab, setActiveDetailTab] = useState<
    'variants' | 'materials' | 'history' | 'stock'
  >(stockJustSaved ? 'stock' : 'variants');
  const [statusTarget, setStatusTarget] = useState<Variant | null>(null);
  const [changingStatus, setChangingStatus] = useState(false);
  const [activating, setActivating] = useState(false);
  const [detailVariant, setDetailVariant] = useState<Variant | null>(null);

  const variants = useQuery({
    queryKey: keys.variants(item?.id ?? ''),
    queryFn: () => api.listVariants(item!.id),
    enabled: Boolean(item),
  });
  const priceHistory = useQuery({
    queryKey: keys.prices(item?.id ?? ''),
    queryFn: () => api.listPrices(item!.id),
    enabled: Boolean(item && canViewPricing),
  });
  const stock = useQuery({
    queryKey: ['catalog', 'item-stock', locationId ?? ''],
    queryFn: () => stockApi!.listStock(locationId!),
    enabled: Boolean(item && stockApi && locationId),
  });
  const composition = useQuery({
    queryKey: ['catalog', 'service-composition', item?.id ?? ''],
    queryFn: () => api.getServiceComposition(item!.id),
    enabled: item?.type === 'SERVICE',
  });
  const locationMode = useQuery({
    queryKey: ['catalog', 'location-pricing-mode', pricingTenantId],
    queryFn: () => api.locationPricingMode(),
    enabled: Boolean(item && canViewPricing),
  });
  const locationPrices = useQuery({
    queryKey: ['catalog', 'location-prices', item?.id ?? ''],
    queryFn: () => api.listAllPrices(item!.id),
    enabled: Boolean(item && canViewPricing),
  });
  const resolvedVariantPrices = useQueries({
    queries: (variants.data?.items ?? []).map((variant) => ({
      queryKey: keys.variantPrice(item?.id ?? '', variant.id, currency, effectiveAt),
      queryFn: () =>
        api.resolvePrice({
          catalogItemId: item!.id,
          catalogVariantId: variant.id,
          currency,
          effectiveAt,
        }),
      enabled: Boolean(item && canViewPricing),
    })),
  });

  if (!item) return null;

  const categoryName = item.categoryId
    ? (categories.find((candidate) => candidate.id === item.categoryId)?.name ?? item.categoryId)
    : copy('Not set');
  const history = (priceHistory.data?.items ?? []).filter((price) => price.locationId === null);
  const legacyPrices = (locationPrices.data ?? []).filter(
    (price) =>
      price.locationId &&
      !price.cancelledAt &&
      (!price.effectiveUntil ||
        new Date(price.effectiveUntil).getTime() > new Date(effectiveAt).getTime()),
  );
  const variantStates = new Map<string, VariantPriceState>(
    (variants.data?.items ?? []).map((variant, index) => [
      variant.id,
      variantPriceState(resolvedVariantPrices[index], variant.id),
    ]),
  );
  const activeVariants = (variants.data?.items ?? []).filter(
    (variant) => variant.status === 'ACTIVE',
  );
  const hasVariants = activeVariants.length > 0;
  const isService = item.type === 'SERVICE';
  const showStockSettings = Boolean(inventoryApi && item.type === 'PRODUCT');
  const overrides = new Map(
    (composition.data?.variantOverrides ?? [])
      .filter((entry) => entry.components.length > 0)
      .map((entry) => [entry.catalogVariantId, entry.components] as const),
  );
  const materialRows: MaterialRow[] = [
    ...(composition.data?.default ?? []).map((component) => ({
      key: `default-${component.id}`,
      component,
      variant: null,
    })),
    ...activeVariants.flatMap((variant) =>
      (overrides.get(variant.id) ?? []).map((component) => ({
        key: `${variant.id}-${component.id}`,
        component,
        variant,
      })),
    ),
  ];
  const stockRows = new Map(
    (stock.data?.items ?? [])
      .filter((row) => row.catalogItemId === item.id)
      .map((row) => [row.catalogVariantId ?? 'item', row] as const),
  );
  const stockLabel = (variantId: string) => {
    if (stock.isLoading) return '…';
    const row = stockRows.get(variantId);
    return row ? `${formatQuantity(row.quantity, locale)} ${row.baseUnit}` : '-';
  };
  const variantsWithoutPrice = activeVariants.filter(
    (variant) => variantStates.get(variant.id)?.kind === 'missing',
  ).length;

  const refreshPricing = () => {
    onPricingChanged();
    void client.invalidateQueries({ queryKey: ['catalog', 'location-prices', item.id] });
    void client.invalidateQueries({ queryKey: ['catalog', 'variant-price'] });
  };
  const refreshVariantsAndCount = () => {
    void client.invalidateQueries({ queryKey: keys.variants(item.id) });
    onVariantsChanged();
  };

  const model = sellingModel(hasVariants, item.variantSelectionMode);
  const optionRows: SellingOptionRow[] = [
    ...(model === 'ITEM_AND_VARIANTS' ? [{ kind: 'item' as const, id: 'item' }] : []),
    ...(variants.data?.items ?? []).map((variant) => ({
      kind: 'variant' as const,
      id: variant.id,
      variant,
    })),
  ];

  const itemInactive = item.lifecycle === 'INACTIVE';
  const dimmed = (row: SellingOptionRow) =>
    row.kind === 'variant' && row.variant.status !== 'ACTIVE' ? 'opacity-50' : '';
  const optionColumns: TableColumn<SellingOptionRow>[] = [
    {
      key: 'sku',
      label: 'SKU',
      render: (row) => (
        <span className={`text-[var(--color-text-muted)] ${dimmed(row)}`}>
          {row.kind === 'item' ? '-' : row.variant.code}
        </span>
      ),
    },
    {
      key: 'name',
      label: copy('Variant'),
      render: (row) => (
        <span className={`font-medium text-[var(--color-text)] ${dimmed(row)}`}>
          {row.kind === 'item' ? copy('Base price') : row.variant.name}
        </span>
      ),
    },
    ...(canViewPricing
      ? [
          {
            key: 'price',
            label: copy('Price'),
            render: (row: SellingOptionRow) => (
              <div className={`font-semibold tabular-nums ${dimmed(row)}`}>
                {row.kind === 'item' ? (
                  <PriceLabel
                    price={defaultPrice}
                    loading={defaultPriceLoading}
                    emptyLabel={copy('Not set')}
                  />
                ) : (
                  <VariantPriceLabel
                    state={variantStates.get(row.variant.id) ?? { kind: 'loading' }}
                  />
                )}
              </div>
            ),
          } as TableColumn<SellingOptionRow>,
        ]
      : []),
    ...(isService
      ? [
          {
            key: 'materials',
            label: copy('Materials'),
            render: (row: SellingOptionRow) => {
              if (row.kind === 'item') return null;
              const own = overrides.get(row.variant.id);
              return own ? (
                <span className="rounded-full bg-[var(--color-brand)]/10 px-2 py-0.5 text-xs font-medium text-[var(--color-brand)]">
                  {copy('Custom materials')} · {own.length} {copy('materials')}
                </span>
              ) : (
                <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-xs text-[var(--color-text-muted)]">
                  {copy('Primary materials')}
                </span>
              );
            },
          } as TableColumn<SellingOptionRow>,
        ]
      : []),
    {
      key: 'status',
      label: copy('Status'),
      render: (row) =>
        row.kind === 'item' ? <Status value="ACTIVE" /> : <Status value={row.variant.status} />,
    },
    ...(stockApi && locationId
      ? [
          {
            key: 'stock',
            label: copy('Stock'),
            render: (row: SellingOptionRow) => (
              <span className="tabular-nums">
                {row.kind === 'variant' ? stockLabel(row.variant.id) : stockLabel('item')}
              </span>
            ),
          } as TableColumn<SellingOptionRow>,
        ]
      : []),
    {
      key: 'open',
      label: '',
      render: (row) =>
        row.kind === 'variant' ? (
          <button
            type="button"
            aria-label={`${copy('Variant details')} ${row.variant.name}`}
            onClick={() => setDetailVariant(row.variant)}
            className="inline-flex size-8 items-center justify-center rounded-md text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        ) : canCreatePricing && !itemInactive ? (
          <button
            type="button"
            aria-label={copy('Change price')}
            onClick={() => onEdit(item, 'pricing')}
            className="inline-flex size-8 items-center justify-center rounded-md text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            <BadgeDollarSign className="size-4" aria-hidden="true" />
          </button>
        ) : null,
    },
  ];

  const optionRange = explicitVariantPriceRange([
    ...(model === 'ITEM_AND_VARIANTS' && defaultPrice
      ? [
          {
            kind: 'explicit' as const,
            amount: defaultPrice.amount,
            currency: defaultPrice.currency,
          },
        ]
      : []),
    ...activeVariants.map(
      (variant) => variantStates.get(variant.id) ?? { kind: 'loading' as const },
    ),
  ]);
  const visibleHistory = showAllHistory ? history : history.slice(0, HISTORY_PREVIEW);

  const displayPrice =
    model === 'DIRECT'
      ? null
      : optionRange
        ? sameAmount(optionRange.min.amount, optionRange.max.amount)
          ? formatMoney(optionRange.min.amount, optionRange.min.currency)
          : `${formatMoney(optionRange.min.amount, optionRange.min.currency)} – ${formatMoney(
              optionRange.max.amount,
              optionRange.max.currency,
            )}`
        : '-';

  const activateItem = async () => {
    if (activating) return;
    setActivating(true);
    try {
      await api.updateItem(item, { lifecycle: 'ACTIVE' });
      onVariantsChanged();
      showToast({ variant: 'success', title: copy('Item activated.') });
      onClose();
    } catch (error) {
      if (!isSessionExpiredError(error)) {
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('The item could not be activated.'))
            .safeMessage,
        });
      }
    } finally {
      setActivating(false);
    }
  };

  const confirmVariantStatus = async () => {
    if (!statusTarget || changingStatus) return;
    setChangingStatus(true);
    try {
      await api.updateVariant(item.id, statusTarget, {
        status: statusTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
      });
      setStatusTarget(null);
      refreshVariantsAndCount();
      void client.invalidateQueries({ queryKey: ['catalog', 'default-prices'] });
      showToast({ variant: 'success', title: copy('Variant updated.') });
    } catch (error) {
      if (!isSessionExpiredError(error)) {
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('The variant could not be updated.'))
            .safeMessage,
        });
      }
    } finally {
      setChangingStatus(false);
    }
  };

  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      ariaLabel={copy('Item details')}
      title={
        <span className="flex items-center gap-2">
          <span>{copy('Item details')}</span>
        </span>
      }
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canUpdate ? (
            <DButton
              variant={item.lifecycle === 'INACTIVE' ? 'outline' : 'primary'}
              leftIcon={<Pencil className="size-4" />}
              onClick={() => onEdit(item)}
            >
              {copy('Edit item')}
            </DButton>
          ) : null}
          {canUpdate && item.lifecycle === 'INACTIVE' ? (
            <DButton loading={activating} onClick={() => void activateItem()}>
              {copy('Activate item')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        {canViewPricing && locationMode.isError ? (
          <DInfoNote variant="warning">
            {copy('Location pricing availability could not be checked.')}
          </DInfoNote>
        ) : null}
        {canViewPricing &&
        locationMode.data?.locationPricingEnabled === false &&
        locationPrices.isError ? (
          <DInfoNote variant="warning">
            {copy('Existing location prices could not be checked.')}
          </DInfoNote>
        ) : null}
        {canViewPricing &&
        locationMode.data?.locationPricingEnabled === false &&
        legacyPrices.length > 0 ? (
          <DInfoNote variant="warning">
            <p>
              {copy(
                'Existing location prices still apply until reconciled. Changing the general price may not change the selling price.',
              )}
            </p>
            <ul className="mt-2 list-disc pl-5">
              {legacyPrices.map((price) => (
                <li key={price.id}>
                  {price.catalogVariantName ?? copy('Without variant')} ·{' '}
                  {pricingLocations.find((location) => location.id === price.locationId)?.name ??
                    copy('Location')}{' '}
                  · {formatMoney(price.amount, price.currency)} · {price.effectiveFrom.slice(0, 10)}
                  {price.effectiveUntil ? ` – ${price.effectiveUntil.slice(0, 10)}` : ''}
                </li>
              ))}
            </ul>
          </DInfoNote>
        ) : null}
        <CatalogPanel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 gap-4">
              <CatalogItemThumbnail api={api} itemId={item.id} itemName={item.name} size="detail" />
              <div className="min-w-0 flex-1 self-center">
                <span className="rounded-md bg-[var(--color-brand)]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-brand)]">
                  {item.code}
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-xl font-semibold tracking-tight text-[var(--color-text)]">
                    {item.name}
                  </h2>
                  <Status value={item.lifecycle} />
                </div>
                {item.description?.trim() ? (
                  <p className="mt-1 max-w-md text-xs leading-5 text-[var(--color-text-muted)]">
                    {item.description.trim()}
                  </p>
                ) : null}
              </div>
            </div>

            {canViewPricing ? (
              <div
                className={`flex flex-col sm:items-end sm:text-right ${itemInactive ? 'opacity-50' : ''}`}
              >
                <p className="text-xs text-[var(--color-text-muted)]">
                  {model === 'DIRECT' ? copy('Price') : copy('Price range')}
                </p>
                <div className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
                  {model === 'DIRECT' ? (
                    <PriceLabel
                      price={defaultPrice}
                      loading={defaultPriceLoading}
                      emptyLabel={copy('Not set')}
                    />
                  ) : (
                    displayPrice
                  )}
                </div>
                <p className="mt-1 max-w-xs text-xs leading-5 text-[var(--color-text-muted)]">
                  {model === 'DIRECT'
                    ? copy(sellingModelCopy.DIRECT.description)
                    : copy('Varies by variant · {count} active variants').replace(
                        '{count}',
                        String(activeVariants.length),
                      )}
                </p>
                {canCreatePricing && !itemInactive && model === 'DIRECT' ? (
                  <div className="mt-2">
                    <DButton
                      variant="ghost"
                      size="sm"
                      leftIcon={<BadgeDollarSign className="size-4" />}
                      onClick={() => onEdit(item, 'pricing')}
                    >
                      {defaultPrice ? copy('Change price') : copy('Set price')}
                    </DButton>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mt-5 grid grid-cols-4 divide-x divide-[var(--color-border)] border-t border-[var(--color-border)] pt-4">
            <DetailFact
              label={copy('Type')}
              icon={<Briefcase className="size-3.5" aria-hidden="true" />}
              value={copy(item.type === 'SERVICE' ? 'Service' : 'Product')}
            />
            <DetailFact
              label={copy('Category')}
              icon={<Tag className="size-3.5" aria-hidden="true" />}
              value={categoryName}
            />
            <DetailFact
              label={item.type === 'SERVICE' ? copy('Duration') : copy('Sales')}
              icon={<Clock className="size-3.5" aria-hidden="true" />}
              value={
                item.type === 'SERVICE'
                  ? item.serviceDefinition?.defaultDurationMinutes != null
                    ? copy('{minutes} minutes').replace(
                        '{minutes}',
                        String(item.serviceDefinition.defaultDurationMinutes),
                      )
                    : copy('Not set')
                  : item.productUsage === 'COMPONENT_ONLY'
                    ? copy('Service material only')
                    : copy('Sold at checkout')
              }
            />
            <DetailFact
              label={copy('Add-on item')}
              icon={<PackagePlus className="size-3.5" aria-hidden="true" />}
              value={
                item.requireAdditionalItemAtSale === true
                  ? copy('Add-on item required')
                  : copy('Optional')
              }
            />
          </div>
          {canViewLoyalty ? (
            <div className="mt-4">
              <CatalogLoyaltyTile item={item} api={loyaltyApi} />
            </div>
          ) : null}
        </CatalogPanel>

        {stockJustSaved && showStockSettings && activeDetailTab === 'stock' ? (
          <DInfoNote variant="success">
            {variants.data?.items.length
              ? inventoryCopy('Stock settings of {count} variants were saved.', {
                  count: variants.data.items.length,
                })
              : inventoryCopy('Stock profile saved.')}
          </DInfoNote>
        ) : null}

        <CatalogPanel>
          <div className="border-b border-[var(--color-border)] px-4 pt-3">
            <div
              role="tablist"
              aria-label={copy('Item details')}
              className="flex min-w-0 gap-1 overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeDetailTab === 'variants'}
                onClick={() => setActiveDetailTab('variants')}
                className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  activeDetailTab === 'variants'
                    ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                    : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {copy('Variants')}
              </button>
              {isService ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === 'materials'}
                  onClick={() => setActiveDetailTab('materials')}
                  className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    activeDetailTab === 'materials'
                      ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                      : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {copy('Materials')}
                </button>
              ) : null}
              {canViewPricing ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === 'history'}
                  onClick={() => setActiveDetailTab('history')}
                  className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    activeDetailTab === 'history'
                      ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                      : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {copy('Price history')}
                </button>
              ) : null}
              {showStockSettings ? (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDetailTab === 'stock'}
                  onClick={() => setActiveDetailTab('stock')}
                  className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                    activeDetailTab === 'stock'
                      ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                      : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {copy('Stock')}
                </button>
              ) : null}
            </div>
          </div>

          {activeDetailTab === 'stock' && showStockSettings ? (
            <div role="tabpanel" aria-label={copy('Stock')} className="p-4">
              <CatalogItemStockSettings
                item={item}
                variants={variants.data?.items ?? []}
                api={inventoryApi!}
                locationId={locationId ?? null}
                locationName={locationName}
              />
            </div>
          ) : activeDetailTab === 'materials' && isService ? (
            <div role="tabpanel" aria-label={copy('Materials')} className="p-4">
              <CatalogServiceMaterials
                rows={materialRows}
                loading={composition.isLoading}
                error={composition.isError}
                inventoryApi={inventoryApi}
              />
            </div>
          ) : activeDetailTab === 'variants' || !canViewPricing ? (
            <div role="tabpanel" aria-label={copy('Variants')} className="p-4">
              {canViewPricing && variantsWithoutPrice > 0 ? (
                <div className="pb-4">
                  <DInfoNote variant="warning">
                    {copy('{count} active variants have no price and cannot be sold.').replace(
                      '{count}',
                      String(variantsWithoutPrice),
                    )}
                    {canUpdate && canCreatePricing
                      ? ` ${copy('Set their prices in Edit item → Pricing & variants.')}`
                      : ''}
                  </DInfoNote>
                </div>
              ) : null}
              <DDataTable
                columns={optionColumns}
                data={optionRows}
                loading={variants.isLoading}
                rowKey="id"
                emptyMessage={copy('This item has no variants.')}
              />
            </div>
          ) : (
            <div role="tabpanel" aria-label={copy('Price history')} className="p-4">
              <ItemPriceHistory
                entries={visibleHistory}
                loading={priceHistory.isLoading}
                error={priceHistory.isError}
                canCancel={canCancelPricing}
                onCancel={async (price) => {
                  await api.cancelPrice(price.id);
                  refreshPricing();
                }}
              />
              {history.length > HISTORY_PREVIEW ? (
                <div className="flex justify-center pt-3">
                  <DButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllHistory((current) => !current)}
                  >
                    {showAllHistory
                      ? copy('Show less')
                      : `${copy('Show all history')} (${history.length})`}
                  </DButton>
                </div>
              ) : null}
            </div>
          )}
        </CatalogPanel>
      </div>

      <CatalogVariantDetailDialog
        variant={detailVariant}
        price={
          detailVariant ? (
            <VariantPriceLabel state={variantStates.get(detailVariant.id) ?? { kind: 'loading' }} />
          ) : null
        }
        showPrice={canViewPricing}
        history={history
          .filter((entry) => entry.catalogVariantId === detailVariant?.id)
          .slice(0, 3)}
        stock={detailVariant && stockApi && locationId ? stockLabel(detailVariant.id) : null}
        locationName={locationName}
        canUpdate={canUpdate}
        onToggleStatus={(variant) => {
          setDetailVariant(null);
          setStatusTarget(variant);
        }}
        onClose={() => setDetailVariant(null)}
      />

      <DConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => void confirmVariantStatus()}
        title={
          statusTarget?.status === 'ACTIVE'
            ? copy('Deactivate variant?')
            : copy('Activate variant?')
        }
        message={
          statusTarget?.status === 'ACTIVE'
            ? copy('The variant is not available for new sales until it is activated again.')
            : copy('The variant becomes available for new sales again.')
        }
        confirmLabel={statusTarget?.status === 'ACTIVE' ? copy('Deactivate') : copy('Activate')}
        variant={statusTarget?.status === 'ACTIVE' ? 'danger' : 'primary'}
      />
    </DDialog>
  );
}
