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
import { countScope } from './stock-counts-page';
import { documentKeys, StockDocumentDialog } from './stock-document-dialogs';
import { StockCountDialog } from './stock-count-dialog';
import { StockShell } from './stock-shell';
import { DOCUMENT_LABEL, DocStatus, Stacked, useStockScreen } from './stock-ui';

/** Riwayat status: a posted document is Tersimpan, a finished stock count is Selesai. */
export function historyStatus(entry: Pick<StockHistoryEntry, 'kind' | 'status'>) {
  if (entry.kind === 'COUNT') return 'POSTED';
  return entry.status === 'POSTED' ? 'SAVED' : entry.status;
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
  const { copy, ledger, can, canReadCost, money, locationId, formatDateOnly } = useStockScreen();
  const [countId, setCountId] = useState<string | null>(null);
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
  const canComplete = can('receiveStock') && canReadCost;
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      pagination.resetPage();
      set(value);
    };
  const typeLabel = (entry: StockHistoryEntry) =>
    entry.type === 'STOCK_COUNT' ? copy('Stock count') : copy(DOCUMENT_LABEL[entry.type]);
  const reference = (entry: StockHistoryEntry) =>
    entry.kind === 'COUNT' ? countScope(entry, copy) : (entry.reference ?? entry.note ?? undefined);

  const columns: TableColumn<StockHistoryEntry>[] = [
    {
      key: 'date',
      label: copy('Date'),
      render: (entry) => <span className="whitespace-nowrap">{formatDateOnly(entry.date)}</span>,
    },
    {
      key: 'type',
      label: copy('Type'),
      render: (entry) => <Stacked main={typeLabel(entry)} sub={reference(entry)} />,
    },
    {
      key: 'number',
      label: copy('Number'),
      render: (entry) => (
        <span className="whitespace-nowrap font-mono text-xs text-[var(--color-text-muted)]">
          {entry.number}
        </span>
      ),
    },
    {
      key: 'lines',
      label: copy('Items'),
      align: 'right',
      render: (entry) => <span className="tabular-nums">{entry.lineCount}</span>,
    },
    {
      key: 'by',
      label: copy('Recorded by'),
      render: (entry) => (
        <span className="whitespace-nowrap">{entry.recordedBy.display ?? '—'}</span>
      ),
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (entry) => (
        <span className="whitespace-nowrap">
          <DocStatus value={historyStatus(entry)} />
        </span>
      ),
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Value'),
            align: 'right' as const,
            render: (entry: StockHistoryEntry) =>
              entry.value ? (
                <span className="whitespace-nowrap font-medium tabular-nums">
                  {money(entry.value)}
                </span>
              ) : (
                '—'
              ),
          },
        ]
      : []),
  ];

  return (
    <>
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
                canComplete && entry.kind === 'DOCUMENT' && entry.status === 'WAITING_FOR_PRICE',
            },
            {
              label: copy('View document'),
              icon: <Eye aria-hidden="true" className="size-4" />,
              onClick: (entry) =>
                entry.kind === 'COUNT'
                  ? setCountId(entry.id)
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
      />
      <StockCountDialog countId={countId} onClose={() => setCountId(null)} />
    </>
  );
}
