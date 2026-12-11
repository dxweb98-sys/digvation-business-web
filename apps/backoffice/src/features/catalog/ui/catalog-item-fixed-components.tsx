import { useQueries, useQuery } from '@tanstack/react-query';
import { addDecimalStrings } from '@digvation/business-money';
import { Boxes } from 'lucide-react';

import type { CatalogApi, Item, ServiceCompositionComponent, Variant } from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';
import { CatalogPanel, CatalogPanelHeader } from './catalog-shared';
import { componentContribution } from '../item-editor/model/service-composition-draft';
import type { InventoryApi } from '../../inventory/api/inventory-api';

const plainQuantity = (value: string) =>
  value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;

function ComponentList({
  components,
  api,
  inventoryApi,
  currency,
  effectiveAt,
  locationId,
  serviceId,
  variantId,
  canViewPricing,
}: {
  components: readonly ServiceCompositionComponent[];
  api: CatalogApi;
  inventoryApi?: InventoryApi | undefined;
  currency: string;
  effectiveAt: string;
  locationId: string | null;
  serviceId: string;
  variantId: string | null;
  canViewPricing: boolean;
}) {
  const { copy, formatMoney } = useCatalogLocalization();
  const prices = useQueries({
    queries: components.map((component) => ({
      queryKey: [
        'catalog',
        'bom-detail-price',
        component.componentItemId,
        component.componentVariantId,
        locationId,
        currency,
        effectiveAt,
      ],
      queryFn: () =>
        api.resolvePrice({
          catalogItemId: component.componentItemId,
          catalogVariantId: component.componentVariantId,
          locationId,
          currency,
          effectiveAt,
        }),
      enabled: canViewPricing && component.pricingMode === 'FOLLOW_PRODUCT_PRICE',
      retry: false,
    })),
  });
  const profiles = useQueries({
    queries: components.map((component) => ({
      queryKey: ['inventory', 'item-profiles', component.componentItemId],
      queryFn: () => inventoryApi!.listItemProfiles(component.componentItemId),
      enabled: Boolean(inventoryApi),
    })),
  });
  const base = useQuery({
    queryKey: [
      'catalog',
      'bom-service-price',
      serviceId,
      variantId,
      locationId,
      currency,
      effectiveAt,
    ],
    queryFn: () =>
      api.resolvePrice({
        catalogItemId: serviceId,
        catalogVariantId: variantId,
        locationId,
        currency,
        effectiveAt,
      }),
    enabled: canViewPricing,
    retry: false,
  });
  const amounts = components.map((component, index) => {
    if (component.pricingMode === 'INCLUDED_IN_SERVICE_PRICE') return '0';
    const unit =
      component.pricingMode === 'FIXED_COMPONENT_PRICE'
        ? component.fixedUnitPrice
        : prices[index]?.data?.amount;
    return unit == null ? null : componentContribution(component.quantity, unit);
  });
  const total = amounts.every((amount) => amount !== null)
    ? amounts.reduce<string>((sum, amount) => addDecimalStrings(sum, amount!), '0')
    : null;
  return (
    <>
      <ul className="divide-y divide-[var(--color-border)]/70">
        {components.map((component, index) => {
          const profile = profiles[index]?.data?.find(
            (entry) => entry.catalogVariantId === component.componentVariantId,
          );
          const unit =
            component.standardUnit ??
            profile?.units.find((entry) => entry.id === component.stockUnitId)?.name ??
            (component.stockUnitId ? null : (profile?.baseUnit ?? copy('Base unit')));
          const mode =
            component.pricingMode === 'INCLUDED_IN_SERVICE_PRICE'
              ? copy('Included in service price')
              : component.pricingMode === 'FOLLOW_PRODUCT_PRICE'
                ? copy('Follow the product price')
                : copy('Custom price');
          return (
            <li
              key={component.id}
              className="flex items-start justify-between gap-4 py-2 text-sm first:pt-0 last:pb-0"
            >
              <span className="min-w-0 break-words text-[var(--color-text)]">
                {component.componentName}
                {component.componentVariantName ? (
                  <span className="text-[var(--color-text-muted)]">
                    {' '}
                    / {component.componentVariantName}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 tabular-nums text-[var(--color-text-muted)]">
                <span>× {plainQuantity(component.quantity)}</span>{' '}
                {unit ?? copy('Unit unavailable')} · {mode}
                {canViewPricing
                  ? ` · ${amounts[index] === null ? copy('Price unavailable') : formatMoney(amounts[index]!, currency)}`
                  : ''}
              </span>
            </li>
          );
        })}
      </ul>
      {canViewPricing ? (
        <dl className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt>{copy('Base price')}</dt>
            <dd>
              {base.data ? formatMoney(base.data.amount, currency) : copy('Price unavailable')}
              {base.data
                ? ` · ${base.data.sourceScope.locationId ? copy('Location price') : copy('General price')}${variantId ? ` · ${base.data.sourceScope.catalogVariantId ? copy('Variant price') : copy('Item price')}` : ''}`
                : ''}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>{copy('Material contribution')}</dt>
            <dd>{total === null ? copy('Price unavailable') : formatMoney(total, currency)}</dd>
          </div>
          <div className="flex justify-between gap-3 font-semibold">
            <dt>{copy('Configured selling price')}</dt>
            <dd>
              {base.data && total !== null
                ? formatMoney(addDecimalStrings(base.data.amount, total), currency)
                : copy('Price unavailable')}
            </dd>
          </div>
        </dl>
      ) : null}
    </>
  );
}

/**
 * Read-only view of the CURRENT fixed composition (BOM) of a Service: what it normally uses, and
 * which variants use a different recipe. This is configuration, not what past Sales consumed; the
 * Component Usage report holds that history. Editing stays in Edit Item.
 */
export function CatalogItemFixedComponents({
  item,
  api,
  variants,
  inventoryApi,
  currency = 'IDR',
  effectiveAt = '',
  locationId = null,
  locationName,
  canViewPricing = false,
}: {
  item: Pick<Item, 'id' | 'type'>;
  api: CatalogApi;
  variants: readonly Variant[];
  inventoryApi?: InventoryApi | undefined;
  currency?: string;
  effectiveAt?: string;
  locationId?: string | null;
  locationName?: string | undefined;
  canViewPricing?: boolean;
}) {
  const { copy } = useCatalogLocalization();
  const composition = useQuery({
    queryKey: ['catalog', 'service-composition', item.id],
    queryFn: () => api.getServiceComposition(item.id),
    enabled: item.type === 'SERVICE',
  });
  if (item.type !== 'SERVICE') return null;

  const data = composition.data;
  const overrides = new Map(
    (data?.variantOverrides ?? [])
      .filter((entry) => entry.components.length > 0)
      .map((entry) => [entry.catalogVariantId, entry.components]),
  );
  const activeVariants = variants.filter((variant) => variant.status === 'ACTIVE');
  const overridden = activeVariants.filter((variant) => overrides.has(variant.id));
  const usingDefault = activeVariants.filter((variant) => !overrides.has(variant.id));
  const empty = data && data.default.length === 0 && overridden.length === 0;

  return (
    <CatalogPanel ariaLabel={copy('Service materials')}>
      <CatalogPanelHeader
        icon={<Boxes className="size-4" aria-hidden="true" />}
        title={copy('Service materials')}
        description={copy('Current configured materials and their pricing.')}
        compact
      />
      <div className="space-y-4 p-4">
        {canViewPricing ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            {locationName ? `${copy('Location')}: ${locationName}` : copy('General prices')}
          </p>
        ) : null}
        {composition.isLoading ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            {copy('Loading service materials…')}
          </p>
        ) : composition.isError ? (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {copy('Service materials could not be loaded.')}
          </p>
        ) : empty ? (
          <>
            <p className="text-sm text-[var(--color-text-muted)]">
              {copy(
                'No service materials yet. Add them in Edit item when this service uses specific products every time.',
              )}
            </p>
            <ComponentList
              components={[]}
              api={api}
              inventoryApi={inventoryApi}
              currency={currency}
              effectiveAt={effectiveAt}
              locationId={locationId}
              serviceId={item.id}
              variantId={null}
              canViewPricing={canViewPricing}
            />
          </>
        ) : data ? (
          <>
            <section aria-label={copy('Primary materials')}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
                {copy('Primary materials')}
              </p>
              {data.default.length ? (
                <ComponentList
                  components={data.default}
                  api={api}
                  inventoryApi={inventoryApi}
                  currency={currency}
                  effectiveAt={effectiveAt}
                  locationId={locationId}
                  serviceId={item.id}
                  variantId={null}
                  canViewPricing={canViewPricing}
                />
              ) : (
                <p className="text-sm text-[var(--color-text-muted)]">
                  {overridden.length
                    ? copy('No primary materials; only some variants use materials.')
                    : copy('No primary materials.')}
                </p>
              )}
            </section>

            {overridden.map((variant) => (
              <section
                key={variant.id}
                aria-label={`${copy('Custom materials')} ${variant.name}`}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 p-3"
              >
                <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">
                  {copy('Variant')} {variant.name}
                  <span className="ml-2 rounded-full border border-[var(--color-brand)]/40 bg-[var(--color-brand)]/[.08] px-1.5 py-px align-middle text-[10px] font-semibold text-[var(--color-brand)]">
                    {copy('Custom materials')}
                  </span>
                </p>
                <ComponentList
                  components={overrides.get(variant.id) ?? []}
                  api={api}
                  inventoryApi={inventoryApi}
                  currency={currency}
                  effectiveAt={effectiveAt}
                  locationId={locationId}
                  serviceId={item.id}
                  variantId={variant.id}
                  canViewPricing={canViewPricing}
                />
              </section>
            ))}

            {canViewPricing
              ? usingDefault.map((variant) => (
                  <section
                    key={variant.id}
                    className="rounded-xl border border-[var(--color-border)] p-3"
                  >
                    <p className="mb-2 text-sm font-semibold">
                      {copy('Variant')} {variant.name} · {copy('Primary materials')}
                    </p>
                    <ComponentList
                      components={data.default}
                      api={api}
                      inventoryApi={inventoryApi}
                      currency={currency}
                      effectiveAt={effectiveAt}
                      locationId={locationId}
                      serviceId={item.id}
                      variantId={variant.id}
                      canViewPricing={canViewPricing}
                    />
                  </section>
                ))
              : null}

            {overridden.length && usingDefault.length ? (
              <p className="text-xs text-[var(--color-text-muted)]">
                {copy('Other variants use the primary materials')}:{' '}
                {usingDefault.map((variant) => variant.name).join(', ')}.
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </CatalogPanel>
  );
}
