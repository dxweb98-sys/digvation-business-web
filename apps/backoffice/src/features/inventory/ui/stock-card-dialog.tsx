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
import { RecordDialogTitle, RecordInfoTile } from '../../../shared/ui/record-dialog';
import type { StockMovement } from '../api/stock-ledger-api';
import { formatQuantity } from '../model/stock-units';
import { quantityText } from '../model/stock-quantity';
import { stockKeys } from './stock-page';
import { itemLabel, MOVEMENT_LABEL, REASON_LABEL, Stacked, useStockScreen } from './stock-ui';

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
  const { copy, locale, ledger, canReadCost, money, locationId, locationName, formatDateTime } =
    useStockScreen();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [movementType, setMovementType] = useState<string | null>(null);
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
  const movements = (card.data?.items ?? []).filter(
    (movement) => !movementType || movement.type === movementType,
  );
  const signed = (value: string) =>
    `${value.startsWith('-') ? '−' : '+'}${formatQuantity(value.replace(/^-/, ''), locale)} ${base}`;

  const columns: TableColumn<StockMovement>[] = [
    {
      key: 'time',
      label: copy('Time'),
      render: (m) => <span className="whitespace-nowrap">{formatDateTime(m.occurredAt)}</span>,
    },
    {
      key: 'type',
      label: copy('Movement'),
      render: (m) => (
        <span className="whitespace-nowrap">{copy(MOVEMENT_LABEL[m.type] ?? m.type)}</span>
      ),
    },
    {
      key: 'source',
      label: copy('Source'),
      render: (m) => (
        <Stacked
          main={<span className="font-mono text-xs">{m.sourceNumber}</span>}
          sub={
            [m.reason ? copy(REASON_LABEL[m.reason] ?? m.reason) : null, m.note]
              .filter(Boolean)
              .join(' · ') || undefined
          }
        />
      ),
    },
    {
      key: 'actor',
      label: copy('Recorded by'),
      render: (m) => <span className="whitespace-nowrap">{m.actor.display ?? '—'}</span>,
    },
    {
      key: 'change',
      label: copy('In / out'),
      align: 'right',
      render: (m) => (
        <span
          className={`font-semibold tabular-nums whitespace-nowrap ${m.quantity.startsWith('-') ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}
        >
          {signed(m.quantity)}
        </span>
      ),
    },
    {
      key: 'balance',
      label: copy('Balance'),
      align: 'right',
      render: (m) => (
        <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
          {m.id === firstBelowZero?.id ? (
            <DBadge variant="danger" className="whitespace-nowrap">
              {copy('Went below zero')}
            </DBadge>
          ) : null}
          <span
            className={`font-semibold tabular-nums ${m.quantityAfter.startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
          >
            {quantityText(m.quantityAfter, base, locale)}
          </span>
        </span>
      ),
    },
    ...(canReadCost
      ? [
          {
            key: 'cost',
            label: copy('Cost per unit'),
            align: 'right' as const,
            render: (m: StockMovement) =>
              m.unitCost === undefined ? (
                '—'
              ) : (
                <span className="whitespace-nowrap tabular-nums">{`${money(m.unitCost)}/${base}`}</span>
              ),
          },
        ]
      : []),
  ];

  const title = row ? itemLabel(row) : '';
  return (
    <DDialog
      open
      onClose={onClose}
      size="full"
      title={<RecordDialogTitle title={`${copy('Stock card')}: ${title}`} />}
      description={copy(
        'Every movement of this item at {location}, oldest first, with the running balance.',
        { location: locationName(locationId) },
      )}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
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
              <div className={`grid gap-3 ${canReadCost ? 'grid-cols-4' : 'grid-cols-2'}`}>
                <RecordInfoTile
                  label={copy('Current stock')}
                  value={quantityText(row.quantity, row.baseUnit, locale)}
                  tone={below ? 'danger' : undefined}
                  hint={
                    below && firstBelowZero
                      ? copy('Below zero since {time}', {
                          time: formatDateTime(firstBelowZero.occurredAt),
                        })
                      : undefined
                  }
                />
                <RecordInfoTile
                  label={copy('Minimum stock')}
                  value={
                    row.minimumStock === null
                      ? null
                      : quantityText(row.minimumStock, row.baseUnit, locale)
                  }
                />
                {canReadCost && row.averageCost !== undefined ? (
                  <RecordInfoTile
                    label={copy('Average cost')}
                    value={`${money(row.averageCost)} / ${row.baseUnit}`}
                  />
                ) : null}
                {canReadCost && row.value !== undefined ? (
                  <RecordInfoTile
                    label={copy('Stock value')}
                    value={money(row.value)}
                    tone={below ? 'danger' : undefined}
                  />
                ) : null}
              </div>
            ) : null}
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
