import { DDataTable, type TableColumn } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';

import { inventoryKeys } from '../../inventory/api/use-item-stock-profiles';
import type { InventoryApi, StockProfile } from '../../inventory/api/inventory-api';
import { useInventoryLocalization } from '../../inventory/localization/use-inventory-localization';
import { formatQuantity } from '../../inventory/model/stock-units';
import type { Variant } from '../api/catalog-api';
import './catalog-item-stock-settings.css';

type Row = { id: string; name: string; code: string; profile: StockProfile | undefined };

/** Read-only summary of the stock settings saved for one Product. */
export function CatalogItemStockSettings({
  item,
  variants,
  api,
  locationId,
  locationName,
}: {
  item: { id: string; name: string; code: string };
  variants: readonly Variant[];
  api: InventoryApi;
  locationId: string | null;
  locationName?: string | undefined;
}) {
  const { copy, locale } = useInventoryLocalization();
  const profiles = useQuery({
    queryKey: inventoryKeys.itemProfiles(item.id),
    queryFn: () => api.listItemProfiles(item.id),
  });
  const profileOf = (variantId: string | null) =>
    profiles.data?.find((profile) => profile.catalogVariantId === variantId);
  const rows: Row[] = variants.length
    ? variants.map((variant) => ({
        id: variant.id,
        name: variant.name,
        code: variant.code,
        profile: profileOf(variant.id),
      }))
    : [{ id: item.id, name: item.name, code: item.code, profile: profileOf(null) }];

  const packaging = (profile: StockProfile) =>
    profile.units.map((unit) => {
      const of =
        unit.ofStandardUnit ??
        profile.units.find((candidate) => candidate.id === unit.ofUnitId)?.name ??
        '';
      return `1 ${unit.name} = ${formatQuantity(unit.quantity, locale)} ${of}`;
    });
  const minimum = (profile: StockProfile) => {
    const found = profile.minimumStocks.find((entry) => entry.sellingLocationId === locationId);
    return found ? `${formatQuantity(found.quantity, locale)} ${profile.baseUnit}` : '';
  };

  // Guidance is shown only when every tracked variant counts stock the same way.
  const methods = new Set(
    rows
      .map((row) => row.profile?.trackingMethod)
      .filter((method) => method && method !== 'NOT_TRACKED'),
  );
  const guidance =
    methods.size !== 1
      ? ''
      : methods.has('PERIODIC')
        ? copy('From stock count')
        : copy('Stock goes down automatically when used');
  const untracked = (row: Row) => !row.profile || row.profile.trackingMethod === 'NOT_TRACKED';

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      label: copy(variants.length ? 'Variant' : 'Item'),
      render: (row) => (
        <>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{row.code}</p>
        </>
      ),
    },
    {
      key: 'units',
      label: copy('Packaging'),
      render: (row) =>
        untracked(row) ? (
          <span className="text-[var(--color-text-muted)]">{copy('Not tracked')}</span>
        ) : (
          <>
            {packaging(row.profile!).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </>
        ),
    },
    {
      key: 'minimum',
      label: copy('Minimum stock'),
      render: (row) => (
        <strong className="font-semibold">{row.profile ? minimum(row.profile) : ''}</strong>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            {copy(variants.length ? 'Minimum stock per variant' : 'Minimum stock')}
          </h3>
          {locationName ? (
            <p className="text-xs text-[var(--color-text-muted)]">{locationName}</p>
          ) : null}
        </div>
        {guidance ? <p className="text-xs text-[var(--color-text-muted)]">{guidance}</p> : null}
      </div>
      <div className="stock-summary-table">
        <DDataTable
          columns={columns}
          data={rows}
          rowKey="id"
          loading={profiles.isLoading}
          emptyMessage={copy('This item has no variants.')}
        />
      </div>
      {profiles.isLoading ? null : (
        <ul className="stock-summary-cards divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)]">
          {rows.map((row) => (
            <li key={row.id} className="space-y-2 p-3 text-sm [overflow-wrap:anywhere]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--color-text)]">{row.name}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">{row.code}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[var(--color-text-muted)]">{copy('Minimum stock')}</p>
                  <p className="text-base font-semibold whitespace-nowrap text-[var(--color-text)]">
                    {row.profile ? minimum(row.profile) : ''}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[var(--color-text)]">
                {untracked(row) ? copy('Not tracked') : packaging(row.profile!).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
      {profiles.isError ? (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {copy('Stock settings could not be loaded.')}
        </p>
      ) : null}
      <p className="text-xs text-[var(--color-text-muted)]">
        {copy('Opening stock is filled in separately in Inventory.')}
      </p>
    </div>
  );
}
