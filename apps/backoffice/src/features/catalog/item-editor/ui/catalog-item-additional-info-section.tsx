import { DInput, DToggle } from '@digvation/ui';

import type {
  LoyaltyConfiguration,
  LoyaltyEarningRule,
} from '../../../../modules/loyalty/loyalty-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import type { SellingModel } from '../../model/catalog-selling';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';
import { CatalogItemLoyaltySection } from './catalog-item-loyalty-section';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

function SettingRow({
  title,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      </div>
      <DToggle checked={checked} disabled={disabled} ariaLabel={title} onChange={onChange} />
    </div>
  );
}

export function CatalogItemAdditionalInfoSection({
  editor,
  validDefaultDuration,
  canSellProducts,
  canManageProducts,
  canViewLoyalty,
  loyaltyRule,
  loyaltyConfiguration,
  loyaltyLoading,
  canConfigureLoyalty,
  loyaltyDraftValid,
}: {
  editor: CatalogItemEditor;
  validDefaultDuration: boolean;
  canSellProducts: boolean;
  canManageProducts: boolean;
  model: SellingModel;
  canViewLoyalty: boolean;
  loyaltyRule: LoyaltyEarningRule | undefined;
  loyaltyConfiguration: LoyaltyConfiguration | undefined;
  loyaltyLoading: boolean;
  canConfigureLoyalty: boolean;
  loyaltyDraftValid: boolean;
}) {
  const { type, defaultDurationMinutes, directlySellable, requireAdditionalItemAtSale } =
    editor.form;
  const { setFormField } = editor.actions;
  const { copy } = useCatalogLocalization();

  return (
    <section aria-label={copy('Additional information')} className="p-5">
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

      <div className="divide-y divide-[var(--color-border)]">
        {type === 'PRODUCT' ? (
          <SettingRow
            title={copy('Sold at checkout')}
            description={
              !canSellProducts && canManageProducts
                ? copy('Product sales are not active; this product is not shown at checkout.')
                : !canSellProducts
                  ? copy(
                      'Product sales are not active; the product is used only as a service material.',
                    )
                  : copy('Turn off if it is only used as a service material.')
            }
            checked={directlySellable}
            disabled={!canSellProducts}
            onChange={(value) => setFormField('directlySellable', value)}
          />
        ) : null}
        <SettingRow
          title={copy('Require an add-on item at sale')}
          description={copy(
            type === 'SERVICE'
              ? 'The cashier must choose at least one add-on item before the service can be added to the cart. When unchecked, add-on items stay optional.'
              : 'The cashier must choose at least one add-on item before the product can be added to the cart. When unchecked, add-on items stay optional.',
          )}
          checked={requireAdditionalItemAtSale}
          onChange={(value) => setFormField('requireAdditionalItemAtSale', value)}
        />
      </div>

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
    </section>
  );
}
