import { DConnectionError, DDataTable, DSelectFilter, type TableColumn } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Eye, Pencil } from 'lucide-react';
import { useState } from 'react';

import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type {
  StockDocumentStatus,
  StockHistoryEntry,
  StockHistoryType,
} from '../api/stock-ledger-api';
import { AdjustmentDocumentDialog } from './adjustment-document-dialog';
import { PrintListButton } from './print-list-button';
import { printList } from './print-page';
import { documentKeys, StockDocumentDialog } from './stock-document-dialogs';
import { StockCountDialog } from './stock-count-dialog';
import { HistorySummaryCards } from './inventory-summaries';
import { StockShell } from './stock-shell';
import { DOCUMENT_LABEL, DocStatus, docStatusLabel, Stacked, useStockScreen } from './stock-ui';

/** Riwayat status: a posted document and a finished stock count both read Selesai. */
export function historyStatus(
  entry: Pick<StockHistoryEntry, 'kind' | 'status' | 'confirmationState'>,
) {
  if (entry.kind === 'COUNT') return 'SAVED';
  if (entry.status === 'POSTED') return 'SAVED';
  return entry.confirmationState === 'READY' ? 'READY' : entry.status;
}

function historyStatusLabel(
  entry: Pick<StockHistoryEntry, 'kind' | 'status' | 'confirmationState'>,
) {
  return docStatusLabel(historyStatus(entry));
}

/** Stok › Riwayat (board D1): stok awal, barang masuk, barang keluar, finished stock counts. */
export function StockDocumentsPage() {
  return (
    <StockShell tab="history">
      <StockHistory />
    </StockShell>
  );
}

