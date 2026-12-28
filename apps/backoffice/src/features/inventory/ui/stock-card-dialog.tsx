import {
  DBadge,
  DButton,
  DConnectionError,
  DDataTable,
  DDialog,
  DInfoNote,
  DSelectFilter,
  type TableColumn,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { CatalogApi } from '../../catalog/api/catalog-api';
import { CatalogItemThumbnail } from '../../catalog/ui/catalog-item-thumbnail';
import { useMemo, useState } from 'react';

import { usePaginationState } from '../../../shared/query/use-pagination-state';
import { RecordDialogTitle } from '../../../shared/ui/record-dialog';
import type { StockMovement } from '../api/stock-ledger-api';
import { packagingText, quantityText } from '../model/stock-quantity';
import { stockKeys } from './stock-page';
import { PrintListButton } from './print-list-button';
import { printList } from './print-page';
import { DocStatus, StockStateBadge, MOVEMENT_LABEL, useStockScreen } from './stock-ui';

/**
 * Riwayat barang (board L2, Draft 9.2): a full-size dialog over the page that opened it, with
 * every movement of one item or variant at the active location, oldest first.
 */
export function StockCardDialog({
  profileId,
  onClose,
}: {
  profileId: string | null;
  onClose: () => void;
}) {
  return profileId ? <StockCard profileId={profileId} onClose={onClose} /> : null;
}

function StockCard({ profileId, onClose }: { profileId: string; onClose: () => void }) {
  const cardLabels: typeof MOVEMENT_LABEL = {
    ...MOVEMENT_LABEL,
    SERVICE_CONSUMPTION: 'Stock usage',
    COUNT_VARIANCE: 'Stock count',
  };
  const { client, can, copy, locale, ledger, canReadCost, locationId, locationName, formatDate } =
    useStockScreen();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [movementType, setMovementType] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const catalog = useMemo(() => new CatalogApi(client), [client]);
  const query = search.trim().toLowerCase();
  const filtering = Boolean(query || movementType);
  const stock = useQuery({
    queryKey: stockKeys.list(locationId),
    queryFn: () => ledger.listStock(locationId),
    enabled: Boolean(locationId),
  });
  const card = useQuery({
    queryKey: [
      ...stockKeys.all,
      'card',
      profileId,
      locationId,
      ...(filtering ? ['filtered-source'] : [pagination.request.limit, pagination.request.offset]),
    ],
    queryFn: async ({ signal }) => {
      if (!filtering)
        return ledger.stockCard(
          profileId,
          locationId,
          pagination.request.limit,
          pagination.request.offset,
        );
      // Runtime paginates before filtering. Reuse one history snapshot across filter changes.
      const first = await ledger.stockCard(profileId, locationId, 100, 0);
      const items = [...first.items];
      while (items.length < first.total) {
        signal.throwIfAborted();
        const page = await ledger.stockCard(profileId, locationId, 100, items.length);
        if (!page.items.length) break;
        items.push(...page.items);
      }
      return { ...first, items };
    },
    enabled: Boolean(locationId && profileId),
  });
  const row = stock.data?.items.find((item) => item.stockProfileId === profileId);
  const base = card.data?.baseUnit ?? row?.baseUnit ?? '';
  const firstBelowZero = card.data?.firstBelowZero ?? null;
  const below = Boolean(row?.quantity.startsWith('-'));

  const movements = (card.data?.items ?? []).filter(
    (movement) =>
      (!movementType || movement.type === movementType) &&
      (!query || movement.sourceNumber.toLowerCase().includes(query)),
  );
  /** A receipt whose price is still empty has moved stock but is not valued yet. */
  const statusOf = (movement: StockMovement) =>
    canReadCost && movement.type === 'RECEIPT' && !movement.unitCost
      ? 'WAITING_FOR_PRICE'
      : 'SAVED';

  const quantityCell = (value: string | null) =>
    value === null ? (
      '-'
    ) : (
      <span className="whitespace-nowrap tabular-nums">{quantityText(value, base, locale)}</span>
    );
  const columns: TableColumn<StockMovement>[] = [
    {
      key: 'document',
      label: copy('Document'),
      render: (m) => (
        <span className="block text-sm">
          {m.sourceNumber}
          <span className="block">{formatDate(m.occurredAt)}</span>
        </span>
      ),
    },
    {
      key: 'type',
      label: copy('Type'),
      render: (m) => (
        <span className="whitespace-nowrap">{copy(cardLabels[m.type] ?? m.type)}</span>
      ),
    },
    {
      key: 'in',

      label: copy('In'),
      render: (m) => quantityCell(m.quantity.startsWith('-') ? null : m.quantity),
    },
    {
      key: 'out',

      label: copy('Out'),
      render: (m) => quantityCell(m.quantity.startsWith('-') ? m.quantity.slice(1) : null),
    },
    {
      key: 'balance',

      label: copy('Balance'),
      render: (m) => (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span
            className={`tabular-nums ${m.quantityAfter.startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
          >
            {quantityText(m.quantityAfter, base, locale)}
          </span>
          {m.id === firstBelowZero?.id ? (
            <DBadge variant="danger" className="whitespace-nowrap">
              {copy('Went below zero')}
            </DBadge>
          ) : null}
        </span>
      ),
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (m) => (
        <span className="whitespace-nowrap">
          <DocStatus value={statusOf(m)} />
        </span>
      ),
    },
  ];

  const packaging = row && packagingText(row, locale);
  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      className="stock-card-dialog sm:max-w-[55rem]"
      title={<RecordDialogTitle title={copy('Stock card')} />}

      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        {card.isError || stock.isError ? (
          <DConnectionError
            title={copy('Could not load stock.')}
            message={copy('Try loading the stock list again.')}
            onRetry={() => void Promise.all([card.refetch(), stock.refetch()])}
            isRetrying={card.isFetching || stock.isFetching}
          />
        ) : (
          <>
            {row ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] p-5">
                {can('viewCatalog') && row.catalogItemId ? (
                  <CatalogItemThumbnail
                    api={catalog}
                    itemId={row.catalogItemId}
                    itemName={row.itemName}
                    size="detail"
                  />
                ) : (
                  <div className="grid size-20 place-items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                    <Package aria-hidden="true" className="size-8 text-[var(--color-text-muted)]" />
                  </div>
                )}
                <div className="min-w-0 flex-1 basis-44">
                  <p className="inline-flex rounded-md bg-[var(--color-surface-muted)] px-2 py-1 text-xs text-[var(--color-text-muted)]">
                    {[row.itemCode, row.variantName].filter(Boolean).join(' · ')}
                  </p>
                  <div className="my-1.5 flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-xl font-semibold">{row.itemName}</h3>
                    <StockStateBadge row={row} />
                  </div>
                  <p className="text-sm text-[var(--color-text-muted)]">
                    {locationName(locationId)}
                  </p>
                </div>
                <div className="sm:ml-auto sm:text-right">
                  <p className="text-xs text-[var(--color-text-muted)]">{copy('Current stock')}</p>
                  <p className="text-xl font-semibold tabular-nums">
                    {quantityText(row.quantity, base, locale)}
                    {packaging ? ' (' + packaging + ')' : null}
                  </p>
                </div>
              </div>
            ) : null}
            {below ? (
              <DInfoNote variant="danger" title={copy('Stock is below zero')}>
                {copy(
                  'Sales were still recorded. Record a receipt or post a stock count to correct the balance.',
                )}
              </DInfoNote>
            ) : null}
            <h3 className="text-sm font-semibold">{copy('Stock movements · Oldest first')}</h3>
            <DDataTable
              columns={columns}
              data={
                filtering
                  ? movements.slice(
                      pagination.request.offset,
                      pagination.request.offset + pagination.request.limit,
                    )
                  : movements
              }
              loading={card.isLoading}
              rowKey="id"
              searchable
              searchPlaceholder={copy('Search document number...')}
              searchValue={search}
              onSearchChange={(value) => {
                pagination.resetPage();
                setSearch(value);
              }}
              headerActions={
                <PrintListButton
                  disabled={!movements.length}
                  onPrint={() =>
                    printList(
                      copy('Stock card'),
                      [
                        { label: copy('Document') },
                        { label: copy('Type') },
                        { label: copy('In'), numeric: true },
                        { label: copy('Out'), numeric: true },
                        { label: copy('Balance'), numeric: true },
                        { label: copy('Status') },
                      ],
                      movements.map((m) => [
                        `${m.sourceNumber} · ${formatDate(m.occurredAt)}`,
                        copy(cardLabels[m.type] ?? m.type),
                        m.quantity.startsWith('-') ? '' : quantityText(m.quantity, base, locale),
                        m.quantity.startsWith('-')
                          ? quantityText(m.quantity.slice(1), base, locale)
                          : '',
                        quantityText(m.quantityAfter, base, locale),
                        copy(statusOf(m) === 'SAVED' ? 'Saved' : 'Waiting for price'),
                      ]),
                    )
                  }
                />
              }
              filters={
                <DSelectFilter
                  label={copy('Movement')}
                  placeholder={copy('All movements')}
                  value={movementType}
                  clearable
                  onChange={(value) => {
                    pagination.resetPage();
                    setMovementType(value === null ? null : String(value));
                  }}
                  options={Object.entries(cardLabels).map(([value, label]) => ({
                    value,
                    label: copy(label),
                  }))}
                />
              }
              pagination={{
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: filtering ? movements.length : (card.data?.total ?? 0),
              }}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              emptyMessage={copy(
                query || movementType ? 'No matching movements.' : 'No movement yet.',
              )}
            />
          </>
        )}
      </div>
    </DDialog>
  );
}
