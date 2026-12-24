import {
  DButton,
  DConnectionError,
  DDataTable,
  DSelectFilter,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil } from 'lucide-react';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type { StockCount, StockCountStatus } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { CountSummaryCards } from './inventory-summaries';
import { PrintListButton } from './print-list-button';
import { printList } from './print-page';
import { StockCountDialog } from './stock-count-dialog';
import { StockShell } from './stock-shell';
import { CountStatus, docStatusLabel, Stacked, useStockScreen } from './stock-ui';

export const countKeys = { all: ['inventory', 'stock-counts'] as const };

/** The count list pages without a total: one more row than the page means another page. */
export function pageTotal(offset: number, received: number, limit: number) {
  return offset + received + (received === limit ? 1 : 0);
}

/** "Semua item" for a count of every tracked item, otherwise the categories of its items. */
/** Menghitung while items are still being counted, Ditinjau once all are, then Diposting. */
export function countScope(
  count: { allItems?: boolean | undefined; categoryNames?: string[] | undefined },
  copy: (k: string) => string,
) {
  if (count.allItems) return copy('All items');
  return count.categoryNames?.join(', ') || '—';
}

/** Stok › Hitung stok (board C1). */
export function StockCountsPage() {
  const { copy, ledger, can, locationId } = useStockScreen();
  const [openId, setOpenId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [starting, setStarting] = useState(false);

  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    const failure = inventoryFailure(error, copy, '');
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
  };
  /**
   * A new count covers every tracked item of the active location that has opening stock
   * (decision 26) and starts at once.
   */
  const start = async () => {
    setStarting(true);
    try {
      const draft = await ledger.createCount({ sellingLocationId: locationId });
      const started = await ledger.startCount(draft);
      void queryClient.invalidateQueries({ queryKey: countKeys.all });
      showToast({ variant: 'success', title: copy('Stock count started.') });
      setOpenId(started.id);
    } catch (error) {
      fail(error);
    } finally {
      setStarting(false);
    }
  };

  return (
    <StockShell
      tab="counts"
      actions={
        can('countStock') ? (
          <DButton loading={starting} onClick={() => void start()}>
            {copy('Start stock count')}
          </DButton>
        ) : undefined
      }
    >
      <StockCountList onOpen={setOpenId} fail={fail} />
      <StockCountDialog countId={openId} onClose={() => setOpenId(null)} />
    </StockShell>
  );
}

function StockCountList({
  onOpen,
  fail,
}: {
  onOpen: (id: string) => void;
  fail: (error: unknown) => void;
}) {
  const { copy, ledger, can, canReadCost, money, locationId, formatDateTime } = useStockScreen();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [status, setStatus] = useState<StockCountStatus | null>(null);
  const { limit, offset } = pagination.request;
  const counts = useQuery({
    queryKey: [...countKeys.all, 'list', locationId, status, limit, offset],
    queryFn: () =>
      ledger.listCounts({
        sellingLocationId: locationId,
        ...(status ? { status } : {}),
        limit,
        offset,
      }),
    enabled: Boolean(locationId),
  });

  const summary = useQuery({
    queryKey: [...countKeys.all, 'summary', locationId],
    queryFn: () => ledger.countSummary(locationId),
    enabled: Boolean(locationId),
  });

  const resume = async (count: StockCount) => {
    try {
      if (count.status === 'DRAFT') await ledger.startCount(count);
      onOpen(count.id);
    } catch (error) {
      fail(error);
    }
  };

  const columns: TableColumn<StockCount>[] = [
    {
      key: 'count',
      label: copy('Stock count'),
      render: (c) => <Stacked main={c.number} sub={formatDateTime(c.postedAt ?? c.createdAt)} />,
    },
    {
      key: 'scope',
      label: copy('Scope'),
      render: (c) => countScope(c, copy),
    },
    {
      key: 'items',
      label: copy('Items'),
      render: (c) => copy('{count} items', { count: String(c.lineCount) }),
    },
    ...(canReadCost
      ? [
          {
            key: 'variance',
            label: copy('Variance'),
            render: (c: StockCount) =>
              c.status !== 'POSTED' || c.varianceValue == null ? (
                '—'
              ) : /^-?0(\.0+)?$/.test(c.varianceValue) ? (
                copy('Match')
              ) : (
                <span className="whitespace-nowrap">{money(c.varianceValue)}</span>
              ),
          },
        ]
      : []),
    {
      key: 'counter',
      label: copy('Counted by'),
      render: (c) => c.createdBy.display ?? '—',
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (c) => (
        <span className="whitespace-nowrap">
          <CountStatus count={c} />
        </span>
      ),
    },
  ];

  const list = counts.isError ? (
    <DConnectionError
      title={copy('Could not load stock counts.')}
      message={copy('Try loading the stock count list again.')}
      onRetry={() => void counts.refetch()}
      isRetrying={counts.isFetching}
    />
  ) : (
    <DDataTable
      columns={columns}
      data={counts.data?.items ?? []}
      loading={counts.isLoading}
      rowKey="id"
      filters={
        <DSelectFilter
          label={copy('Status')}
          placeholder={copy('All statuses')}
          value={status}
          clearable
          onChange={(value) => {
            pagination.resetPage();
            setStatus((value as StockCountStatus) ?? null);
          }}
          options={(['COUNTING', 'POSTED', 'CANCELLED'] as const).map((value) => ({
            value,
            label: copy({ COUNTING: 'Counting', POSTED: 'Posted', CANCELLED: 'Cancelled' }[value]),
          }))}
        />
      }
      headerActions={
        <PrintListButton
          disabled={!counts.data?.items.length}
          onPrint={() =>
            printList(
              copy('Stock counts'),
              [
                { label: copy('Stock count') },
                { label: copy('Scope') },
                { label: copy('Items'), numeric: true },
                ...(canReadCost ? [{ label: copy('Variance'), numeric: true }] : []),
                { label: copy('Counted by') },
                { label: copy('Status') },
              ],
              (counts.data?.items ?? []).map((c) => [
                `${c.number} · ${formatDateTime(c.postedAt ?? c.createdAt)}`,
                countScope(c, copy),
                String(c.lineCount),
                ...(canReadCost ? [c.varianceValue == null ? '—' : money(c.varianceValue)] : []),
                c.createdBy.display ?? '—',
                copy(docStatusLabel(c.status)),
              ]),
            )
          }
        />
      }
      actions={[
        {
          label: copy('Continue counting'),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: (c) => void resume(c),
          show: (c) => can('countStock') && (c.status === 'COUNTING' || c.status === 'DRAFT'),
        },
        {
          label: copy('View stock count'),
          icon: <Eye aria-hidden="true" className="size-4" />,
          onClick: (c) => onOpen(c.id),
        },
      ]}
      pagination={{
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: pageTotal(offset, counts.data?.items.length ?? 0, limit),
      }}
      onPageChange={pagination.setPage}
      onPageSizeChange={pagination.setPageSize}
      emptyMessage={copy('No stock count yet. Click Start stock count to count the first items.')}
    />
  );
  return (
    <div className="space-y-4">
      <CountSummaryCards summary={summary.data} loading={summary.isLoading} />
      {list}
    </div>
  );
}