function StockHistory() {
  const { copy, ledger, can, canReadCost, money, locationId, formatDateOnly, formatDateWithTime } =
    useStockScreen();
  const [countId, setCountId] = useState<string | null>(null);
  const [adjustmentId, setAdjustmentId] = useState<string | null>(null);
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [type, setType] = useState<StockHistoryType | null>(null);
  const [status, setStatus] = useState<StockDocumentStatus | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<{ id: string; mode: 'complete' | 'view' } | null>(null);
  const { limit, offset } = pagination.request;
  const q = search.trim();
  const history = useQuery({
    queryKey: [...documentKeys.all, 'history', locationId, type, status, q, limit, offset],
    queryFn: () =>
      ledger.listHistory({
        sellingLocationId: locationId,
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
        ...(q ? { q } : {}),
        limit,
        offset,
      }),
    enabled: Boolean(locationId),
  });
  const summary = useQuery({
    queryKey: [...documentKeys.all, 'summary', locationId],
    queryFn: () => ledger.historySummary(locationId),
    enabled: Boolean(locationId),
  });
  const canComplete = can('receiveStock') && canReadCost;
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      pagination.resetPage();
      set(value);
    };
  /** An adjustment value is a change, so a gain carries its sign. */
  const gain = (entry: StockHistoryEntry) => entry.type === 'ADJUSTMENT' && Number(entry.value) > 0;
  const valueText = (entry: StockHistoryEntry) => `${gain(entry) ? '+' : ''}${money(entry.value!)}`;
  const valueTone = (entry: StockHistoryEntry) =>
    String(entry.value).startsWith('-')
      ? 'text-[var(--color-danger)]'
      : gain(entry)
        ? 'text-[var(--color-success)]'
        : '';
  /** The document date, with the time it was recorded when Runtime sends it. */
  const documentStamp = (entry: StockHistoryEntry) =>
    entry.recordedAt
      ? formatDateWithTime(entry.date, entry.recordedAt)
      : formatDateOnly(entry.date);
  const typeLabel = (entry: StockHistoryEntry) =>
    entry.type === 'STOCK_COUNT' ? copy('Stock count') : copy(DOCUMENT_LABEL[entry.type]);

  const columns: TableColumn<StockHistoryEntry>[] = [
    {
      key: 'document',
      label: copy('Document'),
      render: (entry) => <Stacked main={entry.number} sub={documentStamp(entry)} />,
    },
    {
      key: 'type',
      label: copy('Type'),
      render: (entry) => typeLabel(entry),
    },
    {
      key: 'lines',
      label: copy('Contents'),
      render: (entry) =>
        entry.firstItemName
          ? entry.lineCount > 1
            ? copy('{name} +{count} items', {
                name: entry.firstItemName,
                count: String(entry.lineCount - 1),
              })
            : entry.firstItemName
          : copy('{count} items', { count: String(entry.lineCount) }),
    },
    {
      key: 'by',
      label: copy('Recorded by'),
      render: (entry) => <span className="whitespace-nowrap">{entry.recordedBy.display}</span>,
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Value'),
            align: 'right' as const,
            render: (entry: StockHistoryEntry) =>
              entry.value ? (
                <span className={`whitespace-nowrap ${valueTone(entry)}`}>{valueText(entry)}</span>
              ) : (
                <span className="whitespace-nowrap">{money('0')}</span>
              ),
          },
        ]
      : []),
    {
      key: 'status',
      label: copy('Status'),
      render: (entry) => (
        <span className="whitespace-nowrap">
          <DocStatus value={historyStatus(entry)} />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <HistorySummaryCards summary={summary.data} loading={summary.isLoading} />
      {history.isError ? (
        <DConnectionError
          title={copy('Could not load stock documents.')}
          message={copy('Try loading the document list again.')}
          onRetry={() => void history.refetch()}
          isRetrying={history.isFetching}
        />
      ) : (
        <DDataTable
          columns={columns}
          data={history.data?.items ?? []}
          loading={history.isLoading}
          rowKey="id"
          searchable
          searchPlaceholder={copy('Search number or reference...')}
          searchValue={search}
          onSearchChange={filter(setSearch)}
          headerActions={
            <PrintListButton
              disabled={!history.data?.items.length}
              onPrint={() =>
                printList(
                  copy('Stock documents'),
                  [
                    { label: copy('Document') },
                    { label: copy('Type') },
                    { label: copy('Contents') },
                    { label: copy('Recorded by') },
                    ...(canReadCost ? [{ label: copy('Value'), numeric: true }] : []),
                    { label: copy('Status') },
                  ],
                  (history.data?.items ?? []).map((entry) => [
                    `${entry.number} · ${documentStamp(entry)}`,
                    typeLabel(entry),
                    entry.firstItemName ?? String(entry.lineCount),
                    entry.recordedBy.display ?? '',
                    ...(canReadCost ? [entry.value ? valueText(entry) : money('0')] : []),
                    copy(historyStatusLabel(entry)),
                  ]),
                )
              }
            />
          }
          filters={
            <>
              <DSelectFilter
                label={copy('Type')}
                placeholder={copy('All types')}
                value={type}
                clearable
                onChange={filter((value) => setType((value as StockHistoryType) ?? null))}
                options={[
                  ...Object.entries(DOCUMENT_LABEL).map(([value, label]) => ({
                    value,
                    label: copy(label),
                  })),
                  { value: 'STOCK_COUNT', label: copy('Stock count') },
                ]}
              />
              <DSelectFilter
                label={copy('Status')}
                placeholder={copy('All statuses')}
                value={status}
                clearable
                onChange={filter((value) => setStatus((value as StockDocumentStatus) ?? null))}
                options={[
                  { value: 'WAITING_FOR_PRICE', label: copy('Waiting for price') },
                  { value: 'POSTED', label: copy('Saved') },
                ]}
              />
            </>
          }
          actions={[
            {
              label: copy('Complete price'),
              icon: <Pencil aria-hidden="true" className="size-4" />,
              onClick: (entry) => setOpen({ id: entry.id, mode: 'complete' }),
              show: (entry) =>
                canComplete &&
                entry.kind === 'DOCUMENT' &&
                entry.type !== 'ADJUSTMENT' &&
                entry.status === 'WAITING_FOR_PRICE',
            },
            {
              label: copy('View document'),
              icon: <Eye aria-hidden="true" className="size-4" />,
              onClick: (entry) =>
                entry.kind === 'COUNT'
                  ? setCountId(entry.id)
                  : entry.type === 'ADJUSTMENT'
                    ? setAdjustmentId(entry.id)
                    : setOpen({ id: entry.id, mode: 'view' }),
            },
          ]}
          pagination={{
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: history.data?.total ?? 0,
          }}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          emptyMessage={copy(
            'No stock document yet. Start with an opening balance or receive stock.',
          )}
        />
      )}
      <StockDocumentDialog
        key={open?.id ?? 'closed'}
        documentId={open?.id ?? null}
        mode={open?.mode ?? 'view'}
        onClose={() => setOpen(null)}
        onCompletePrice={
          canComplete && open ? () => setOpen({ id: open.id, mode: 'complete' }) : undefined
        }
      />
      {adjustmentId ? (
        <AdjustmentDocumentDialog
          key={adjustmentId}
          documentId={adjustmentId}
          onClose={() => setAdjustmentId(null)}
        />
      ) : null}
      <StockCountDialog countId={countId} onClose={() => setCountId(null)} />
    </div>
  );
}
