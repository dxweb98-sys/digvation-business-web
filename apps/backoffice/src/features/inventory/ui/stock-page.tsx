import {
  DButton,
  DConnectionError,
  DDataTable,
  DEmptyState,
  DInfoNote,
  DSelectFilter,
  DSkeleton,
  type TableColumn,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Boxes, Eye, PackageCheck, PackageX, TrendingDown, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type { StockList, StockRow } from '../api/stock-ledger-api';
import { formatQuantity } from '../model/stock-units';
import { packagingText, quantityText } from '../model/stock-quantity';
import { PrintListButton } from './print-list-button';
import { compactMoney, SummaryCards, SummaryKpi } from './summary-cards';
import { printList } from './print-page';
import { StockCardDialog } from './stock-card-dialog';
import { StockShell, useStockShell } from './stock-shell';
import { Stacked, stockBadge, StockStateBadge, TRACKING_LABEL, useStockScreen } from './stock-ui';

export const stockKeys = {
  all: ['inventory', 'stock'] as const,
  list: (locationId: string) => ['inventory', 'stock', locationId] as const,
};

type StatusFilter = 'LOW' | 'OUT' | 'NEGATIVE';

export function matchesStockFilters(
  row: StockRow,
  filters: { status: StatusFilter | null; tracking: string | null; search: string },
) {
  const negative = row.quantity.startsWith('-');
  if (filters.status === 'LOW' && row.state !== 'LOW') return false;
  if (filters.status === 'OUT' && (row.state !== 'OUT' || negative)) return false;
  if (filters.status === 'NEGATIVE' && !negative) return false;
  if (filters.tracking && row.trackingMethod !== filters.tracking) return false;
  const search = filters.search.trim().toLowerCase();
  if (!search) return true;
  return [row.itemName, row.itemCode, row.variantName ?? ''].some((text) =>
    text.toLowerCase().includes(search),
  );
}

function StockSummary({ list, loading }: { list: StockList | undefined; loading: boolean }) {
  const { copy, locale, canReadCost, money } = useStockScreen();
  if (loading)
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <DSkeleton key={i} height={84} />
        ))}
      </div>
    );
  const summary = list?.summary;
  const low = summary?.low ?? 0;
  const out = summary?.out ?? 0;
  return (
    <SummaryCards columns={canReadCost ? 4 : 3}>
      <SummaryKpi
        icon={<PackageCheck className="size-5" />}
        tone="brand"
        label={copy('Tracked items')}
        value={String(summary?.items ?? 0)}
        note={copy('At this location')}
      />
      <SummaryKpi
        icon={<TrendingDown className="size-5" />}
        tone="warning"
        label={copy('Low stock')}
        value={String(low)}
        note={low ? copy('Below minimum') : undefined}
        noteTone="warning"
      />
      <SummaryKpi
        icon={<PackageX className="size-5" />}
        tone="danger"
        label={copy('Out of stock or below zero')}
        value={String(out)}
        note={out ? copy('Stock 0 or less') : undefined}
        noteTone="danger"
      />
      {canReadCost && summary?.value !== undefined ? (
        <SummaryKpi
          icon={<Wallet className="size-5" />}
          tone="success"
          label={copy('Stock value')}
          value={compactMoney(summary.value, money, locale)}
          note={copy('Exactly {amount}', { amount: money(summary.value) })}
        />
      ) : null}
    </SummaryCards>
  );
}

/** Items without opening stock at the active location, with Isi stok awal (board L1). */
function OpeningReminder({ list }: { list: StockList | undefined }) {
  const { copy, can } = useStockScreen();
  const { open } = useStockShell();
  const missing = (list?.items ?? []).filter((row) => row.openingBalanceStatus === 'NONE').length;
  if (!missing) return null;
  return (
    <DInfoNote
      variant="warning"
      title={copy('{count} items have no opening stock yet', { count: missing })}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{copy('Their stock is only counted after the opening stock is filled in.')}</span>
        {can('receiveStock') ? (
          <DButton
            size="sm"
            variant="outline"
            className="whitespace-nowrap"
            onClick={() => open('OPENING_BALANCE')}
          >
            {copy('Fill in opening stock')}
          </DButton>
        ) : null}
      </div>
    </DInfoNote>
  );
}

/** Nothing is tracked yet: where to switch tracking on, and the opening stock entry. */
function StockEmpty() {
  const { copy, can } = useStockScreen();
  const { open } = useStockShell();
  const navigate = useNavigate();
  return (
    <DEmptyState
      icon={<Boxes className="size-6" />}
      title={copy('No item is tracked yet')}
      description={copy('Open an item in Catalog, choose the Stock tab, then click Track stock.')}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <DButton variant="secondary" onClick={() => void navigate('/catalog')}>
            {copy('Open Catalog')}
          </DButton>
          {can('receiveStock') ? (
            <DButton onClick={() => open('OPENING_BALANCE')}>
              {copy('Fill in opening stock')}
            </DButton>
          ) : null}
        </div>
      }
    />
  );
}

/** Stok › Sisa stok (board L1). */
export function StockPage() {
  return (
    <StockShell tab="stock">
      <StockOnHand />
    </StockShell>
  );
}

