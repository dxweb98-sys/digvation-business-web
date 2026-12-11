import { useToast } from '@digvation/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { normalizeBackofficeApiError } from '../../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../../auth/backoffice-auth-context';
import type { LoyaltyApi, LoyaltyEarningRule } from '../../../../modules/loyalty/loyalty-api';
import type { CatalogApi, Item, Variant } from '../../api/catalog-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import { sellsItemItself, type SellingModel } from '../../model/catalog-selling';
import {
  buildCatalogItemBaseInput,
  normalizeOptionalCatalogCode,
} from '../model/catalog-item-editor-mapper';
import { compositionSubmission } from '../model/service-composition-draft';
import {
  sameAmount,
  variantIdentityChange,
  variantPriceSubmissions,
} from '../model/variant-price-draft';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

export function useCatalogItemEditorSave({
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
  existingImagePresent,
  disabled,
  variantsHaveIssues,
  shouldSaveComposition,
  compositionHasIssues,
  pricingOnly = false,
  selectedEffectiveFrom,
  onSaved,
  onClose,
}: {
  item: Item | null | undefined;
  editor: CatalogItemEditor;
  api: CatalogApi;
  loyaltyApi: LoyaltyApi;
  loyaltyRule: LoyaltyEarningRule | undefined;
  currency: string;
  model: SellingModel;
  parsedDefaultDuration: number | null;
  canCreateVariants: boolean;
  canUpdateVariants: boolean;
  canCreatePricing: boolean;
  canEditPrice: boolean;
  canManageImage: boolean;
  shouldSaveLoyalty: boolean;
  loyaltyPoints: number;
  existingImagePresent: boolean;
  disabled: boolean;
  variantsHaveIssues: boolean;
  shouldSaveComposition: boolean;
  compositionHasIssues: boolean;
  pricingOnly?: boolean;
  selectedEffectiveFrom: string | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const { showToast } = useToast();
  const { copy } = useCatalogLocalization();

  const refreshPricingViews = useCallback(() => {
    for (const key of ['prices', 'variants', 'variant-price', 'edit-price', 'edit-variant-price']) {
      void client.invalidateQueries({ queryKey: ['catalog', key] });
    }
  }, [client]);

  return useCallback(async () => {
    if (disabled) return;

    if (variantsHaveIssues || (shouldSaveComposition && compositionHasIssues)) {
      editor.actions.setShowIssues(true);
      return;
    }

    editor.actions.setSaving(true);

    let persistedItem: Item | null = null;
    let createdItem = false;
    const renamedVariants = new Map<string, Variant>();

    try {
      const baseInput = buildCatalogItemBaseInput({
        form: editor.form,
        parsedDefaultDuration,
      });
      const effectiveFrom = (
        selectedEffectiveFrom ? new Date(selectedEffectiveFrom) : new Date()
      ).toISOString();
      const createdVariantIds = new Map<string, string>();

      if (item === null) {
        const normalizedCode = normalizeOptionalCatalogCode(editor.form.code);
        persistedItem = await api.createItem({
          ...baseInput,
          ...(normalizedCode ? { code: normalizedCode } : {}),
          type: editor.form.type,
        });
        createdItem = true;

        if (canCreatePricing && sellsItemItself(model) && editor.form.defaultPrice.trim()) {
          await api.createPrice({
            catalogItemId: persistedItem.id,
            catalogVariantId: null,
            locationId: null,
            currency,
            amount: editor.form.defaultPrice.trim(),
            effectiveFrom,
          });
        }
      } else if (item) {
        // Name/code corrections go first: a rejected code (duplicate or reserved) then leaves the
        // item untouched and the editor open with Runtime's reason.
        if (canUpdateVariants) {
          for (const draft of editor.form.variants) {
            const change = variantIdentityChange(draft);
            if (!draft.record || !change) continue;
            renamedVariants.set(draft.key, await api.updateVariant(item.id, draft.record, change));
          }
        }

        const nextPrice = editor.form.defaultPrice.trim();
        const initialItemPrice = editor.actions.getInitialPrice();

        // The parent price goes first: Runtime requires it to exist when the item becomes sellable
        // both by itself and through its variants. A price on an item that is still REQUIRED is
        // valid, so a failure after this step never leaves an invalid item behind.
        if (
          canEditPrice &&
          sellsItemItself(model) &&
          nextPrice &&
          !(initialItemPrice && sameAmount(nextPrice, initialItemPrice))
        ) {
          const input = {
            catalogItemId: item.id,
            catalogVariantId: null,
            locationId: null,
            currency,
            amount: nextPrice,
            effectiveFrom,
          };

          await (initialItemPrice ? api.changePrice(input) : api.createPrice(input));
        }

        persistedItem = pricingOnly ? item : await api.updateItem(item, baseInput);
      }

      if (persistedItem && canCreateVariants && !pricingOnly) {
        for (const draft of editor.form.variants) {
          if (draft.id) continue;

          const normalizedVariantCode = normalizeOptionalCatalogCode(draft.code);
          const created = await api.createVariant(persistedItem.id, {
            ...(normalizedVariantCode ? { code: normalizedVariantCode } : {}),
            name: draft.name.trim(),
            status: 'ACTIVE',
          });
          createdVariantIds.set(draft.key, created.id);
        }
      }

      if (persistedItem && canEditPrice) {
        for (const submission of variantPriceSubmissions(editor.form.variants, createdVariantIds)) {
          await api.changeVariantPrices({
            catalogItemId: persistedItem.id,
            catalogVariantIds: submission.catalogVariantIds,
            currency,
            amount: submission.amount,
            effectiveFrom,
          });
        }
      }

      if (persistedItem && shouldSaveComposition) {
        try {
          await api.replaceServiceComposition(
            persistedItem.id,
            compositionSubmission(
              editor.composition,
              editor.form.variants.map((draft) => ({
                key: draft.key,
                variantId: draft.id ?? createdVariantIds.get(draft.key) ?? null,
              })),
              persistedItem.version,
            ),
          );
          void client.invalidateQueries({ queryKey: ['catalog', 'service-composition'] });
        } catch (error) {
          if (!isSessionExpiredError(error)) {
            showToast({
              variant: 'danger',
              title: normalizeBackofficeApiError(
                error,
                copy('Service saved, but its materials were not updated.'),
              ).safeMessage,
            });
          }
        }
      }

      if (persistedItem && shouldSaveLoyalty) {
        try {
          await loyaltyApi.updateEarningRule(persistedItem.id, {
            expectedVersion: loyaltyRule?.version ?? 0,
            behavior: editor.loyalty.behavior,
            fixedPointsPerUnit: editor.loyalty.behavior === 'FIXED' ? loyaltyPoints : 0,
          });

          void client.invalidateQueries({ queryKey: ['loyalty', 'earning-rules'] });
        } catch (error) {
          if (!isSessionExpiredError(error)) {
            showToast({
              variant: 'danger',
              title: normalizeBackofficeApiError(
                error,
                copy('Item saved, but its point rule was not updated.'),
              ).safeMessage,
            });
          }
        }
      }

      if (persistedItem && canManageImage) {
        if (editor.image.file) {
          await api.replaceItemImage(persistedItem.id, editor.image.file);
          void client.invalidateQueries({
            queryKey: ['catalog', 'image', persistedItem.id],
          });
        } else if (editor.image.removeRequested && existingImagePresent) {
          await api.removeItemImage(persistedItem.id);
          void client.invalidateQueries({
            queryKey: ['catalog', 'image', persistedItem.id],
          });
        }
      }

      refreshPricingViews();
      onSaved();

      showToast({
        variant: 'success',
        title: item === null ? copy('Item added.') : copy('Item updated.'),
      });

      onClose();
    } catch (error) {
      if (persistedItem) {
        refreshPricingViews();
        onSaved();

        showToast({
          variant: 'danger',
          title: createdItem
            ? copy('Item saved, but its initial settings are incomplete.')
            : copy('Item saved, but its price, image, or related settings were not fully updated.'),
        });

        onClose();
      } else {
        if (renamedVariants.size) {
          // Keep variants that were already corrected on their new version for the retry.
          refreshPricingViews();
          editor.actions.setFormField(
            'variants',
            editor.form.variants.map((draft) => {
              const record = renamedVariants.get(draft.key);
              return record ? { ...draft, record } : draft;
            }),
          );
        }
        if (!isSessionExpiredError(error)) {
          showToast({
            variant: 'danger',
            title: normalizeBackofficeApiError(error, copy('The item could not be saved.'))
              .safeMessage,
          });
        }
      }
    } finally {
      editor.actions.setSaving(false);
    }
  }, [
    api,
    canCreatePricing,
    canCreateVariants,
    canEditPrice,
    canManageImage,
    canUpdateVariants,
    client,
    copy,
    currency,
    disabled,
    editor,
    existingImagePresent,
    item,
    loyaltyApi,
    loyaltyPoints,
    loyaltyRule,
    model,
    onClose,
    onSaved,
    parsedDefaultDuration,
    pricingOnly,
    selectedEffectiveFrom,
    refreshPricingViews,
    shouldSaveComposition,
    compositionHasIssues,
    shouldSaveLoyalty,
    showToast,
    variantsHaveIssues,
  ]);
}
