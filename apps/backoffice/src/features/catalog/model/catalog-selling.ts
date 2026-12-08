import type { VariantSelectionMode } from '../api/catalog-api';

export type SellingModel = 'DIRECT' | 'VARIANT_REQUIRED' | 'ITEM_AND_VARIANTS';

export function sellingModel(hasActiveVariants: boolean, mode: VariantSelectionMode): SellingModel {
  if (!hasActiveVariants) return 'DIRECT';
  return mode === 'OPTIONAL' ? 'ITEM_AND_VARIANTS' : 'VARIANT_REQUIRED';
}

/**
 * Editor intent must remain stable before variants exist.
 * Runtime/detail can still collapse an item with zero active variants to DIRECT.
 */
export function editorSellingModel(mode: VariantSelectionMode): SellingModel {
  return mode === 'OPTIONAL' ? 'ITEM_AND_VARIANTS' : 'VARIANT_REQUIRED';
}

export function sellsItemItself(model: SellingModel) {
  return model !== 'VARIANT_REQUIRED';
}

/** Localization keys; render through the Catalog `copy()` lookup. */
export const sellingModelCopy: Record<SellingModel, { label: string; description: string }> = {
  DIRECT: {
    label: 'Sold without variants',
    description: 'The item is sold at its base price.',
  },
  VARIANT_REQUIRED: {
    label: 'Variant required',
    description: 'The cashier must choose a variant. The item is not sold without a variant.',
  },
  ITEM_AND_VARIANTS: {
    label: 'Variants optional',
    description: 'The item is sold at its base price; variants are extra options.',
  },
};
