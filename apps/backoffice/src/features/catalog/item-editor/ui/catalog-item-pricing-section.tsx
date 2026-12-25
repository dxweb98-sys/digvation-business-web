import { DCurrencyInput, DSelect } from '@digvation/ui';
import type { ReactNode } from 'react';

import type { VariantSelectionMode } from '../../api/catalog-api';

import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import { sellingModelCopy, sellsItemItself, type SellingModel } from '../../model/catalog-selling';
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
    <div className="divide-y divide-[var(--color-border)]">
      <PricingRow
        title={copy('How it is sold')}
        description={copy(
          variantSelectionMode === 'OPTIONAL'
            ? 'The item can be sold directly at the base price. Variants are an extra choice.'
            : 'The cashier must choose a variant. The price is set per variant.',
        )}
      >
        <DSelect
          aria-label={copy('How it is sold')}
          value={variantSelectionMode}
          onChange={(value) => setFormField('variantSelectionMode', value as VariantSelectionMode)}
          disabled={!canEditPrice || !canEditSellingMode || saving}
          options={[
            { label: copy('Optional variants'), value: 'OPTIONAL' },
            { label: copy('Required variants'), value: 'REQUIRED' },
          ]}
          clearable={false}
          containerClassName="w-52"
        />
      </PricingRow>

      {sellsItemItself(model) ? (
        <PricingRow
          title={copy('Base price')}
          description={copy('Price of the item without choosing a variant.')}
        >
          {canEditPrice ? (
            <DCurrencyInput
              aria-label={`${copy('Price without variant')} (${currency})`}
              value={defaultPrice}
              onValueChange={(value) => setFormField('defaultPrice', value)}
              placeholder={copy('For example: 100000')}
              error={itemPriceError}
              hint={
                !fresh && currentPriceLoading ? copy('Loading the current price...') : undefined
              }
              containerClassName="w-52"
            />
          ) : (
            <p className="text-lg font-semibold tabular-nums text-[var(--color-text)]">
              {defaultPrice
                ? formatMoney(defaultPrice, currency)
                : storedItemPrice
                  ? formatMoney(storedItemPrice, currency)
                  : copy('Not set')}
            </p>
          )}
        </PricingRow>
      ) : (
        <div className="py-3">
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {copy('Price is set per variant')}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">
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

export function PricingRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 first:pt-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      </div>
      {children}
    </div>
  );
}
