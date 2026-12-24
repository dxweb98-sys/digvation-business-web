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
import { useState } from 'react';

import { usePaginationState } from '../../../shared/query/use-pagination-state';
import { RecordDialogTitle } from '../../../shared/ui/record-dialog';
import type { StockMovement } from '../api/stock-ledger-api';
import { quantityText } from '../model/stock-quantity';
import { stockKeys } from './stock-page';
import { PrintListButton } from './print-list-button';
import { printList } from './print-page';
import { DocStatus, itemLabel, MOVEMENT_LABEL, Stacked, useStockScreen } from './stock-ui';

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
  const { copy, locale, ledger, canReadCost, locationId, formatDate } = useStockScreen();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [movementType, setMovementType] = useState<string | null>(null);
  const [search, setSearch] = useState('');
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
      pagination.request.limit,
      pagination.request.offset,
    ],
    queryFn: () =>
      ledger.stockCard(profileId, locationId, pagination.request.limit, pagination.request.offset),
    enabled: Boolean(locationId && profileId),
  });
  const row = stock.data?.items.find((item) => item.stockProfileId === profileId);
  const base = card.data?.baseUnit ?? row?.baseUnit ?? '';
  const firstBelowZero = card.data?.firstBelowZero ?? null;
  const below = Boolean(row?.quantity.startsWith('-'));
  const query = search.trim().toLowerCase();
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
      '—'
    ) : (
      <span className="whitespace-nowrap tabular-nums">{quantityText(value, base, locale)}</span>
    );
  const columns: TableColumn<StockMovement>[] = [
    {
      key: 'document',
      label: copy('Document'),
      render: (m) => <Stacked main={m.sourceNumber} sub={formatDate(m.occurredAt)} />,
    },
    {
      key: 'type',
      label: copy('Type'),
      render: (m) => (
        <span className="whitespace-nowrap">{copy(MOVEMENT_LABEL[m.type] ?? m.type)}</span>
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

  const title = row ? itemLabel(row) : '';
  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      title={<RecordDialogTitle title={copy('Stock card')} />}
      description={copy('{item}. Oldest first, in {unit}.', { item: title, unit: base })}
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
            {below ? (
              <DInfoNote variant="danger" title={copy('Stock is below zero')}>
                {copy(
                  'Sales were still recorded. Record a receipt or post a stock count to correct the balance.',
                )}
              </DInfoNote>
            ) : null}
            <DDataTable
              columns={columns}
              data={movements}
              loading={card.isLoading}
              rowKey="id"
              searchable
              searchPlaceholder={copy('Search document number...')}
              searchValue={search}
              onSearchChange={setSearch}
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
                        copy(MOVEMENT_LABEL[m.type] ?? m.type),
                        m.quantity.startsWith('-') ? '—' : quantityText(m.quantity, base, locale),
                        m.quantity.startsWith('-')
                          ? quantityText(m.quantity.slice(1), base, locale)
                          : '—',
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
                  onChange={(value) => setMovementType(value === null ? null : String(value))}
                  options={Object.entries(MOVEMENT_LABEL).map(([value, label]) => ({
                    value,
                    label: copy(label),
                  }))}
                />
              }
              pagination={{
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: card.data?.total ?? 0,
              }}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              emptyMessage={copy('No movement yet.')}
            />
          </>
        )}
      </div>
    </DDialog>
  );
}
