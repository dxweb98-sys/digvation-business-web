import {
  DButton,
  DConnectionError,
  DDataTable,
  DSelectFilter,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type { StockCount, StockCountStatus } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { StockCountDialog } from './stock-count-dialog';
import { StockShell } from './stock-shell';
import { DocStatus, Stacked, useStockScreen } from './stock-ui';

export const countKeys = { all: ['inventory', 'stock-counts'] as const };

/** The count list pages without a total: one more row than the page means another page. */
export function pageTotal(offset: number, received: number, limit: number) {
  return offset + received + (received === limit ? 1 : 0);
}

/** "Semua item" for a count of every tracked item, otherwise the categories of its items. */
export function countScope(
  count: { allItems?: boolean | undefined; categoryNames?: string[] | undefined },
  copy: (k: string) => string,
) {
  if (count.allItems) return copy('All items');
  return count.categoryNames?.join(', ') || '—';
}

/** Stok › Hitung stok (board C1). */
export function StockCountsPage() {
  return (
    <StockShell tab="counts">
      <StockCountList />
    </StockShell>
  );
}

function StockCountList() {
  const { copy, ledger, can, canReadCost, money, locationId, formatDate } = useStockScreen();
  const [openId, setOpenId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [status, setStatus] = useState<StockCountStatus | null>(null);
  const [starting, setStarting] = useState(false);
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
  const resume = async (count: StockCount) => {
    try {
      if (count.status === 'DRAFT') await ledger.startCount(count);
      setOpenId(count.id);
    } catch (error) {
      fail(error);
    }
  };

  const columns: TableColumn<StockCount>[] = [
    {
      key: 'date',
      label: copy('Date'),
      render: (c) => (
        <span className="whitespace-nowrap">{formatDate(new Date(c.postedAt ?? c.createdAt))}</span>
      ),
    },
    {
      key: 'scope',
      label: copy('Counted items'),
      render: (c) => (
        <Stacked
          main={countScope(c, copy)}
          sub={<span className="whitespace-nowrap font-mono">{c.number}</span>}
        />
      ),
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (c) => (
        <span className="whitespace-nowrap">
          <DocStatus value={c.status} />
        </span>
      ),
    },
    {
      key: 'progress',
      label: copy('Progress'),
      render: (c) => (
        <span className="whitespace-nowrap">
          {copy('{counted} of {total} items', { counted: c.countedCount, total: c.lineCount })}
        </span>
      ),
    },
    {
      key: 'counter',
      label: copy('Counted by'),
      render: (c) => (
        <Stacked
          main={c.createdBy.display ?? '—'}
          sub={c.postedBy?.display ? `${copy('Posted by')}: ${c.postedBy.display}` : undefined}
        />
      ),
    },
    ...(canReadCost
      ? [
          {
            key: 'variance',
            label: copy('Variance value'),
            align: 'right' as const,
            render: (c: StockCount) =>
              c.varianceValue == null ? (
                '—'
              ) : (
                <span className="block whitespace-nowrap text-right">
                  <span className="block font-medium tabular-nums">{money(c.varianceValue)}</span>
                  {c.usedValue != null ? (
                    <span className="block text-xs text-[var(--color-text-muted)]">
                      {`${copy('Used value')}: ${money(c.usedValue)}`}
                    </span>
                  ) : null}
                </span>
              ),
          },
        ]
      : []),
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
        can('countStock') ? (
          <DButton
            leftIcon={<Plus aria-hidden="true" className="size-4" />}
            loading={starting}
            onClick={() => void start()}
          >
            {copy('Start stock count')}
          </DButton>
        ) : null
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
          onClick: (c) => setOpenId(c.id),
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
    <>
      {list}
      <StockCountDialog countId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
