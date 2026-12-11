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
  Clock,
  PackagePlus,
  Pencil,
  Power,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { useState } from 'react';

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
import { CatalogItemThumbnail } from './catalog-item-thumbnail';
import { CatalogItemFixedComponents } from './catalog-item-fixed-components';
import type { InventoryApi } from '../../inventory/api/inventory-api';
import { CatalogLoyaltyTile } from './catalog-loyalty-section';
import { ItemPriceHistory, VariantPriceLabel } from './catalog-pricing';
import {
  CatalogInfoTile,
  CatalogPanel,
  CatalogPanelHeader,
  PriceLabel,
  Status,
} from './catalog-shared';

const HISTORY_PREVIEW = 5;

type SellingOptionRow =
  { kind: 'item'; id: string } | { kind: 'variant'; id: string; variant: Variant };

const keys = {
  prices: (itemId: string) => ['catalog', 'prices', itemId] as const,
  variants: (itemId: string) => ['catalog', 'variants', itemId] as const,
  variantPrice: (itemId: string, variantId: string, currency: string, effectiveAt: string) =>
    ['catalog', 'variant-price', itemId, variantId, currency, effectiveAt] as const,
};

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
  locationId,
  locationName,
  pricingLocations = [],
  pricingTenantId,
  canCreatePricing,
  canCancelPricing,
  onPricingChanged,
  onVariantsChanged,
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
  locationId?: string | null;
  locationName?: string | undefined;
  pricingLocations?: ReadonlyArray<{ id: string; name: string }>;
  pricingTenantId?: string | undefined;
  canCreatePricing: boolean;
  canCancelPricing: boolean;
  onPricingChanged: () => void;
  onVariantsChanged: () => void;
  onClose: () => void;
  onEdit: (item: CatalogManagementItem, tab?: 'pricing') => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const { copy, formatMoney } = useCatalogLocalization();
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [activeDetailTab, setActiveDetailTab] = useState<'variants' | 'history'>('variants');
  const [statusTarget, setStatusTarget] = useState<Variant | null>(null);
  const [changingStatus, setChangingStatus] = useState(false);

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
  const variantCount = variants.data?.items.length ?? item.variantCount;
  const activeVariants = (variants.data?.items ?? []).filter(
    (variant) => variant.status === 'ACTIVE',
  );
  const hasVariants = activeVariants.length > 0;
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

  const optionColumns: TableColumn<SellingOptionRow>[] = [
    {
      key: 'name',
      label: copy('Variant & SKU'),
      render: (row) =>
        row.kind === 'item' ? (
          <div className="flex min-w-0 items-center gap-3">
            <span className="size-2.5 shrink-0 rounded-full bg-[var(--color-text-muted)]/35" />
            <div className="min-w-0">
              <p className="font-medium text-[var(--color-text)]">{copy('Without variant')}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{copy('Base price')}</p>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            <span className="size-2.5 shrink-0 rounded-full bg-[var(--color-brand)]" />
            <div className="min-w-0">
              <p className="font-medium text-[var(--color-text)]">{row.variant.name}</p>
              <p className="text-xs text-[var(--color-text-muted)]">SKU: {row.variant.code}</p>
            </div>
          </div>
        ),
    },
    ...(canViewPricing
      ? [
          {
            key: 'price',
            label: copy('Price'),
            render: (row: SellingOptionRow) => (
              <div className="font-semibold tabular-nums">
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
    {
      key: 'status',
      label: copy('Status'),
      render: (row) =>
        row.kind === 'item' ? <Status value="ACTIVE" /> : <Status value={row.variant.status} />,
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
        : '—';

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
          <span className="size-2 rounded-full bg-[var(--color-brand)]" aria-hidden="true" />
          <span>{copy('Item details')}</span>
        </span>
      }
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canUpdate ? (
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(item)}>
              {copy('Edit item')}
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
        <CatalogPanel className="p-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-stretch">
            <div className="flex min-w-0 gap-4">
              <CatalogItemThumbnail api={api} itemId={item.id} itemName={item.name} size="detail" />
              <div className="min-w-0 flex-1 self-center">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-xl font-semibold tracking-tight text-[var(--color-text)]">
                    {item.name}
                  </h2>
                  <Status value={item.lifecycle} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-text-muted)]">
                  <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--color-text)]">
                    {item.code}
                  </span>
                  <span>•</span>
                  <span>{copy(item.type === 'SERVICE' ? 'Service' : 'Product')}</span>
                  <span>•</span>
                  <span className="font-medium text-[var(--color-brand)]">{categoryName}</span>
                </div>
                {item.type === 'SERVICE' ? (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>
                      {copy('Duration')}:{' '}
                      <strong className="font-medium text-[var(--color-text)]">
                        {item.serviceDefinition?.defaultDurationMinutes != null
                          ? copy('{minutes} minutes').replace(
                              '{minutes}',
                              String(item.serviceDefinition.defaultDurationMinutes),
                            )
                          : copy('Not set')}
                      </strong>
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            {canViewPricing ? (
              <div className="flex min-h-28 flex-col justify-center lg:items-end lg:text-right">
                <div className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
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
                <p className="mt-2 max-w-xs text-xs leading-5 text-[var(--color-text-muted)]">
                  {item.type === 'SERVICE' && model === 'DIRECT'
                    ? copy(
                        'General base price; configured materials and location prices are shown below.',
                      )
                    : model === 'VARIANT_REQUIRED'
                      ? copy(sellingModelCopy.VARIANT_REQUIRED.description)
                      : model === 'ITEM_AND_VARIANTS'
                        ? copy(sellingModelCopy.ITEM_AND_VARIANTS.description)
                        : copy(sellingModelCopy.DIRECT.description)}
                </p>
                {canCreatePricing && model === 'DIRECT' ? (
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
        </CatalogPanel>

        <CatalogPanel className="p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
            {copy('Additional information')}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <CatalogInfoTile
              label={copy('Type')}
              icon={<Briefcase className="size-3.5" aria-hidden="true" />}
              value={copy(item.type === 'SERVICE' ? 'Service' : 'Product')}
            />
            <CatalogInfoTile
              label={copy('Category')}
              icon={<Tag className="size-3.5" aria-hidden="true" />}
              value={categoryName}
            />
            <CatalogInfoTile
              label={
                item.type === 'SERVICE' ? copy('Service duration') : copy('How the item is sold')
              }
              icon={<Clock className="size-3.5" aria-hidden="true" />}
              value={
                item.type === 'SERVICE'
                  ? item.serviceDefinition?.defaultDurationMinutes != null
                    ? copy('{minutes} minutes').replace(
                        '{minutes}',
                        String(item.serviceDefinition.defaultDurationMinutes),
                      )
                    : copy('Not set')
                  : copy(sellingModelCopy[model].label)
              }
            />
            <CatalogInfoTile
              label={copy('Add-on items at sale')}
              icon={<PackagePlus className="size-3.5" aria-hidden="true" />}
              value={
                item.requireAdditionalItemAtSale === true
                  ? copy('Add-on item required')
                  : copy('Optional')
              }
            />
            {canViewLoyalty ? <CatalogLoyaltyTile item={item} api={loyaltyApi} /> : null}
          </div>

          <div className="mt-4 border-t border-[var(--color-border)] pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
              {copy('Item description')}
            </p>
            <div className="mt-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-3 py-2.5 text-sm">
              {item.description?.trim() ? (
                <p className="text-[var(--color-text)]">{item.description.trim()}</p>
              ) : (
                <p className="italic text-[var(--color-text-muted)]">
                  {copy('No description has been added for this item.')}
                </p>
              )}
            </div>
          </div>
        </CatalogPanel>

        <CatalogItemFixedComponents
          item={item}
          api={api}
          variants={variants.data?.items ?? []}
          inventoryApi={inventoryApi}
          currency={currency}
          effectiveAt={effectiveAt}
          locationId={locationId ?? null}
          locationName={locationName}
          canViewPricing={canViewPricing}
        />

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
                <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-[10px]">
                  {model === 'ITEM_AND_VARIANTS' ? optionRows.length : variantCount}
                </span>
              </button>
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
                  <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-[10px]">
                    {history.length}
                  </span>
                </button>
              ) : null}
            </div>
          </div>

          {activeDetailTab === 'variants' || !canViewPricing ? (
            <div role="tabpanel" aria-label={copy('Variants')}>
              <CatalogPanelHeader
                title={copy('Variants')}
                description={
                  model === 'ITEM_AND_VARIANTS'
                    ? copy(sellingModelCopy.ITEM_AND_VARIANTS.description)
                    : model === 'VARIANT_REQUIRED'
                      ? copy(sellingModelCopy.VARIANT_REQUIRED.description)
                      : copy('This item has no variants yet.')
                }
              />
              {canViewPricing && variantsWithoutPrice > 0 ? (
                <div className="px-4 pt-4">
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
                actions={[
                  {
                    label: copy('Change price'),
                    icon: <BadgeDollarSign className="size-4" />,
                    onClick: () => onEdit(item, 'pricing'),
                    show: (row) => canCreatePricing && row.kind === 'item',
                  },
                  {
                    label: copy('Deactivate variant'),
                    icon: <Power className="size-4" />,
                    onClick: (row) => row.kind === 'variant' && setStatusTarget(row.variant),
                    show: (row) =>
                      canUpdate && row.kind === 'variant' && row.variant.status === 'ACTIVE',
                  },
                  {
                    label: copy('Activate variant'),
                    icon: <RotateCcw className="size-4" />,
                    onClick: (row) => row.kind === 'variant' && setStatusTarget(row.variant),
                    show: (row) =>
                      canUpdate && row.kind === 'variant' && row.variant.status === 'INACTIVE',
                  },
                ]}
              />
            </div>
          ) : (
            <div role="tabpanel" aria-label={copy('Price history')}>
              <CatalogPanelHeader
                title={copy('Price history')}
                description={copy('The latest price changes are shown first.')}
                count={history.length}
              />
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
                <div className="flex justify-center border-t border-[var(--color-border)] px-4 py-3">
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
