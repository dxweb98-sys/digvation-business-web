import { DCheckbox, DInput, DSelect, DTextarea } from '@digvation/ui';

import type {
  LoyaltyConfiguration,
  LoyaltyEarningRule,
} from '../../../../modules/loyalty/loyalty-api';
import type { Category, Item } from '../../api/catalog-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import type { SellingModel } from '../../model/catalog-selling';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';
import { CatalogItemLoyaltySection } from './catalog-item-loyalty-section';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

export function CatalogItemAdditionalInfoSection({
  editor,
  fresh,
  categoryOptions,
  validDefaultDuration,
  canSellProducts,
  canManageProducts,
  canSellServices,
  canViewLoyalty,
  loyaltyRule,
  loyaltyConfiguration,
  loyaltyLoading,
  canConfigureLoyalty,
  loyaltyDraftValid,
}: {
  editor: CatalogItemEditor;
  fresh: boolean;
  categoryOptions: Category[];
  validDefaultDuration: boolean;
  canSellProducts: boolean;
  canManageProducts: boolean;
  canSellServices: boolean;
  model: SellingModel;
  canViewLoyalty: boolean;
  loyaltyRule: LoyaltyEarningRule | undefined;
  loyaltyConfiguration: LoyaltyConfiguration | undefined;
  loyaltyLoading: boolean;
  canConfigureLoyalty: boolean;
  loyaltyDraftValid: boolean;
}) {
  const {
    type,
    categoryId,
    description,
    defaultDurationMinutes,
    directlySellable,
    requireAdditionalItemAtSale,
  } = editor.form;
  const { setFormField } = editor.actions;
  const { copy } = useCatalogLocalization();

  return (
    <section aria-label={copy('Additional information')} className="p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <DSelect
          label={copy('Type')}
          value={type}
          onChange={(value) => setFormField('type', value as Item['type'])}
          disabled={!fresh}
          options={[
            {
              label: canManageProducts ? copy('Product') : copy('Product (service material)'),
              value: 'PRODUCT',
            },
            ...(canSellServices ? [{ label: copy('Service'), value: 'SERVICE' }] : []),
          ]}
        />

        <DSelect
          label={copy('Category')}
          value={categoryId}
          onChange={(value) => setFormField('categoryId', value as string | null)}
          clearable
          options={categoryOptions.map((category) => ({
            label:
              category.status === 'ACTIVE'
                ? category.name
                : `${category.name} · ${copy('Inactive')}`,
            value: category.id,
          }))}
        />
      </div>

      {type === 'SERVICE' ? (
        <div className="mt-4 max-w-sm">
          <DInput
            label={copy('Service duration (minutes)')}
            value={defaultDurationMinutes}
            onChange={(value) => setFormField('defaultDurationMinutes', value)}
            type="number"
            min={1}
            placeholder="30"
            error={
              validDefaultDuration ? undefined : copy('Duration must be a positive whole number.')
            }
            hint={copy('Optional')}
          />
        </div>
      ) : null}

      <fieldset className="mt-4" aria-label={copy('Add-on items at sale')}>
        <legend className="mb-2 text-xs font-medium text-[var(--color-text-muted)]">
          {copy('Add-on items at sale')}
        </legend>
        <label className="flex items-start gap-3">
          <DCheckbox
            checked={requireAdditionalItemAtSale}
            onChange={() =>
              setFormField('requireAdditionalItemAtSale', !requireAdditionalItemAtSale)
            }
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[var(--color-text)]">
              {copy('Require an add-on item at sale')}
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
              {copy(
                type === 'SERVICE'
                  ? 'The cashier must choose at least one add-on item before the service can be added to the cart. When unchecked, add-on items stay optional.'
                  : 'The cashier must choose at least one add-on item before the product can be added to the cart. When unchecked, add-on items stay optional.',
              )}
            </span>
          </span>
        </label>
      </fieldset>

      {type === 'PRODUCT' ? (
        <fieldset className="mt-4" aria-label={copy('Usage')}>
          <legend className="mb-2 text-xs font-medium text-[var(--color-text-muted)]">
            {copy('Usage')}
          </legend>
          <label className="flex items-start gap-3">
            <DCheckbox
              checked={directlySellable}
              onChange={() => setFormField('directlySellable', !directlySellable)}
              disabled={!canSellProducts}
              className="mt-0.5"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-[var(--color-text)]">
                {copy('Sold at checkout')}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
                {!canSellProducts && canManageProducts
                  ? copy('Product sales are not active; this product is not shown at checkout.')
                  : !canSellProducts
                    ? copy(
                        'Product sales are not active; the product is used only as a service material.',
                      )
                    : directlySellable
                      ? copy('Shown at checkout and usable as a service material.')
                      : copy('Used as a service material, not shown at checkout.')}
              </span>
            </span>
          </label>
        </fieldset>
      ) : null}

      {canViewLoyalty ? (
        <CatalogItemLoyaltySection
          editor={editor}
          loyaltyRule={loyaltyRule}
          configuration={loyaltyConfiguration}
          loading={loyaltyLoading}
          canConfigure={canConfigureLoyalty}
          loyaltyDraftValid={loyaltyDraftValid}
        />
      ) : null}

      <div className="mt-5 border-t border-[var(--color-border)] pt-5">
        <DTextarea
          label={copy('Description')}
          value={description}
          onChange={(value) => setFormField('description', value)}
          placeholder={copy('Item description (optional)')}
          className="min-h-28"
        />
      </div>
    </section>
  );
}
