import { DBadge, DButton } from '@digvation/ui';
import { Plus } from 'lucide-react';

import type { CatalogApi } from '../../api/catalog-api';
import type { InventoryApi } from '../../../inventory/api/inventory-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import type { ComponentProductInfo } from '../api/use-service-composition';
import {
  duplicateComponentKeys,
  newComponentDraft,
  setVariantCustom,
  updateDefaultComponents,
  updateVariantComponents,
  type CompositionComponentDraft,
  type ServiceCompositionDraft,
} from '../model/service-composition-draft';
import type { VariantPriceDraft } from '../model/variant-price-draft';
import { CompositionComponentRow } from './catalog-composition-component-row';

function ComponentList({
  components,
  infoByProduct,
  showIssues,
  disabled,
  api,
  inventoryApi,
  currency,
  effectiveAt,
  locationId,
  onChange,
  label,
}: {
  components: CompositionComponentDraft[];
  infoByProduct: ReadonlyMap<string, ComponentProductInfo>;
  showIssues: boolean;
  disabled: boolean;
  api: CatalogApi;
  inventoryApi?: InventoryApi | undefined;
  currency: string;
  effectiveAt: string;
  locationId: string | null;
  onChange: (components: CompositionComponentDraft[]) => void;
  label: string;
}) {
  const { copy } = useCatalogLocalization();
  const duplicateKeys = duplicateComponentKeys(components);
  return (
    <div className="space-y-3">
      {components.length ? (
        <ul aria-label={label} className="space-y-3">
          {components.map((component) => (
            <CompositionComponentRow
              key={component.key}
              component={component}
              info={component.productId ? infoByProduct.get(component.productId) : undefined}
              duplicateKeys={duplicateKeys}
              showIssues={showIssues}
              disabled={disabled}
              api={api}
              inventoryApi={inventoryApi}
              currency={currency}
              effectiveAt={effectiveAt}
              locationId={locationId}
              onChange={(change) =>
                onChange(components.map((c) => (c.key === component.key ? { ...c, ...change } : c)))
              }
              onRemove={() => onChange(components.filter((c) => c.key !== component.key))}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-[var(--color-border)] px-4 py-4 text-sm text-[var(--color-text-muted)]">
          {copy('No materials yet.')}
        </p>
      )}
      <DButton
        variant="outline"
        size="sm"
        leftIcon={<Plus className="size-4" />}
        disabled={disabled}
        onClick={() => onChange([...components, newComponentDraft()])}
      >
        {copy('Add material')}
      </DButton>
    </div>
  );
}

export function CatalogItemCompositionSection({
  composition,
  variants,
  infoByProduct,
  loading,
  showIssues,
  disabled,
  api,
  inventoryApi,
  currency,
  effectiveAt,
  locationId,
  onChange,
}: {
  composition: ServiceCompositionDraft;
  variants: VariantPriceDraft[];
  infoByProduct: ReadonlyMap<string, ComponentProductInfo>;
  loading: boolean;
  showIssues: boolean;
  disabled: boolean;
  api: CatalogApi;
  inventoryApi?: InventoryApi | undefined;
  currency: string;
  effectiveAt: string;
  locationId: string | null;
  onChange: (composition: ServiceCompositionDraft) => void;
}) {
  const { copy } = useCatalogLocalization();
  const shared = {
    infoByProduct,
    showIssues,
    disabled,
    api,
    inventoryApi,
    currency,
    effectiveAt,
    locationId,
  };

  return (
    <section aria-label={copy('Service materials')} className="space-y-5 p-5">
      <div>
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          {copy('Service materials')}
        </h3>
        <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(
            'Products used when this service is sold. Materials are not shown as separate lines at checkout.',
          )}
        </p>
      </div>

      {loading ? (
        <p className="rounded-xl border border-[var(--color-border)] px-4 py-5 text-sm text-[var(--color-text-muted)]">
          {copy('Loading materials...')}
        </p>
      ) : (
        <>
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              {copy('Primary')}
            </h4>
            <ComponentList
              {...shared}
              label={copy('Primary materials')}
              components={composition.default}
              onChange={(components) => onChange(updateDefaultComponents(composition, components))}
            />
          </div>

          {variants.length ? (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                {copy('Per variant')}
              </h4>
              <ul className="space-y-3">
                {variants.map((variant) => {
                  const state = composition.variants[variant.key];
                  const custom = state?.custom === true;
                  const name = variant.name.trim() || copy('New variant');
                  return (
                    <li
                      key={variant.key}
                      aria-label={`${copy('Variant')} ${name}`}
                      className="rounded-xl border border-[var(--color-border)] p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[var(--color-text)]">{name}</p>
                        <DBadge variant={custom ? 'info' : 'secondary'}>
                          {custom ? copy('Custom materials') : copy('Primary materials')}
                        </DBadge>
                        <DButton
                          variant="outline"
                          size="sm"
                          className="ml-auto"
                          disabled={disabled}
                          onClick={() =>
                            onChange(setVariantCustom(composition, variant.key, !custom))
                          }
                        >
                          {custom
                            ? copy('Use primary materials')
                            : copy('Customize for this variant')}
                        </DButton>
                      </div>
                      {custom ? (
                        <div className="mt-3 space-y-3">
                          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                            {copy(
                              'Custom materials replace all primary materials for this variant.',
                            )}
                          </p>
                          <ComponentList
                            {...shared}
                            label={`${copy('Materials')} ${name}`}
                            components={state?.components ?? []}
                            onChange={(components) =>
                              onChange(
                                updateVariantComponents(composition, variant.key, components),
                              )
                            }
                          />
                        </div>
                      ) : (
                        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                          {copy('This variant uses the primary materials.')}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
