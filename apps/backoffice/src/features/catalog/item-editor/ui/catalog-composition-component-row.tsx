import {
  DButton,
  DCheckbox,
  DAutocomplete,
  DCurrencyInput,
  DDecimalInput,
  DRadio,
  DSelect,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import type { CatalogApi } from '../../api/catalog-api';
import type { InventoryApi } from '../../../inventory/api/inventory-api';
import { baseQuantityPreview, lineUnitOptions } from '../../../inventory/model/stock-quantity';
import { useInventoryLocalization } from '../../../inventory/localization/use-inventory-localization';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import type { ComponentProductInfo } from '../api/use-service-composition';
import {
  componentContribution,
  componentDraftIssue,
  type ComponentDraftIssue,
  type CompositionComponentDraft,
} from '../model/service-composition-draft';

const issueMessage: Record<ComponentDraftIssue, string> = {
  PRODUCT_REQUIRED: 'Choose a product.',
  VARIANT_REQUIRED: 'Choose a product variant.',
  QUANTITY_INVALID: 'Quantity must be greater than zero, with up to 4 decimal places.',
  FIXED_PRICE_INVALID: 'Enter the custom price per unit.',
  DUPLICATE: 'The same product and variant is already in these materials.',
};

export function CompositionComponentRow({
  component,
  info,
  duplicateKeys,
  showIssues,
  disabled,
  api,
  inventoryApi,
  currency,
  effectiveAt,
  locationId,
  onChange,
  onRemove,
}: {
  component: CompositionComponentDraft;
  info: ComponentProductInfo | undefined;
  duplicateKeys: ReadonlySet<string>;
  showIssues: boolean;
  disabled: boolean;
  api: CatalogApi;
  inventoryApi?: InventoryApi | undefined;
  currency: string;
  effectiveAt: string;
  locationId: string | null;
  onChange: (change: Partial<CompositionComponentDraft>) => void;
  onRemove: () => void;
}) {
  const { copy, formatMoney } = useCatalogLocalization();
  const { copy: inventoryCopy } = useInventoryLocalization();
  const profiles = useQuery({
    queryKey: ['inventory', 'item-profiles', component.productId],
    queryFn: () => inventoryApi!.listItemProfiles(component.productId!),
    enabled: Boolean(inventoryApi && component.productId),
  });
  const profile = profiles.data?.find(
    (entry) => entry.catalogVariantId === component.productVariantId,
  );
  const selectedUnit = component.stockUnitId
    ? `unit:${component.stockUnitId}`
    : component.standardUnit
      ? `std:${component.standardUnit}`
      : null;
  const option =
    profile &&
    lineUnitOptions(profile).find(
      (unit) => unit.value === (selectedUnit ?? `std:${profile.baseUnit}`),
    );
  const baseQuantity = baseQuantityPreview(component.quantity, option);
  const componentOnlyLabel = copy('Service material only');
  const [search, setSearch] = useState('');
  const requirement = info?.requirement ?? 'NONE';
  const issue = componentDraftIssue(component, requirement, duplicateKeys);
  const visibleIssue =
    issue && (showIssues || issue === 'DUPLICATE') ? copy(issueMessage[issue]) : undefined;
  const following = component.addsPrice && component.priceSource === 'FOLLOW_PRODUCT_PRICE';
  const fixed = component.addsPrice && component.priceSource === 'FIXED_COMPONENT_PRICE';

  const products = useQuery({
    queryKey: ['catalog', 'composition-product-search', search.trim()],
    queryFn: () =>
      api.listItems({
        type: 'PRODUCT',
        lifecycle: 'ACTIVE',
        limit: 20,
        offset: 0,
        ...(search.trim() ? { q: search.trim() } : {}),
      }),
    staleTime: 15_000,
  });

  const productOptions = useMemo(() => {
    const found = new Map<string, { label: string; usage: string }>();
    for (const product of products.data?.items ?? []) {
      found.set(product.id, {
        label: product.name,
        usage: product.productUsage,
      });
    }
    if (component.productId && !found.has(component.productId))
      found.set(component.productId, {
        label: component.productLabel,
        usage: component.productUsage ?? 'STANDALONE_AND_COMPONENT',
      });
    return [...found].map(([value, product]) => ({
      value,
      label:
        product.usage === 'COMPONENT_ONLY'
          ? `${product.label} · ${componentOnlyLabel}`
          : product.label,
    }));
  }, [
    component.productId,
    component.productLabel,
    component.productUsage,
    componentOnlyLabel,
    products.data,
  ]);

  const referenceReady =
    (following || fixed) &&
    Boolean(component.productId) &&
    (requirement !== 'REQUIRED' || Boolean(component.productVariantId));
  const referencePrice = useQuery({
    queryKey: [
      'catalog',
      'composition-reference-price',
      component.productId,
      component.productVariantId,
      locationId,
      currency,
      effectiveAt,
    ],
    queryFn: () =>
      api.resolvePrice({
        catalogItemId: component.productId!,
        catalogVariantId: component.productVariantId,
        locationId,
        currency,
        effectiveAt,
      }),
    enabled: referenceReady,
    retry: false,
  });
  const unitAmount = following
    ? (referencePrice.data?.amount ?? null)
    : fixed
      ? component.fixedPrice.trim() || null
      : null;
  const contribution = unitAmount ? componentContribution(component.quantity, unitAmount) : null;

  const variantOptions = (info?.variants ?? []).map((variant) => ({
    value: variant.id,
    label: variant.name,
  }));

  return (
    <li className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div
        className={`grid gap-3 md:items-start ${inventoryApi ? 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_6.5rem_9rem_auto]' : 'md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_auto]'}`}
      >
        <DAutocomplete
          label={copy('Product')}
          ariaLabel={copy('Material product')}
          placeholder={copy('Search products')}
          options={productOptions}
          value={component.productId}
          loading={products.isFetching}
          disabled={disabled}
          onSearchChange={setSearch}
          error={!component.productId ? visibleIssue : undefined}
          onChange={(value) => {
            const id = value === null ? null : String(value);
            const chosen = products.data?.items.find((product) => product.id === id);
            onChange({
              productId: id,
              productLabel: chosen?.name ?? '',
              productUsage: chosen?.productUsage ?? null,
              productVariantId: null,
              stockUnitId: null,
              standardUnit: null,
              unitChanged: Boolean(inventoryApi),
            });
          }}
        />

        {variantOptions.length ? (
          <DSelect
            label={copy('Variant')}
            value={component.productVariantId}
            options={variantOptions}
            placeholder={
              requirement === 'REQUIRED'
                ? copy('Choose a variant')
                : copy('Product without variant')
            }
            clearable={requirement !== 'REQUIRED'}
            disabled={disabled}
            error={issue === 'VARIANT_REQUIRED' ? visibleIssue : undefined}
            onChange={(value) =>
              onChange({
                productVariantId: value === null ? null : String(value),
                stockUnitId: null,
                standardUnit: null,
                unitChanged: Boolean(inventoryApi),
              })
            }
          />
        ) : (
          <div aria-hidden="true" />
        )}

        <DDecimalInput
          label={copy('Quantity')}
          value={component.quantity}
          scale={4}
          disabled={disabled}
          onValueChange={(quantity) => onChange({ quantity })}
          error={issue === 'QUANTITY_INVALID' ? visibleIssue : undefined}
        />

        {inventoryApi ? (
          profile ? (
            <DSelect
              label={inventoryCopy('Unit of measure')}
              value={selectedUnit}
              options={lineUnitOptions(profile).map(({ value, label }) => ({ value, label }))}
              clearable
              disabled={disabled}
              hint={
                baseQuantity && selectedUnit
                  ? inventoryCopy('= {amount} per service', {
                      amount: `${baseQuantity} ${profile!.baseUnit}`,
                    })
                  : profile
                    ? inventoryCopy('Empty uses the base unit ({unit}).', {
                        unit: profile.baseUnit,
                      })
                    : undefined
              }
              placeholder={inventoryCopy('Empty uses the base unit ({unit}).', {
                unit: profile.baseUnit,
              })}
              onChange={(value) => {
                const selected = value === null ? '' : String(value);
                onChange({
                  stockUnitId: selected.startsWith('unit:') ? selected.slice(5) : null,
                  standardUnit: selected.startsWith('std:') ? selected.slice(4) : null,
                  unitChanged: true,
                });
              }}
            />
          ) : (
            <div />
          )
        ) : null}

        <DButton
          variant="ghost"
          size="sm"
          aria-label={copy('Remove material')}
          className="md:mt-6"
          disabled={disabled}
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </DButton>
      </div>

      {profile ? (
        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
          {profile.trackingMethod === 'PER_TRANSACTION'
            ? inventoryCopy('Stock tracking: per transaction.')
            : profile.trackingMethod === 'PERIODIC'
              ? inventoryCopy('Stock tracking: periodic; usage is recorded through stock counts.')
              : inventoryCopy('Stock tracking: not tracked; stock is not deducted.')}
        </p>
      ) : null}
      {profile?.pendingTrackingMethod ? (
        <p className="mt-1 text-xs text-[var(--color-warning)]">
          {inventoryCopy(
            'Pending tracking method: {method}. It applies after the next posted stock count that includes this item.',
            {
              method: inventoryCopy(
                profile.pendingTrackingMethod === 'PER_TRANSACTION'
                  ? 'Per transaction'
                  : profile.pendingTrackingMethod === 'PERIODIC'
                    ? 'Periodic'
                    : 'Not tracked',
              ),
            },
          )}
        </p>
      ) : null}
      {inventoryApi && component.productId && profiles.isError ? (
        <p role="alert" className="mt-2 text-xs text-[var(--color-danger)]">
          {inventoryCopy('Stock settings could not be loaded.')}
        </p>
      ) : inventoryApi &&
        component.productId &&
        !profiles.isLoading &&
        !profile &&
        (requirement !== 'REQUIRED' || component.productVariantId) ? (
        <p className="mt-2 text-xs text-[var(--color-warning)]">
          {inventoryCopy('Stock settings have not been configured for this product or variant.')}
        </p>
      ) : null}

      {issue === 'DUPLICATE' && visibleIssue ? (
        <p role="alert" className="mt-2 text-xs text-[var(--color-danger)]">
          {visibleIssue}
        </p>
      ) : null}

      <div className="mt-3 border-t border-[var(--color-border)] pt-3">
        <label className="flex items-start gap-3">
          <DCheckbox
            checked={component.addsPrice}
            disabled={disabled}
            onChange={() => onChange({ addsPrice: !component.addsPrice })}
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[var(--color-text)]">
              {copy('Add the material price to the service price')}
            </span>
            {!component.addsPrice ? (
              <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
                {copy('The material is included in the service price.')}
              </span>
            ) : null}
          </span>
        </label>

        {component.addsPrice ? (
          <div className="mt-3 space-y-3 pl-7">
            <fieldset disabled={disabled} className="flex flex-wrap gap-x-5 gap-y-2">
              <legend className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">
                {copy('Price source')}
              </legend>
              <label className="flex items-center gap-2 text-sm">
                <DRadio
                  name={`price-source-${component.key}`}
                  checked={following}
                  onChange={() => onChange({ priceSource: 'FOLLOW_PRODUCT_PRICE' })}
                />
                {copy('Follow the product price')}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <DRadio
                  name={`price-source-${component.key}`}
                  checked={fixed}
                  onChange={() => onChange({ priceSource: 'FIXED_COMPONENT_PRICE' })}
                />
                {copy('Custom price')}
              </label>
            </fieldset>

            {following ? (
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">
                    {copy('Current product price')}
                  </dt>
                  <dd data-testid="component-reference-price" className="font-medium">
                    {referencePrice.data
                      ? formatMoney(referencePrice.data.amount, currency)
                      : referencePrice.isError
                        ? copy('No price yet')
                        : referenceReady
                          ? copy('Loading...')
                          : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--color-text-muted)]">{copy('Contribution')}</dt>
                  <dd data-testid="component-contribution" className="font-medium">
                    {contribution ? formatMoney(contribution, currency) : '—'}
                  </dd>
                </div>
              </dl>
            ) : null}

            {fixed ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <DCurrencyInput
                  label={copy('Custom price per unit')}
                  value={component.fixedPrice}
                  placeholder="Rp 0"
                  disabled={disabled}
                  onValueChange={(fixedPrice) => onChange({ fixedPrice })}
                  error={issue === 'FIXED_PRICE_INVALID' ? visibleIssue : undefined}
                />
                <div className="text-sm">
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {copy('Current product price')}
                  </p>
                  <p className="font-medium">
                    {referencePrice.data
                      ? formatMoney(referencePrice.data.amount, currency)
                      : referencePrice.isError
                        ? copy('No price yet')
                        : copy('Loading...')}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">{copy('Contribution')}</p>
                  <p data-testid="component-contribution" className="mt-2 font-medium">
                    {contribution ? formatMoney(contribution, currency) : '—'}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}
