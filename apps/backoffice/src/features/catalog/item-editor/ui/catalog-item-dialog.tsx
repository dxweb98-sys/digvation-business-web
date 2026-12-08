import { DBadge, DDialog } from '@digvation/ui';
import { useEffect, useMemo, useState } from 'react';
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

export function CatalogItemDialog({
  item,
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
  canSellProducts = true,
  canSellServices = true,
  onClose,
  onSaved,
}: {
  item: Item | null | undefined;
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
  canSellProducts?: boolean;
  canSellServices?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const fresh = item === null;
  const editorIdentity = item === undefined ? 'closed' : item === null ? 'new' : item.id;
  const [editorTabState, setEditorTabState] = useState<{
    identity: string;
    value: 'additional' | 'pricing' | 'composition';
  }>({
    identity: editorIdentity,
    value: 'additional',
  });
  const activeEditorTab =
    editorTabState.identity === editorIdentity ? editorTabState.value : 'additional';
  const setActiveEditorTab = (value: 'additional' | 'pricing' | 'composition') => {
    setEditorTabState({ identity: editorIdentity, value });
  };
  const { copy, formatMoney } = useCatalogLocalization();
  const editor = useCatalogItemEditor(item);

  // Service-only clients start a new item as a Service; Products may still be
  // catalogued as components even when direct Product selling is not enabled.
  useEffect(() => {
    if (fresh && !canSellProducts && canSellServices)
      editor.actions.setFormField('type', 'SERVICE');
    if (fresh && !canSellProducts && editor.form.type === 'PRODUCT' && editor.form.directlySellable)
      editor.actions.setFormField('directlySellable', false);
  }, [
    fresh,
    canSellProducts,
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
  const itemPriceError = !validPrice
    ? copy('Price must be greater than zero.')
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

            if (!validPrice || variantsHaveIssues) {
              editor.actions.setShowIssues(true);
              setActiveEditorTab('pricing');
              return;
            }

            if (showComposition && compositionHasIssues) {
              editor.actions.setShowIssues(true);
              setActiveEditorTab('composition');
              return;
            }

            void save();
          }}
          disabled={saving || !name.trim()}
        />
      }
    >
      <div className="space-y-5">
        <CatalogItemInformationSection
          editor={editor}
          fresh={fresh}
          storedLifecycle={item?.lifecycle}
          canSellProducts={canSellProducts}
          canManageImage={canManageImage}
          existingImage={existingImage.data}
        />

        <CatalogPanel ariaLabel={copy('Item settings')}>
          <CatalogTabs
            value={activeEditorTab}
            ariaLabel={copy('Item settings')}
            tabs={[
              { value: 'additional', label: copy('Additional information') },
              ...(showSellingSection
                ? [
                    {
                      value: 'pricing' as const,
                      label: copy('Pricing & variants'),
                      count: editor.form.variants.length,
                    },
                  ]
                : []),
              ...(showComposition
                ? [{ value: 'composition' as const, label: copy('Service materials') }]
                : []),
            ]}
            onChange={setActiveEditorTab}
          />

          {activeEditorTab === 'composition' && showComposition ? (
            <div role="tabpanel" aria-label={copy('Service materials')}>
              <CatalogItemCompositionSection
                composition={editor.composition}
                variants={editor.form.variants}
                infoByProduct={serviceComposition.infoByProduct}
                loading={!fresh && serviceComposition.loading}
                showIssues={showIssues}
                disabled={saving}
                api={api}
                currency={currency}
                effectiveAt={effectiveAt}
                onChange={editor.actions.setComposition}
              />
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
                canCreateVariants={canCreateVariants}
                canUpdateVariants={canUpdateVariants}
                variantPricesLoading={variantPricesLoading}
                inactiveVariantCount={inactiveVariantCount}
              />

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
