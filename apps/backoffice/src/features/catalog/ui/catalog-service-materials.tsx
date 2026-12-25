import { DDataTable, type TableColumn } from '@digvation/ui';
import { useQueries } from '@tanstack/react-query';

import type { InventoryApi } from '../../inventory/api/inventory-api';
import type { ServiceCompositionComponent, Variant } from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';

export interface MaterialRow {
  key: string;
  component: ServiceCompositionComponent;
  /** null: every variant without its own recipe. */
  variant: Variant | null;
}

const plainQuantity = (value: string) =>
  value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;

/** Read-only list of the CURRENT fixed materials of a Service; editing stays in Edit item. */
export function CatalogServiceMaterials({
  rows,
  loading,
  error,
  inventoryApi,
}: {
  rows: MaterialRow[];
  loading: boolean;
  error: boolean;
  inventoryApi?: InventoryApi | undefined;
}) {
  const { copy } = useCatalogLocalization();
  const profiles = useQueries({
    queries: rows.map(({ component }) => ({
      queryKey: ['inventory', 'item-profiles', component.componentItemId],
      queryFn: () => inventoryApi!.listItemProfiles(component.componentItemId),
      enabled: Boolean(inventoryApi),
    })),
  });

  if (error)
    return (
      <p role="alert" className="p-4 text-sm text-[var(--color-danger)]">
        {copy('Service materials could not be loaded.')}
      </p>
    );

  const columns: TableColumn<MaterialRow>[] = [
    {
      key: 'material',
      label: copy('Material'),
      render: ({ component }) => (
        <span className="font-medium text-[var(--color-text)]">
          {component.componentName}
          {component.componentVariantName ? (
            <span className="font-normal text-[var(--color-text-muted)]">
              {' '}
              / {component.componentVariantName}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'used',
      label: copy('Used'),
      render: ({ component }) => {
        const index = rows.findIndex((row) => row.component.id === component.id);
        const profile = profiles[index]?.data?.find(
          (entry) => entry.catalogVariantId === component.componentVariantId,
        );
        const unit =
          component.standardUnit ??
          profile?.units.find((entry) => entry.id === component.stockUnitId)?.name ??
          (component.stockUnitId ? null : (profile?.baseUnit ?? copy('Base unit')));
        return (
          <span className="whitespace-nowrap tabular-nums">
            {plainQuantity(component.quantity)} {unit ?? copy('Unit unavailable')}
          </span>
        );
      },
    },
    {
      key: 'scope',
      label: copy('Applies to'),
      render: ({ variant }) =>
        variant ? (
          <span className="rounded-full bg-[var(--color-brand)]/10 px-2 py-0.5 text-xs font-medium text-[var(--color-brand)]">
            {variant.name}
          </span>
        ) : (
          <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-xs text-[var(--color-text-muted)]">
            {copy('All variants')}
          </span>
        ),
    },
  ];

  return (
    <DDataTable
      columns={columns}
      data={rows}
      loading={loading}
      rowKey="key"
      emptyMessage={copy(
        'No service materials yet. Add them in Edit item when this service uses specific products every time.',
      )}
    />
  );
}
