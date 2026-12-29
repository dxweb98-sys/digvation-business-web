import { useDeploymentBootstrap } from '@digvation/business-runtime';
import { useToast } from '@digvation/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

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
import {
  newCreateAttempt,
  sendCreate,
  UnresolvedCreate,
  type CreateAttempt,
  type CreateIssue,
} from '../model/create-attempt';
import { compositionSubmission } from '../model/service-composition-draft';
import {
  sameAmount,
  variantIdentityChange,
  variantPriceSubmissions,
} from '../model/variant-price-draft';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

/** What an earlier attempt already persisted, so a retry creates nothing twice. */
export interface PersistedProduct {
  item: Item;
  variantIds: ReadonlyMap<string, string>;
}

/**
 * A new Product saved together with its stock settings. Catalog and Inventory stay separate
 * writes, so a failure after the Product exists keeps the editor open for a retry.
 */
export interface StockPlan {
  resume: PersistedProduct | null;
  saveStock: (item: Item, variantIds: ReadonlyMap<string, string>) => Promise<void>;
  onDone: (item: Item) => void;
  onIncomplete: (persisted: PersistedProduct, error: unknown) => void;
  /** The create request has no answer and no code to recognise the Product by. */
  onUnknownResult: () => void;
}

const resultUnknown = (error: unknown) => {
  const { status } = normalizeBackofficeApiError(error, '');
  return status === null || status >= 500;
};

