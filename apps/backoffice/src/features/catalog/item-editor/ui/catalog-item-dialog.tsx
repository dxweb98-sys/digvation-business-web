import {
  DBadge,
  DButton,
  DConfirmDialog,
  DDatePicker,
  DDialog,
  DInfoNote,
  useToast,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { isSessionExpiredError } from '../../../../auth/backoffice-auth-context';
import {
  ITEM_TARGET_KEY,
  StockChangedElsewhere,
  StockProfileTab,
  inventoryFailure,
  useInventoryLocalization,
  useItemStockProfiles,
  type InventoryApi,
  type StockLocation,
  type StockTarget,
} from '../../../inventory';
import { useCatalogItemEditorData } from '../api/use-catalog-item-editor-data';
import {
  useCatalogItemEditorSave,
  type PersistedProduct,
  type StockPlan,
} from '../api/use-catalog-item-editor-save';
import { useServiceComposition } from '../api/use-service-composition';
import { deriveCatalogItemEditorValidation } from '../model/catalog-item-editor-validation';
import { useCatalogItemEditor } from '../model/use-catalog-item-editor';
import type { LoyaltyApi } from '../../../../modules/loyalty/loyalty-api';
import type { CatalogApi, Category, Item } from '../../api/catalog-api';
import { CatalogItemAdditionalInfoSection } from './catalog-item-additional-info-section';
import { CatalogItemCompositionSection } from './catalog-item-composition-section';
import { CatalogItemInformationSection } from './catalog-item-information-section';
import { CatalogItemPricingSection } from './catalog-item-pricing-section';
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
  initialName,
  requireTracking = false,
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
  onStockSaved,
}: {
  item: Item | null | undefined;
  initialTab?: 'additional' | 'pricing';
  /** Name a new item starts with. */
  initialName?: string | undefined;
  /** A new Product must be tracked in stock, so the form that asked for it can select it. */
  requireTracking?: boolean;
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
  /** A new Product and all of its stock settings were saved: show its stock. */
  onStockSaved?: ((item: Item) => void) | undefined;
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
    value: requireTracking ? 'stock' : initialTab,
  });
  const activeEditorTab =
    editorTabState.identity === editorIdentity ? editorTabState.value : initialTab;
  const setActiveEditorTab = (value: EditorTab) => {
    setEditorTabState({ identity: editorIdentity, value });
  };
  const { copy, formatMoney } = useCatalogLocalization();
  const editor = useCatalogItemEditor(item);

  const { setFormField } = editor.actions;
  useEffect(() => {
    if (fresh && initialName) setFormField('name', initialName);
  }, [fresh, initialName, setFormField]);

  // Service-only clients start a new item as a Service; Products may still be
  // catalogued as components even when direct Product selling is not enabled.
  useEffect(() => {
    if (fresh && !canManageProducts && canSellServices) setFormField('type', 'SERVICE');
    if (fresh && !canSellProducts && editor.form.type === 'PRODUCT' && editor.form.directlySellable)
      setFormField('directlySellable', false);
  }, [
    fresh,
    canSellProducts,
    canManageProducts,
    canSellServices,
    editor.form.type,
    editor.form.directlySellable,
    setFormField,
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
  const [priceCheckedAt, setPriceCheckedAt] = useState(0);
  const blocksPriceTransitionAt = (checkedAt: number) =>
    Boolean(
      item &&
      !pricingOnly &&
      activeVariants.length &&
      (item.variantSelectionMode === 'REQUIRED' || item.productUsage === 'COMPONENT_ONLY') &&
      editor.form.variantSelectionMode === 'OPTIONAL' &&
      (editor.form.type !== 'PRODUCT' || editor.form.directlySellable) &&
      !storedItemPrice &&
      selectedEffectiveFrom &&
      new Date(selectedEffectiveFrom).getTime() > checkedAt,
    );
  const itemPriceError = !validPrice
    ? copy('Price must be greater than zero.')
    : showIssues && blocksPriceTransitionAt(priceCheckedAt)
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
  // What a failed save of a new Product already persisted; the retry continues from there.
  const [persisted, setPersisted] = useState<PersistedProduct | null>(null);
  const [unknownResult, setUnknownResult] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const creating = fresh && editor.form.type === 'PRODUCT' && Boolean(inventory?.canConfigure);
  const showStock = creating || Boolean(inventory && item && item.type === 'PRODUCT');
  const stockEditable = Boolean(showStock && inventory?.canConfigure);
  const stockVariants = useQuery({
    queryKey: ['catalog', 'variants', item?.id ?? 'new'],
    queryFn: () => api.listVariants(item!.id),
    enabled: showStock && !fresh,
  });
  // Runtime requires a profile per variant once an item has variants (any status). Before the
  // Product exists the editor's draft keys stand in for the identities.
  const stockTargets = useMemo<StockTarget[]>(() => {
    if (creating) {
      const drafts = canCreateVariants ? editor.form.variants : [];
      return drafts.length
        ? drafts.map((draft, index) => ({
            key: draft.key,
            variantId: persisted?.variantIds.get(draft.key) ?? null,
            name: draft.name.trim() || `${inventoryCopy('Variant')} ${index + 1}`,
          }))
        : [{ key: ITEM_TARGET_KEY, variantId: null, name: editor.form.name.trim() }];
    }
    if (!item || !stockVariants.data) return [];
    const variants = stockVariants.data.items;
    return variants.length
      ? variants.map((variant) => ({ key: variant.id, variantId: variant.id, name: variant.name }))
      : [{ key: ITEM_TARGET_KEY, variantId: null, name: item.name }];
  }, [
    canCreateVariants,
    creating,
    editor.form.name,
    editor.form.variants,
    inventoryCopy,
    item,
    persisted,
    stockVariants.data,
  ]);
  const stock = useItemStockProfiles({
    api: inventory?.api as InventoryApi,
    itemId: item?.id ?? null,
    targets: stockTargets,
    enabled: showStock,
  });
  const [stockTarget, setStockTarget] = useState(ITEM_TARGET_KEY);
  const [stockIssues, setStockIssues] = useState(false);
  const [stockSaving, setStockSaving] = useState(false);
  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const activeStockTarget = stockTargets.some((target) => target.key === stockTarget)
    ? stockTarget
    : (stockTargets[0]?.key ?? ITEM_TARGET_KEY);
  const showStockFailure = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    if (error instanceof StockChangedElsewhere) {
      showToast({
        variant: 'warning',
        title: inventoryCopy(
          'These stock settings were changed elsewhere. Check what is shown, then save again.',
        ),
      });
      return;
    }
    const baseUnit = stock.saved.get(activeStockTarget)?.baseUnit ?? '';
    const failure = inventoryFailure(error, inventoryCopy, baseUnit);
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    if (failure.conflict) void stock.refresh(stock.dirtyKeys);
  };

  const { save, createIssue, variantRejected } = useCatalogItemEditorSave({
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

  const stockPlan = (): StockPlan => ({
    resume: persisted,
    saveStock: async (created, variantIds) => {
      await stock.saveAll({
        itemId: created.id,
        targets: stockTargets.map((target) => ({
          ...target,
          variantId: variantIds.get(target.key) ?? null,
        })),
      });
    },
    onDone: (created) => {
      if (onStockSaved) onStockSaved(created);
      else onClose();
    },
    onIncomplete: (progress, error) => {
      setPersisted(progress);
      setActiveEditorTab('stock');
      const failed = (error as { stockTargetKey?: string }).stockTargetKey;
      if (failed) setStockTarget(failed);
      showStockFailure(error);
    },
    onUnknownResult: () => setUnknownResult(true),
  });
  const saveWithStock = async () => {
    setStockSaving(true);
    try {
      await save(stockPlan());
    } finally {
      setStockSaving(false);
    }
  };
  const close = () => {
    if (saving || stockSaving) return;
    if (stock.dirty || createIssue) setDiscarding(true);
    else onClose();
  };
  const namesBy = (state: 'saved' | 'saving' | 'failed' | 'pending') =>
    stockTargets
      .filter((target) => stock.states[target.key] === state)
      .map((target) => target.name);
  const quoted = (names: readonly string[]) => names.map((name) => `“${name}”`).join(', ');
  const outstandingNames = stockTargets
    .filter((target) => stock.dirtyKeys.includes(target.key))
    .map((target) => target.name);
  const stockNotice = unknownResult ? (
    <DInfoNote variant="warning" title={inventoryCopy('The result of saving is not known')}>
      {inventoryCopy('Check the Catalog list before adding this product again.')}
    </DInfoNote>
  ) : persisted && stockSaving ? (
    <DInfoNote variant="info" title={inventoryCopy('Saving stock settings')}>
      {[
        inventoryCopy('{saved} of {total} variants saved.', {
          saved: namesBy('saved').length,
          total: stockTargets.filter((target) => stock.states[target.key]).length,
        }),
        namesBy('saving').length
          ? namesBy('pending').length
            ? inventoryCopy('Saving variant {name}, then {next}.', {
                name: quoted(namesBy('saving')),
                next: quoted(namesBy('pending')),
              })
            : inventoryCopy('Saving variant {name}.', { name: quoted(namesBy('saving')) })
          : '',
      ].join(' ')}
    </DInfoNote>
  ) : persisted ? (
    <DInfoNote variant="warning" title={inventoryCopy('The product was saved')}>
      {namesBy('saved').length
        ? [
            inventoryCopy('{names} saved.', { names: quoted(namesBy('saved')) }),
            namesBy('failed').length
              ? inventoryCopy('{names} could not be saved.', {
                  names: quoted(namesBy('failed')),
                })
              : '',
            namesBy('pending').length
              ? inventoryCopy('{names} has not been processed.', {
                  names: quoted(namesBy('pending')),
                })
              : '',
          ].join(' ')
        : inventoryCopy('Stock settings are not saved yet. Check the settings below or try again.')}
    </DInfoNote>
  ) : creating && stockSaving ? (
    <DInfoNote variant="info" title={inventoryCopy('Saving product')}>
      {inventoryCopy('After the product is saved, the stock settings of each variant are saved.')}
    </DInfoNote>
  ) : null;

  return (
    <DDialog
      open={item !== undefined}
      onClose={close}
      closeOnEscape={!stockDialogOpen}
      size="xl"
      ariaLabel={fresh && !persisted ? copy('Add item') : copy('Edit item')}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>{fresh && !persisted ? copy('Add item') : copy('Edit item')}</span>
          {!fresh && item ? (
            <>
              <DBadge variant="info">{item.code}</DBadge>
              <Status value={item.lifecycle} />
            </>
          ) : null}
        </span>
      }
      footer={
        createIssue || persisted || (creating && stockSaving) ? (
          <div className="flex justify-end gap-2">
            <DButton variant="secondary" disabled={stockSaving} onClick={close}>
              {inventoryCopy(persisted || createIssue ? 'Close' : 'Cancel')}
            </DButton>
            {/* A conflict or lost access ends recovery: there is nothing left to send. */}
            {!createIssue || createIssue === 'unknown' ? (
              <DButton
                disabled={saving || stockSaving || stock.hasIssues}
                onClick={() =>
                  void (persisted || (creating && stock.dirty) ? saveWithStock() : save())
                }
              >
                {inventoryCopy(saving || stockSaving ? 'Saving…' : 'Try saving again')}
              </DButton>
            ) : null}
          </div>
        ) : (
          <DialogFooter
            onClose={close}
            onSave={() => {
              const loyaltyInvalid = canConfigureLoyalty && loyaltyTouched && !loyaltyDraftValid;

              if (!validDefaultDuration || loyaltyInvalid) {
                editor.actions.setShowIssues(true);
                setActiveEditorTab('additional');
                return;
              }

              const checkedAt = Date.now();
              setPriceCheckedAt(checkedAt);
              if (!validPrice || variantsHaveIssues || blocksPriceTransitionAt(checkedAt)) {
                editor.actions.setShowIssues(true);
                setActiveEditorTab('pricing');
                return;
              }

              if (showComposition && compositionHasIssues) {
                editor.actions.setShowIssues(true);
                setActiveEditorTab('composition');
                return;
              }

              if (requireTracking && !stock.dirty) {
                setActiveEditorTab('stock');
                showToast({
                  variant: 'warning',
                  title: inventoryCopy('Turn on stock tracking so this item can be selected.'),
                });
                return;
              }

              if (stockEditable && stock.dirty) {
                if (stock.hasIssues) {
                  setStockIssues(true);
                  setActiveEditorTab('stock');
                  return;
                }
                if (creating) {
                  void saveWithStock();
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
            disabled={saving || stockSaving || unknownResult || !name.trim()}
          />
        )
      }
    >
      <div className="space-y-5">
        {createIssue ? (
          <DInfoNote
            variant="warning"
            title={
              createIssue === 'unknown'
                ? inventoryCopy('The result of saving is not known')
                : copy('Saving was stopped')
            }
          >
            {createIssue === 'unknown'
              ? copy('Try saving again. The same request is sent, so nothing is added twice.')
              : copy('Check the Catalog list before adding this item again.')}
          </DInfoNote>
        ) : null}
        <fieldset disabled={pricingOnly || Boolean(persisted) || Boolean(createIssue)}>
          <CatalogItemInformationSection
            editor={editor}
            fresh={fresh}
            storedLifecycle={item?.lifecycle}
            canSellProducts={canSellProducts}
            canManageProducts={canManageProducts}
            canSellServices={canSellServices}
            categoryOptions={categoryOptions}
            canManageImage={canManageImage}
            existingImage={existingImage.data}
          />
        </fieldset>

        <CatalogPanel ariaLabel={copy('Item settings')}>
          {/* The Product exists: only the stock settings are still being saved. */}
          <CatalogTabs
            value={activeEditorTab}
            ariaLabel={copy('Item settings')}
            tabs={[
              ...(!pricingOnly
                ? [{ value: 'additional' as const, label: copy('Other settings') }]
                : []),
              ...(showSellingSection
                ? [
                    {
                      value: 'pricing' as const,
                      label: copy('Pricing & variants'),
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
            onChange={(tab) => {
              // A rejected variant has to stay correctable after the Product is saved.
              if (!persisted || variantRejected) setActiveEditorTab(tab);
            }}
          />

          {/* What was sent stays as it was until its result is known. */}
          <fieldset disabled={Boolean(createIssue)}>
            {activeEditorTab === 'stock' && showStock ? (
              <div role="tabpanel" aria-label={inventoryCopy('Stock')}>
                <StockProfileTab
                  stock={stock}
                  targets={stockTargets}
                  notice={stockNotice}
                  locations={inventory?.locations ?? []}
                  readOnly={!stockEditable}
                  saving={stockSaving}
                  onDialogOpenChange={setStockDialogOpen}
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
                  validDefaultDuration={validDefaultDuration}
                  model={model}
                  canSellProducts={canSellProducts}
                  canManageProducts={canManageProducts}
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
                      onChange={(value) => {
                        setPriceCheckedAt(Date.now());
                        setScheduledPrice((current) => ({ ...current, value }));
                      }}
                      variant="date-time"
                      placeholder={copy('Select the date the price takes effect')}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </fieldset>
        </CatalogPanel>
      </div>
      {discarding ? (
        <DConfirmDialog
          open
          variant="danger"
          title={
            createIssue
              ? copy('Close before saving finishes?')
              : inventoryCopy('Close the stock settings?')
          }
          message={
            createIssue
              ? copy('Check the Catalog list before adding this item again.')
              : persisted
                ? inventoryCopy(
                    'The product is saved. If you close, unsaved changes for {names} are lost.',
                    { names: outstandingNames.join(', ') },
                  )
                : inventoryCopy('Unsaved stock settings will be lost.')
          }
          confirmLabel={inventoryCopy('Close anyway')}
          cancelLabel={inventoryCopy('Back')}
          onClose={() => setDiscarding(false)}
          onConfirm={onClose}
        />
      ) : null}
    </DDialog>
  );
}