function StockOnHand() {
  const { copy, locale, ledger, canReadCost, money, locationId } = useStockScreen();
  const [cardId, setCardId] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter | null>(null);
  const [tracking, setTracking] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const pagination = usePaginationState({ initialPageSize: 20 });
  const stock = useQuery({
    queryKey: stockKeys.list(locationId),
    queryFn: () => ledger.listStock(locationId),
    enabled: Boolean(locationId),
  });
  const rows = (stock.data?.items ?? []).filter((row) =>
    matchesStockFilters(row, { status, tracking, search }),
  );
  const start = (pagination.page - 1) * pagination.pageSize;
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      pagination.resetPage();
      set(value);
    };

  const columns: TableColumn<StockRow>[] = [
    {
      key: 'item',
      label: copy('Item'),
      render: (row) => (
        <Stacked
          main={row.itemName}
          sub={[row.itemCode, row.variantName, copy(TRACKING_LABEL[row.trackingMethod])]
            .filter(Boolean)
            .join(' · ')}
        />
      ),
    },
    {
      key: 'category',
      label: copy('Category'),
      render: (row) => row.categoryName ?? '—',
    },
    {
      key: 'balance',
      label: copy('Stock'),
      align: 'right',
      render: (row) => {
        const packaging = packagingText(row, locale);
        return (
          <span className="block">
            <span
              className={`block tabular-nums ${row.quantity.startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
            >
              {quantityText(row.quantity, row.baseUnit, locale)}
            </span>
            {packaging ? <span className="block">{packaging}</span> : null}
          </span>
        );
      },
    },
    {
      key: 'min',
      label: copy('Minimum'),
      align: 'right',
      render: (row) =>
        row.minimumStock === null ? (
          '—'
        ) : (
          <span className="tabular-nums">{`${formatQuantity(row.minimumStock, locale)} ${row.baseUnit}`}</span>
        ),
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Value'),
            align: 'right' as const,
            render: (row: StockRow) =>
              row.value === undefined ? (
                '—'
              ) : (
                <span
                  className={`whitespace-nowrap tabular-nums ${String(row.value).startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
                >
                  {money(row.value)}
                </span>
              ),
          },
        ]
      : []),
    { key: 'state', label: copy('Status'), render: (row) => <StockStateBadge row={row} /> },
  ];

  const empty = stock.isSuccess && stock.data.items.length === 0;
  return (
    <>
      {stock.isError ? (
        <DConnectionError
          title={copy('Could not load stock.')}
          message={copy('Try loading the stock list again.')}
          onRetry={() => void stock.refetch()}
          isRetrying={stock.isFetching}
        />
      ) : (
        <>
          <OpeningReminder list={stock.data} />
          <StockSummary list={stock.data} loading={stock.isLoading} />
          {empty ? (
            <DDataTable
              columns={columns}
              data={[]}
              rowKey="stockProfileId"
              emptyMessage={<StockEmpty />}
            />
          ) : (
            <DDataTable
              columns={columns}
              data={rows.slice(start, start + pagination.pageSize)}
              loading={stock.isLoading}
              rowKey="stockProfileId"
              searchable
              searchPlaceholder={copy('Search item, code, or variant...')}
              searchValue={search}
              onSearchChange={filter(setSearch)}
              headerActions={
                <PrintListButton
                  disabled={!rows.length}
                  onPrint={() =>
                    printList(
                      copy('Stock'),
                      [
                        { label: copy('Item') },
                        { label: copy('Stock'), numeric: true },
                        { label: copy('Minimum'), numeric: true },
                        ...(canReadCost ? [{ label: copy('Value'), numeric: true }] : []),
                        { label: copy('Status') },
                      ],
                      rows.map((row) => [
                        [row.itemName, row.variantName].filter(Boolean).join(' · '),
                        quantityText(row.quantity, row.baseUnit, locale),
                        row.minimumStock === null
                          ? '—'
                          : `${formatQuantity(row.minimumStock, locale)} ${row.baseUnit}`,
                        ...(canReadCost ? [row.value === undefined ? '—' : money(row.value)] : []),
                        copy(stockBadge(row).label),
                      ]),
                    )
                  }
                />
              }
              filters={
                <>
                  <DSelectFilter
                    label={copy('Status')}
                    placeholder={copy('All statuses')}
                    value={status}
                    clearable
                    onChange={filter((value) => setStatus((value as StatusFilter) ?? null))}
                    options={[
                      { value: 'LOW', label: copy('Low stock') },
                      { value: 'OUT', label: copy('Out of stock') },
                      { value: 'NEGATIVE', label: copy('Below zero') },
                    ]}
                  />
                  <DSelectFilter
                    label={copy('Tracking')}
                    placeholder={copy('All methods')}
                    value={tracking}
                    clearable
                    onChange={filter((value) => setTracking(value === null ? null : String(value)))}
                    options={[
                      { value: 'PER_TRANSACTION', label: copy('Per transaction') },
                      { value: 'PERIODIC', label: copy('Periodic') },
                    ]}
                  />
                </>
              }
              actions={[
                {
                  label: copy('Open stock card'),
                  icon: <Eye aria-hidden="true" className="size-4" />,
                  onClick: (row) => setCardId(row.stockProfileId),
                },
              ]}
              pagination={{
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: rows.length,
              }}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              emptyMessage={copy('No matching items found.')}
            />
          )}
        </>
      )}
      <StockCardDialog profileId={cardId} onClose={() => setCardId(null)} />
    </>
  );
}