const saveFailureMessage = (error: unknown, copy: (text: string) => string) => {
  const { status, safeMessage } = normalizeBackofficeApiError(
    error,
    copy('The item could not be saved.'),
  );
  return status === 403
    ? copy('You do not have permission to save this item. Ask the owner to check your role.')
    : safeMessage;
};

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
  const keyedCreates = useDeploymentBootstrap().catalogCreateRetry === true;
  const session = useRef({
    item: null as CreateAttempt<Parameters<CatalogApi['createItem']>[0]> | null,
    variants: new Map<string, CreateAttempt<Parameters<CatalogApi['createVariant']>[1]>>(),
    persisted: null as PersistedProduct | null,
  });
  const [createIssue, setCreateIssue] = useState<CreateIssue | null>(null);
  const [variantRejected, setVariantRejected] = useState(false);

  const refreshPricingViews = useCallback(() => {
    for (const key of ['prices', 'variants', 'variant-price', 'edit-price', 'edit-variant-price']) {
      void client.invalidateQueries({ queryKey: ['catalog', key] });
    }
  }, [client]);

  const save = useCallback(
    async (plan?: StockPlan) => {
      if (disabled) return;

      if (variantsHaveIssues || (shouldSaveComposition && compositionHasIssues)) {
        editor.actions.setShowIssues(true);
        return;
      }

      editor.actions.setSaving(true);
      setCreateIssue(null);
      setVariantRejected(false);

      const resume = (keyedCreates ? session.current.persisted : plan?.resume) ?? null;
      let persistedItem: Item | null = null;
      let createdItem = false;
      const createdVariantIds = new Map(resume?.variantIds);
      const renamedVariants = new Map<string, Variant>();

      const applyRenamedVariants = () =>
        editor.actions.setFormField(
          'variants',
          editor.form.variants.map((draft) => {
            const record = renamedVariants.get(draft.key);
            return record ? { ...draft, record } : draft;
          }),
        );

      try {
        const baseInput = buildCatalogItemBaseInput({
          form: editor.form,
          parsedDefaultDuration,
        });
        const effectiveFrom = (
          selectedEffectiveFrom ? new Date(selectedEffectiveFrom) : new Date()
        ).toISOString();
        // A retry reads what Runtime already holds instead of trusting which request failed.
        const hasPrice = async (itemId: string, variantId: string | null, amount: string) =>
          (await api.listAllPrices(itemId)).some(
            (price) =>
              price.catalogVariantId === variantId &&
              !price.locationId &&
              !price.cancelledAt &&
              sameAmount(price.amount, amount),
          );

        if (item === null) {
          const normalizedCode = normalizeOptionalCatalogCode(editor.form.code);
          if (resume) persistedItem = resume.item;
          else {
            const body = () => ({
              ...baseInput,
              ...(normalizedCode ? { code: normalizedCode } : {}),
              type: editor.form.type,
            });
            persistedItem = keyedCreates
              ? await sendCreate(
                  (session.current.item ??= newCreateAttempt()),
                  body,
                  (input, key) => api.createItem(input, key),
                )
              : await api.createItem(body());
            createdItem = true;
          }

          const price = editor.form.defaultPrice.trim();
          if (
            canCreatePricing &&
            sellsItemItself(model) &&
            price &&
            !(resume && (await hasPrice(persistedItem.id, null, price)))
          ) {
            await api.createPrice({
              catalogItemId: persistedItem.id,
              catalogVariantId: null,
              locationId: null,
              currency,
              amount: price,
              effectiveFrom,
            });
          }
        } else if (resume) {
          // Everything before the variants was already saved by the earlier attempt.
          persistedItem = resume.item;
        } else if (item) {
          // Name/code corrections go first: a rejected code (duplicate or reserved) then leaves the
          // item untouched and the editor open with Runtime's reason.
          if (canUpdateVariants) {
            for (const draft of editor.form.variants) {
              const change = variantIdentityChange(draft);
              if (!draft.record || !change) continue;
              renamedVariants.set(
                draft.key,
                await api.updateVariant(item.id, draft.record, change),
              );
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
          // A keyed create is sent again under its key, so nothing has to be recognised by name.
          const existing =
            resume && !keyedCreates ? (await api.listVariants(persistedItem.id)).items : [];
          for (const draft of editor.form.variants) {
            if (draft.id || createdVariantIds.has(draft.key)) continue;

            const normalizedVariantCode = normalizeOptionalCatalogCode(draft.code);
            // Within this new Product, a variant of the same code (or name) that no draft has
            // claimed is the one whose response was lost.
            const claimed = new Set(createdVariantIds.values());
            const found = existing.find(
              (variant) =>
                !claimed.has(variant.id) &&
                (normalizedVariantCode
                  ? variant.code === normalizedVariantCode
                  : variant.name === draft.name.trim()),
            );
            if (found) {
              createdVariantIds.set(draft.key, found.id);
              continue;
            }
            const body = () => ({
              ...(normalizedVariantCode ? { code: normalizedVariantCode } : {}),
              name: draft.name.trim(),
              status: 'ACTIVE' as const,
            });
            const itemId = persistedItem.id;
            let created: Variant;
            if (keyedCreates) {
              let attempt = session.current.variants.get(draft.key);
              if (!attempt) session.current.variants.set(draft.key, (attempt = newCreateAttempt()));
              try {
                created = await sendCreate(attempt, body, (input, key) =>
                  api.createVariant(itemId, input, key),
                );
              } catch (error) {
                if (!(error instanceof UnresolvedCreate)) setVariantRejected(true);
                throw error;
              }
            } else created = await api.createVariant(itemId, body());
            createdVariantIds.set(draft.key, created.id);
          }
        }

        if (persistedItem && canEditPrice) {
          for (const submission of variantPriceSubmissions(
            editor.form.variants,
            createdVariantIds,
          )) {
            // An existing item never reaches its variant prices before its variants are saved.
            if (resume && item === null) {
              const priced = await Promise.all(
                submission.catalogVariantIds.map((variantId) =>
                  hasPrice(persistedItem!.id, variantId, submission.amount),
                ),
              );
              if (priced.every(Boolean)) continue;
            }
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

        if (plan && persistedItem) await plan.saveStock(persistedItem, createdVariantIds);

        refreshPricingViews();
        onSaved();

        showToast({
          variant: 'success',
          title: item === null ? copy('Item added.') : copy('Item updated.'),
        });

        if (plan && persistedItem) plan.onDone(persistedItem);
        else onClose();
      } catch (error) {
        if (keyedCreates) {
          session.current.persisted = persistedItem
            ? { item: persistedItem, variantIds: createdVariantIds }
            : null;
        }
        if (error instanceof UnresolvedCreate) {
          setCreateIssue(error.issue);
          if (renamedVariants.size) applyRenamedVariants();
          if (persistedItem) onSaved();
          if (error.issue === 'denied') {
            showToast({
              variant: 'danger',
              title: saveFailureMessage(error.cause, copy),
            });
          }
          return;
        }
        if (plan && persistedItem) {
          refreshPricingViews();
          onSaved();
          plan.onIncomplete({ item: persistedItem, variantIds: createdVariantIds }, error);
          return;
        }
        if (plan && resultUnknown(error) && !normalizeOptionalCatalogCode(editor.form.code)) {
          plan.onUnknownResult();
          return;
        }
        if (persistedItem) {
          refreshPricingViews();
          onSaved();

          showToast({
            variant: 'danger',
            title: createdItem
              ? copy('Item saved, but its initial settings are incomplete.')
              : copy(
                  'Item saved, but its price, image, or related settings were not fully updated.',
                ),
          });

          onClose();
        } else {
          if (renamedVariants.size) {
            // Keep variants that were already corrected on their new version for the retry.
            refreshPricingViews();
            applyRenamedVariants();
          }
          if (!isSessionExpiredError(error)) {
            showToast({
              variant: 'danger',
              title: saveFailureMessage(error, copy),
            });
          }
        }
      } finally {
        editor.actions.setSaving(false);
      }
    },
    [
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
      keyedCreates,
      variantsHaveIssues,
    ],
  );

  return { save, createIssue, variantRejected };
}
