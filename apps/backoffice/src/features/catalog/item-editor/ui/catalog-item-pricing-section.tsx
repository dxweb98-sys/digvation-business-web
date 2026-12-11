import { DBadge, DCurrencyInput } from '@digvation/ui';

import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import { sellingModelCopy, sellsItemItself, type SellingModel } from '../../model/catalog-selling';
import { SellingModeChoice } from '../../ui/catalog-selling';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

export function CatalogItemPricingSection({
  editor,
  model,
  currency,
  fresh,
  canEditPrice,
  canEditSellingMode = true,
  currentPriceLoading,
  itemPriceError,
  storedItemPrice,
  formatMoney,
}: {
  editor: CatalogItemEditor;
  model: SellingModel;
  currency: string;
  fresh: boolean;
  canEditPrice: boolean;
  canEditSellingMode?: boolean;
  currentPriceLoading: boolean;
  itemPriceError: string | undefined;
  storedItemPrice: string | null;
  formatMoney: (amount: string, currency: string) => string;
}) {
  const { variantSelectionMode, defaultPrice } = editor.form;
  const { saving } = editor.ui;
  const { setFormField } = editor.actions;
  const { copy } = useCatalogLocalization();

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-xs font-medium text-[var(--color-text-muted)]">
          {copy('Choose how the item is sold')}
        </p>
        <SellingModeChoice
          value={variantSelectionMode}
          onChange={(value) => setFormField('variantSelectionMode', value)}
          disabled={!canEditPrice || !canEditSellingMode || saving}
        />
      </div>

      {sellsItemItself(model) ? (
        <div className="grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/30 p-4 md:grid-cols-[minmax(0,1fr)_18rem] md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <DBadge variant="secondary">{copy('Primary')}</DBadge>
              <p className="text-sm font-semibold text-[var(--color-text)]">{copy('Base price')}</p>
            </div>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              {copy('The item can be sold without choosing a variant. Variants are extra options.')}
            </p>
          </div>

          {canEditPrice ? (
            <DCurrencyInput
              label={copy('Base price')}
              aria-label={`${copy('Price without variant')} (${currency})`}
              value={defaultPrice}
              onValueChange={(value) => setFormField('defaultPrice', value)}
              placeholder={copy('For example: 100000')}
              error={itemPriceError}
              hint={
                !fresh && currentPriceLoading ? copy('Loading the current price...') : undefined
              }
            />
          ) : (
            <div className="md:text-right">
              <p className="text-xs text-[var(--color-text-muted)]">{copy('Base price')}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text)]">
                {defaultPrice
                  ? formatMoney(defaultPrice, currency)
                  : storedItemPrice
                    ? formatMoney(storedItemPrice, currency)
                    : copy('Not set')}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/30 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <DBadge variant="info">{copy('Variant required')}</DBadge>
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {copy('Price is set per variant')}
            </p>
          </div>
          <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
            {copy(sellingModelCopy.VARIANT_REQUIRED.description)}
            {storedItemPrice
              ? ` ${copy(
                  'Base price {amount} stays saved but is not used while this mode is active.',
                ).replace('{amount}', formatMoney(storedItemPrice, currency))}`
              : ''}
          </p>
        </div>
      )}
    </div>
  );
}
