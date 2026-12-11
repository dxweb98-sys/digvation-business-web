import { DBadge, DDatePicker, DDialog, useToast } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { isSessionExpiredError } from '../../../../auth/backoffice-auth-context';
import {
  ITEM_TARGET_KEY,
  StockProfileTab,
  inventoryFailure,
  useInventoryLocalization,
  useItemStockProfiles,
  type InventoryApi,
  type StockLocation,
  type StockTarget,
} from '../../../inventory';
import { useCatalogItemEditorData } from '../api/use-catalog-item-editor-data';
import { useCatalogItemEditorSave } from '../api/use-catalog-item-editor-save';
import { useServiceComposition } from '../api/use-service-composition';
import { deriveCatalogItemEditorValidation } from '../model/catalog-item-editor-validation';
import { useCatalogItemEditor } from '../model/use-catalog-item-editor';
import type { LoyaltyApi } from '../../../../modules/loyalty/loyalty-api';
import type { CatalogApi, Category, Item } from '../../api/catalog-api';
import { CatalogItemAdditionalInfoSection } from './catalog-item-additional-info-section';
import { CatalogItemCompositionSection } from './catalog-item-composition-section';
import { CatalogItemInformationSection } from './catalog-item-information-section';
import { CatalogItemPricingSection } from './catalog-item-pricing-section';
import { CatalogItemSaveSummarySection } from './catalog-item-save-summary-section';
import { CatalogItemVariantsSection } from './catalog-item-variants-section';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import { variantPriceState } from '../../model/catalog-price-history';
import { CatalogPanel, DialogFooter, Status } from '../../ui/catalog-shared';
import { CatalogTabs } from '../../ui/catalog-tabs';
import { editableAmount } from '../model/variant-price-draft';

