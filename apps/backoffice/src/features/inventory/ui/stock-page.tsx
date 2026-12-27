import {
  DButton,
  DStatCard,
  DDataTable,
  DDropdown,
  DEmptyState,
  DInfoNote,
  DSelectFilter,
  type TableColumn,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Boxes, Ellipsis, Eye, PackageCheck, PackageX, TrendingDown, Wallet } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';

import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type { StockList, StockRow } from '../api/stock-ledger-api';
import { formatQuantity } from '../model/stock-units';
import { packagingText, quantityText } from '../model/stock-quantity';
import { PrintListButton } from './print-list-button';
import { compactMoney } from './summary-cards';
import { printList } from './print-page';
import { StockCardDialog } from './stock-card-dialog';
import { StockShell, useStockShell } from './stock-shell';
import { stockBadge, StockStateBadge, TRACKING_LABEL, useStockScreen } from './stock-ui';

import './stock-overview.css';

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
  const { copy, locale, canReadCost, money, locationId, locationName } = useStockScreen();
  const summary = list?.summary;
  const showValue = canReadCost && (loading || summary?.value !== undefined);
  const negative =
    list?.items.filter((row) => row.state === 'OUT' && row.quantity.startsWith('-')).length ?? 0;
  return (
    <div
      className={`stock-overview-summary grid grid-cols-2 ${showValue ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}
    >
      <DStatCard
        loading={loading}
        tone="emphasis"
        icon={<PackageCheck aria-hidden="true" />}
        label={copy('Tracked items')}
        value={String(summary?.items ?? '')}
        note={locationName(locationId)}
      />
      <DStatCard
        loading={loading}
        icon={<TrendingDown aria-hidden="true" />}
        accent="warning"
        label={copy('Low stock')}
        value={String(summary?.low ?? '')}
        note={copy('Below minimum')}
      />
      <DStatCard
        loading={loading}
        icon={<PackageX aria-hidden="true" />}
        accent="danger"
        label={copy('Out of stock or below zero')}
        value={String(summary?.out ?? '')}
        note={copy('{out} out · {negative} below zero', {
          out: (summary?.out ?? 0) - negative,
          negative,
        })}
      />
      {showValue ? (
        <DStatCard
          loading={loading}
          icon={<Wallet aria-hidden="true" />}
          accent="success"
          label={copy('Stock value')}
          value={summary?.value === undefined ? '' : compactMoney(summary.value, money, locale)}
          note={
            summary?.value === undefined
              ? ''
              : copy('Exactly {amount}', { amount: money(summary.value) })
          }
        />
      ) : null}
    </div>
  );
}

/** Items without opening stock at the active location, with Isi stok awal (board L1). */
function OpeningReminder({ list }: { list: StockList | undefined }) {
  const { copy, can } = useStockScreen();
  const { open } = useStockShell();
  const missing = (list?.items ?? []).filter((row) => row.openingBalanceStatus === 'NONE').length;
  if (!missing) return null;
  return (
    <div className="stock-opening-note">
      <DInfoNote
        variant="warning"
        title={copy('{count} items have no opening stock yet', { count: missing })}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{copy('Enter opening stock to record sales.')}</span>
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
    </div>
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
      description={copy(
        'Enable stock tracking in Catalog, then enter opening stock for this location.',
      )}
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

const phoneQuery = '(max-width: 639px)';
const compactQuery = '(max-width: 1279px)';

function subscribeToWidth(notify: () => void) {
  const queries = [window.matchMedia(phoneQuery), window.matchMedia(compactQuery)];
  queries.forEach((query) => query.addEventListener('change', notify));
  return () => queries.forEach((query) => query.removeEventListener('change', notify));
}

function stockViewport() {
  if (window.matchMedia(phoneQuery).matches) return 'phone';
  return window.matchMedia(compactQuery).matches ? 'tablet' : 'desktop';
}

export function StockPage() {
  const viewport = useSyncExternalStore(subscribeToWidth, stockViewport);
  return (
    <StockShell tab="stock" phone={viewport === 'phone'}>
      <StockOnHand compact={viewport !== 'desktop'} />
    </StockShell>
  );
}

function StockOnHand({ compact }: { compact: boolean }) {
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

  const allColumns: TableColumn<StockRow>[] = [
    {
      key: 'item',
      label: copy('Item'),
      render: (row) => (
        <span className="block whitespace-normal break-words">
          <span className="block font-normal">{row.itemName}</span>
          <span className="block text-[var(--color-text-muted)]">
            {[row.itemCode, row.variantName, copy(TRACKING_LABEL[row.trackingMethod])]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      ),
    },
    {
      key: 'category',
      label: copy('Category'),
      render: (row) => row.categoryName?.trim() || '-',
    },
    {
      key: 'balance',
      label: copy('Stock'),
      render: (row) => {
        const packaging = packagingText(row, locale);
        return (
          <span className="block">
            <span
              className={`stock-balance block tabular-nums ${row.quantity.startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
            >
              {quantityText(row.quantity, row.baseUnit, locale)}
            </span>
            {packaging ? (
              <span className="block text-[var(--color-text-muted)]">{packaging}</span>
            ) : null}
          </span>
        );
      },
    },
    {
      key: 'min',
      label: copy('Minimum'),
      render: (row) =>
        row.minimumStock === null ? (
          copy('Not set')
        ) : (
          <span className="tabular-nums">{`${formatQuantity(row.minimumStock, locale)} ${row.baseUnit}`}</span>
        ),
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Value'),

            render: (row: StockRow) =>
              row.value === undefined ? (
                copy('Unavailable')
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

  const columns = compact
    ? allColumns.filter(({ key }) => key === 'item' || key === 'balance' || key === 'state')
    : allColumns;
  const empty = stock.isSuccess && stock.data.items.length === 0;
  const showSummary = stock.isLoading || (stock.isSuccess && rows.length > 0);
  const emptyMessage = stock.isError ? (
    <DEmptyState
      title={copy('Could not load stock.')}
      description={copy('Try loading the stock list again.')}
      action={
        <DButton loading={stock.isFetching} onClick={() => void stock.refetch()}>
          {copy('Retry')}
        </DButton>
      }
    />
  ) : empty ? (
    <StockEmpty />
  ) : (
    <DEmptyState
      title={copy('No matching stock items.')}
      description={copy('Try another keyword or clear the search.')}
      action={
        <DButton
          variant="outline"
          onClick={() => {
            setSearch('');
            setStatus(null);
            setTracking(null);
            pagination.resetPage();
          }}
        >
          {copy('Reset')}
        </DButton>
      }
    />
  );
  return (
    <>
      {showSummary ? (
        <>
          <OpeningReminder list={stock.data} />
          {!canReadCost && stock.isSuccess ? (
            <DInfoNote
              className="min-h-[4.75rem]"
              variant="info"
              title={copy('Cost prices hidden')}
            >
              {copy('You cannot view purchase prices. Stock quantities are still visible.')}
            </DInfoNote>
          ) : null}
          <StockSummary list={stock.data} loading={stock.isLoading} />
        </>
      ) : null}
      <div className="stock-overview-table">
        <DDataTable
          columns={columns}
          data={stock.isError ? [] : rows.slice(start, start + pagination.pageSize)}
          loading={stock.isLoading}
          rowKey="stockProfileId"
          searchable
          searchPlaceholder={copy('Search item, code, or variant...')}
          searchValue={search}
          onSearchChange={filter(setSearch)}
          headerActions={
            <PrintListButton
              label={copy('Print stock list with current filters')}
              disabled={stock.isError || !rows.length}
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
                    [row.itemName, row.itemCode, row.variantName].filter(Boolean).join(' · '),
                    quantityText(row.quantity, row.baseUnit, locale),
                    row.minimumStock === null
                      ? copy('Not set')
                      : `${formatQuantity(row.minimumStock, locale)} ${row.baseUnit}`,
                    ...(canReadCost
                      ? [row.value === undefined ? copy('Unavailable') : money(row.value)]
                      : []),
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
          actions={(row) => (
            <DDropdown
              placement="bottom-end"
              closeOnItemClick
              scrollBehavior="close"
              trigger={({ open }) => (
                <button
                  type="button"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] aria-expanded:bg-[var(--color-surface-muted)] aria-expanded:text-[var(--color-text)]"
                  aria-expanded={open}
                  aria-haspopup="menu"
                  aria-label={copy('Actions for {item}', {
                    item: [row.itemName, row.variantName].filter(Boolean).join(' · '),
                  })}
                >
                  <Ellipsis className="size-4" aria-hidden="true" />
                </button>
              )}
            >
              <div className="min-w-45 px-1.5 py-1" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  autoFocus
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-menu-item)] px-3 py-2.5 text-left text-sm hover:bg-[var(--color-surface-muted)]"
                  onClick={() => setCardId(row.stockProfileId)}
                >
                  <Eye aria-hidden="true" className="size-4" />
                  {copy('Open item stock card')}
                </button>
              </div>
            </DDropdown>
          )}
          pagination={{
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: stock.isError ? 0 : rows.length,
          }}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          emptyMessage={emptyMessage}
        />
      </div>
      <StockCardDialog profileId={cardId} onClose={() => setCardId(null)} />
    </>
  );
}