type EditorTab = 'additional' | 'pricing' | 'composition' | 'stock';
const EFFECTIVE_FROM = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const nowLocalMinute = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function CatalogItemDialog({
  item,
  initialTab = 'additional',
  pricingOnly = false,
  categories,
  currency,
  api,
  loyaltyApi,
  canViewLoyalty,
  canConfigureLoyalty,
  canViewPricing,
  canCreatePricing,
  canCreateVariants,
  canUpdateVariants,
  canManageImage,
  canEditComposition,
  compositionLocationId = null,
  canSellProducts = true,
  canManageProducts = canSellProducts,
  canSellServices = true,
  inventory,
  onClose,
  onSaved,
}: {
  item: Item | null | undefined;
  initialTab?: 'additional' | 'pricing';
  pricingOnly?: boolean;
  categories: Category[];
  currency: string;
  api: CatalogApi;
  loyaltyApi: LoyaltyApi;
  canViewLoyalty: boolean;
  canConfigureLoyalty: boolean;
  canViewPricing: boolean;
  canCreatePricing: boolean;
  canCreateVariants: boolean;
  canUpdateVariants: boolean;
  canManageImage: boolean;
  canEditComposition: boolean;
  compositionLocationId?: string | null;
  canSellProducts?: boolean;
  canManageProducts?: boolean;
  canSellServices?: boolean;
  /** Present only with the INVENTORY grant and inventory:read: adds the Stok tab to Products. */
  inventory?:
    | {
        api: InventoryApi;
        canConfigure: boolean;
        locations: readonly StockLocation[];
      }
    | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fresh = item === null;
  const editorIdentity = item === undefined ? 'closed' : item === null ? 'new' : item.id;
  const [scheduledPrice, setScheduledPrice] = useState(() => ({
    identity: editorIdentity,
    value: null as string | null,
    defaultValue: nowLocalMinute(),
  }));
  if (scheduledPrice.identity !== editorIdentity) {
    setScheduledPrice({ identity: editorIdentity, value: null, defaultValue: nowLocalMinute() });
  }
  const selectedEffectiveFrom =
    scheduledPrice.identity === editorIdentity ? scheduledPrice.value : null;
  const [editorTabState, setEditorTabState] = useState<{
    identity: string;
    value: EditorTab;
  }>({
    identity: editorIdentity,
    value: initialTab,
  });
  const activeEditorTab =
    editorTabState.identity === editorIdentity ? editorTabState.value : initialTab;
  const setActiveEditorTab = (value: EditorTab) => {
    setEditorTabState({ identity: editorIdentity, value });
  };
  const { copy, formatMoney } = useCatalogLocalization();
  const editor = useCatalogItemEditor(item);

  // Service-only clients start a new item as a Service; Products may still be
  // catalogued as components even when direct Product selling is not enabled.
  useEffect(() => {
    if (fresh && !canManageProducts && canSellServices)
      editor.actions.setFormField('type', 'SERVICE');
    if (fresh && !canSellProducts && editor.form.type === 'PRODUCT' && editor.form.directlySellable)
      editor.actions.setFormField('directlySellable', false);
  }, [
    fresh,
    canSellProducts,
    canManageProducts,
    canSellServices,
    editor.form.type,
    editor.form.directlySellable,
    editor.actions.setFormField,
  ]);

  const { name } = editor.form;
  const { touched: loyaltyTouched, behavior: loyaltyBehavior } = editor.loyalty;
  const { showIssues, saving } = editor.ui;
  const { hydrateDefaultPriceOnce, hydrateVariantsOnce, hydrateLoyaltyOnce } = editor.actions;
  const effectiveAt = editor.effectiveAt;

  const {
    existingImage,
    currentPrice,
    existingVariants,
    activeVariants,
    variantPrices,
    variantPricesLoading,
    loyaltyConfiguration,
    loyaltyRules,
    loyaltyRule,
  } = useCatalogItemEditorData({
    item,
    currency,
    effectiveAt,
    api,
    loyaltyApi,
    canViewPricing,
    canViewLoyalty,
  });

  useEffect(() => {
    if (!canViewLoyalty || loyaltyConfiguration.isLoading || (item && loyaltyRules.isLoading)) {
      return;
    }

    const behavior =
      loyaltyRule?.behavior ?? loyaltyConfiguration.data?.defaultEarningBehavior ?? 'FIXED';
    const points =
      loyaltyRule?.fixedPointsPerUnit ?? loyaltyConfiguration.data?.defaultFixedPointsPerUnit;

    hydrateLoyaltyOnce(behavior, points !== undefined ? String(points) : '');
  }, [
    canViewLoyalty,
    hydrateLoyaltyOnce,
    item,
    loyaltyConfiguration.data,
    loyaltyConfiguration.isLoading,
    loyaltyRule,
    loyaltyRules.isLoading,
  ]);

  useEffect(() => {
    if (fresh || currentPrice.isLoading) return;

    const amount = currentPrice.data?.items[0]?.amount ?? null;
    hydrateDefaultPriceOnce(amount, amount ? editableAmount(amount) : '');
  }, [currentPrice.data, currentPrice.isLoading, fresh, hydrateDefaultPriceOnce]);

  useEffect(() => {
    if (fresh || variantPricesLoading || !existingVariants.data) return;

    hydrateVariantsOnce(
      activeVariants.map((variant, index) => {
        const state = variantPriceState(variantPrices[index], variant.id);
        const persistedPrice = state.kind === 'explicit' ? state.amount : null;
        return {
          key: variant.id,
          id: variant.id,
          record: variant,
          code: variant.code,
          name: variant.name,
          price: persistedPrice ? editableAmount(persistedPrice) : '',
          persistedPrice,
          priceUnknown: state.kind === 'unavailable',
        };
      }),
    );
    // Drafts are seeded once from the first complete read; later refetches must not reset edits.
    // Drafts intentionally hydrate once per editor identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh, variantPricesLoading, existingVariants.data, hydrateVariantsOnce]);

  const canEditPrice = fresh ? canCreatePricing : canViewPricing && canCreatePricing;
  const showComposition = editor.form.type === 'SERVICE' && canEditComposition;
  const serviceComposition = useServiceComposition({
    item,
    api,
    enabled: showComposition,
    composition: editor.composition,
    variantKeys: editor.form.variants.map((variant) => variant.key),
    hydrate: editor.actions.hydrateCompositionOnce,
  });
  const compositionHasIssues = serviceComposition.hasIssues;
  const {
    parsedDefaultDuration,
    validDefaultDuration,
    hasVariants,
    model,
    itemPriceMissing,
    validPrice,
    variantsHaveIssues,
    loyaltyPoints,
    loyaltyDraftValid,
  } = deriveCatalogItemEditorValidation({
    form: editor.form,
    loyalty: editor.loyalty,
    canEditPrice,
  });
  const storedItemPrice = fresh ? null : (currentPrice.data?.items[0]?.amount ?? null);
  const futureParentPriceBlocksTransition = Boolean(
    item &&
    !pricingOnly &&
    activeVariants.length &&
    (item.variantSelectionMode === 'REQUIRED' || item.productUsage === 'COMPONENT_ONLY') &&
    editor.form.variantSelectionMode === 'OPTIONAL' &&
    (editor.form.type !== 'PRODUCT' || editor.form.directlySellable) &&
    !storedItemPrice &&
    selectedEffectiveFrom &&
    new Date(selectedEffectiveFrom).getTime() > Date.now(),
  );
  const itemPriceError = !validPrice
    ? copy('Price must be greater than zero.')
    : showIssues && futureParentPriceBlocksTransition
      ? copy('Set a current base price before scheduling a future price.')
      : showIssues && itemPriceMissing
        ? copy('Enter the price without a variant.')
        : undefined;
  const showPrice = canViewPricing || (fresh && canCreatePricing);
  const showSellingSection =
    showPrice ||
    canCreateVariants ||
    (!fresh && canViewPricing && (hasVariants || variantPricesLoading));
  const inactiveVariantCount = (existingVariants.data?.items ?? []).length - activeVariants.length;
  const loyaltyDraftChanged = loyaltyRule
    ? loyaltyBehavior !== loyaltyRule.behavior || loyaltyPoints !== loyaltyRule.fixedPointsPerUnit
    : loyaltyTouched;
  const shouldSaveLoyalty =
    canConfigureLoyalty && loyaltyTouched && loyaltyDraftValid && loyaltyDraftChanged;
  const disabled =
    !name.trim() ||
    (selectedEffectiveFrom !== null && !EFFECTIVE_FROM.test(selectedEffectiveFrom)) ||
    !validDefaultDuration ||
    !validPrice ||
    (canConfigureLoyalty && loyaltyTouched && !loyaltyDraftValid) ||
    saving;

  const categoryOptions = useMemo(
    () =>
      categories.filter(
        (category) => category.status === 'ACTIVE' || category.id === item?.categoryId,
      ),
    [categories, item?.categoryId],
  );

  const { showToast } = useToast();
  const { copy: inventoryCopy } = useInventoryLocalization();
  const showStock = Boolean(inventory && item && item.type === 'PRODUCT');
  const stockEditable = Boolean(showStock && inventory?.canConfigure);
  const stockVariants = useQuery({
    queryKey: ['catalog', 'variants', item?.id ?? 'new'],
    queryFn: () => api.listVariants(item!.id),
    enabled: showStock,
  });
  // Runtime requires a profile per variant once an item has variants (any status).
  const stockTargets = useMemo<StockTarget[]>(() => {
    if (!item || !stockVariants.data) return [];
    const variants = stockVariants.data.items;
    return variants.length
      ? variants.map((variant) => ({ key: variant.id, variantId: variant.id, name: variant.name }))
      : [{ key: ITEM_TARGET_KEY, variantId: null, name: item.name }];
  }, [item, stockVariants.data]);
  const stock = useItemStockProfiles({
    api: inventory?.api as InventoryApi,
    itemId: item?.id ?? null,
    targets: stockTargets,
    enabled: showStock,
  });
  const [stockTarget, setStockTarget] = useState(ITEM_TARGET_KEY);
  const [stockIssues, setStockIssues] = useState(false);
  const [stockSaving, setStockSaving] = useState(false);
  const activeStockTarget = stockTargets.some((target) => target.key === stockTarget)
    ? stockTarget
    : (stockTargets[0]?.key ?? ITEM_TARGET_KEY);
  const showStockFailure = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    const baseUnit = stock.saved.get(activeStockTarget)?.baseUnit ?? '';
    const failure = inventoryFailure(error, inventoryCopy, baseUnit);
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    if (failure.conflict) void stock.refresh(stock.dirtyKeys);
  };

  const save = useCatalogItemEditorSave({
    item,
    editor,
    api,
    loyaltyApi,
    loyaltyRule,
    currency,
    model,
    parsedDefaultDuration,
    canCreateVariants,
    canUpdateVariants,
    canCreatePricing,
    canEditPrice,
    canManageImage,
    shouldSaveLoyalty,
    loyaltyPoints,
    existingImagePresent: Boolean(existingImage.data),
    disabled,
    variantsHaveIssues,
    shouldSaveComposition: showComposition && editor.composition.touched,
    compositionHasIssues,
    pricingOnly,
    selectedEffectiveFrom,
    onSaved,
    onClose,
  });

  return (
    <DDialog
      open={item !== undefined}
      onClose={onClose}
      size="xl"
      ariaLabel={fresh ? copy('Add item') : copy('Edit item')}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="size-2 rounded-full bg-[var(--color-brand)]" aria-hidden="true" />
          <span>{fresh ? copy('Add item') : copy('Edit item')}</span>
          {!fresh && item ? (
            <>
              <DBadge variant="info">{item.code}</DBadge>
              <Status value={item.lifecycle} />
            </>
          ) : null}
        </span>
      }
      footer={
        <DialogFooter
          onClose={onClose}
          onSave={() => {
            const loyaltyInvalid = canConfigureLoyalty && loyaltyTouched && !loyaltyDraftValid;

            if (!validDefaultDuration || loyaltyInvalid) {
              editor.actions.setShowIssues(true);
              setActiveEditorTab('additional');
              return;
            }

            if (!validPrice || variantsHaveIssues || futureParentPriceBlocksTransition) {
              editor.actions.setShowIssues(true);
              setActiveEditorTab('pricing');
              return;
            }

            if (showComposition && compositionHasIssues) {
              editor.actions.setShowIssues(true);
              setActiveEditorTab('composition');
              return;
            }

            if (stockEditable && stock.dirty) {
              if (stock.hasIssues) {
                setStockIssues(true);
                setActiveEditorTab('stock');
                return;
              }
              void (async () => {
                setStockSaving(true);
                try {
                  await stock.saveAll();
                  showToast({ variant: 'success', title: inventoryCopy('Stock profile saved.') });
                } catch (error) {
                  setActiveEditorTab('stock');
                  showStockFailure(error);
                  return;
                } finally {
                  setStockSaving(false);
                }
                await save();
              })();
              return;
            }

            void save();
          }}
          disabled={saving || stockSaving || !name.trim()}
        />
      }
    >
      <div className="space-y-5">
        <fieldset disabled={pricingOnly}>
          <CatalogItemInformationSection
            editor={editor}
            fresh={fresh}
            storedLifecycle={item?.lifecycle}
            canSellProducts={canSellProducts}
            canManageImage={canManageImage}
            existingImage={existingImage.data}
          />
        </fieldset>

        <CatalogPanel ariaLabel={copy('Item settings')}>
          <CatalogTabs
            value={activeEditorTab}
            ariaLabel={copy('Item settings')}
            tabs={[
              ...(!pricingOnly
                ? [{ value: 'additional' as const, label: copy('Additional information') }]
                : []),
              ...(showSellingSection
                ? [
                    {
                      value: 'pricing' as const,
                      label: copy('Pricing & variants'),
                      count: editor.form.variants.length,
                    },
                  ]
                : []),
              ...(showComposition && !pricingOnly
                ? [{ value: 'composition' as const, label: copy('Service materials') }]
                : []),
              ...(showStock && !pricingOnly
                ? [{ value: 'stock' as const, label: inventoryCopy('Stock') }]
                : []),
            ]}
            onChange={setActiveEditorTab}
          />

          {activeEditorTab === 'stock' && showStock ? (
            <div role="tabpanel" aria-label={inventoryCopy('Stock')}>
              <StockProfileTab
                stock={stock}
                targets={stockTargets}
                locations={inventory?.locations ?? []}
                readOnly={!stockEditable || stockSaving}
                showIssues={stockIssues}
                activeTarget={activeStockTarget}
                onActiveTargetChange={setStockTarget}
                onCopied={(count) =>
                  showToast({
                    variant: 'success',
                    title: inventoryCopy('Stock settings copied to {count} variants.', { count }),
                  })
                }
                onCopyFailed={(error) => showStockFailure(error)}
              />
            </div>
          ) : activeEditorTab === 'composition' && showComposition ? (
            <div role="tabpanel" aria-label={copy('Service materials')}>
              {serviceComposition.error ? (
                <p role="alert" className="p-5 text-sm text-[var(--color-danger)]">
                  {copy('Service materials could not be loaded.')}
                </p>
              ) : (
                <CatalogItemCompositionSection
                  composition={editor.composition}
                  variants={editor.form.variants}
                  infoByProduct={serviceComposition.infoByProduct}
                  loading={!fresh && serviceComposition.loading}
                  showIssues={showIssues}
                  disabled={saving}
                  api={api}
                  inventoryApi={inventory?.api}
                  currency={currency}
                  effectiveAt={effectiveAt}
                  locationId={compositionLocationId}
                  onChange={editor.actions.setComposition}
                />
              )}
            </div>
          ) : activeEditorTab === 'additional' || !showSellingSection ? (
            <div role="tabpanel" aria-label={copy('Additional information')}>
              <CatalogItemAdditionalInfoSection
                editor={editor}
                fresh={fresh}
                categoryOptions={categoryOptions}
                validDefaultDuration={validDefaultDuration}
                model={model}
                canSellProducts={canSellProducts}
                canManageProducts={canManageProducts}
                canSellServices={canSellServices}
                canViewLoyalty={canViewLoyalty}
                loyaltyRule={loyaltyRule}
                loyaltyConfiguration={loyaltyConfiguration.data}
                loyaltyLoading={
                  loyaltyConfiguration.isLoading || (!fresh && loyaltyRules.isLoading)
                }
                canConfigureLoyalty={canConfigureLoyalty}
                loyaltyDraftValid={loyaltyDraftValid}
              />
            </div>
          ) : (
            <div role="tabpanel" aria-label={copy('Pricing & variants')} className="p-5">
              {showPrice ? (
                <CatalogItemPricingSection
                  editor={editor}
                  model={model}
                  currency={currency}
                  fresh={fresh}
                  canEditPrice={canEditPrice}
                  canEditSellingMode={!pricingOnly}
                  currentPriceLoading={currentPrice.isLoading}
                  itemPriceError={itemPriceError}
                  storedItemPrice={storedItemPrice}
                  formatMoney={formatMoney}
                />
              ) : null}

              <CatalogItemVariantsSection
                editor={editor}
                model={model}
                currency={currency}
                fresh={fresh}
                canViewPricing={canViewPricing}
                canEditPrice={canEditPrice}
                canCreateVariants={canCreateVariants && !pricingOnly}
                canUpdateVariants={canUpdateVariants && !pricingOnly}
                variantPricesLoading={variantPricesLoading}
                inactiveVariantCount={inactiveVariantCount}
              />

              {!fresh && canEditPrice ? (
                <div className="mt-5">
                  <DDatePicker
                    label={copy('Effective from')}
                    value={selectedEffectiveFrom ?? scheduledPrice.defaultValue}
                    onChange={(value) => setScheduledPrice((current) => ({ ...current, value }))}
                    variant="date-time"
                    placeholder={copy('Select the date the price takes effect')}
                  />
                </div>
              ) : null}

              {fresh && hasVariants && canEditPrice ? (
                <CatalogItemSaveSummarySection
                  editor={editor}
                  model={model}
                  currency={currency}
                  formatMoney={formatMoney}
                />
              ) : null}
            </div>
          )}
        </CatalogPanel>
      </div>
    </DDialog>
  );
}
