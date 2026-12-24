import {
  DButton,
  DConnectionError,
  DDataTable,
  DSelectFilter,
  type TableColumn,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type { PurchaseOrder, PurchaseOrderStatus } from '../api/purchase-order-api';
import { PurchaseOrderDetailDialog } from './purchase-order-detail-dialog';
import { PurchaseOrderFormDialog } from './purchase-order-form-dialog';
import { PurchaseOrderSummaryCards } from './inventory-summaries';
import { PrintListButton } from './print-list-button';
import { printPurchaseOrderList } from './purchase-order-print';
import {
  PURCHASE_ORDER_STATUSES,
  purchaseOrderKeys,
  PurchaseOrderStatusBadge,
  purchaseOrderStatusLabel,
  usePurchaseOrderScreen,
} from './purchase-order-shared';
import { Stacked } from './stock-ui';

/** Persediaan › Pesanan pembelian: order goods from a supplier, then receive them in parts. */
export function PurchaseOrdersPage() {
  const { copy, api, can, canReadCost, money, formatDateOnly } = usePurchaseOrderScreen();
  const pagination = usePaginationState({ initialPageSize: 20 });
  const [status, setStatus] = useState<PurchaseOrderStatus | null>(null);
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const presetSupplier = params.get('supplier') ?? undefined;
  const [editing, setEditing] = useState<PurchaseOrder | 'new' | null>(
    presetSupplier && can('editPurchaseOrders') ? 'new' : null,
  );
  const { limit, offset } = pagination.request;
  const q = search.trim();
  const orders = useQuery({
    queryKey: [...purchaseOrderKeys.all, 'list', status, q, limit, offset],
    queryFn: () =>
      api.list({
        ...(status ? { status } : {}),
        ...(q ? { search: q } : {}),
        limit,
        offset,
      }),
  });
  const summary = useQuery({
    queryKey: [...purchaseOrderKeys.all, 'summary'],
    queryFn: () => api.summary(),
  });
  const canCreate = can('editPurchaseOrders');

  const columns: TableColumn<PurchaseOrder>[] = [
    {
      key: 'number',
      label: copy('Order'),
      render: (order) => <Stacked main={order.number} sub={formatDateOnly(order.orderDate)} />,
    },
    {
      key: 'supplier',
      label: copy('Supplier'),
      render: (order) => order.supplier.name,
    },
    {
      key: 'items',
      label: copy('Items'),
      align: 'right',
      render: (order) => copy('{count} items', { count: String(order.lines.length) }),
    },
    ...(canReadCost
      ? [
          {
            key: 'total',
            label: copy('Total'),
            align: 'right' as const,
            render: (order: PurchaseOrder) => (
              <span className="whitespace-nowrap">{order.total ? money(order.total) : '—'}</span>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      label: copy('Status'),
      render: (order) => <PurchaseOrderStatusBadge status={order.status} />,
    },
  ];

  return (
    <BackofficePage>
      <BackofficePageHeader
        eyebrow={copy('Inventory')}
        title={copy('Purchase orders')}
        description={copy('Order goods from suppliers, then receive them as they arrive.')}
        actions={
          canCreate ? (
            <DButton
              className="whitespace-nowrap"
              leftIcon={<Plus aria-hidden="true" className="size-4" />}
              onClick={() => setEditing('new')}
            >
              {copy('Create order')}
            </DButton>
          ) : undefined
        }
      />
      <div className="mt-6 space-y-4">
        <PurchaseOrderSummaryCards summary={summary.data} loading={summary.isLoading} />
        {orders.isError ? (
          <DConnectionError
            title={copy('Could not load purchase orders.')}
            message={copy('Try loading the purchase orders again.')}
            onRetry={() => void orders.refetch()}
            isRetrying={orders.isFetching}
          />
        ) : (
          <DDataTable
            columns={columns}
            data={orders.data?.items ?? []}
            loading={orders.isLoading}
            rowKey="id"
            searchable
            searchPlaceholder={copy('Search order number...')}
            searchValue={search}
            onSearchChange={(value) => {
              pagination.resetPage();
              setSearch(value);
            }}
            headerActions={
              <PrintListButton
                disabled={!orders.data?.items.length}
                onPrint={() =>
                  printPurchaseOrderList({
                    orders: orders.data?.items ?? [],
                    copy,
                    money,
                    formatDate: formatDateOnly,
                    priced: canReadCost,
                  })
                }
              />
            }
            filters={
              <DSelectFilter
                label={copy('Status')}
                placeholder={copy('All statuses')}
                value={status}
                clearable
                onChange={(value) => {
                  pagination.resetPage();
                  setStatus(value === null ? null : (String(value) as PurchaseOrderStatus));
                }}
                options={PURCHASE_ORDER_STATUSES.map((value) => ({
                  value,
                  label: copy(purchaseOrderStatusLabel(value)),
                }))}
              />
            }
            actions={[
              {
                label: copy('View order'),
                icon: <Eye aria-hidden="true" className="size-4" />,
                onClick: (order) => setViewing(order.id),
              },
              {
                label: copy('Edit order'),
                icon: <Pencil aria-hidden="true" className="size-4" />,
                onClick: (order) => setEditing(order),
                show: (order) => canCreate && order.status === 'DRAFT',
              },
            ]}
            pagination={{
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: orders.data?.total ?? 0,
            }}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            emptyMessage={copy(
              canCreate
                ? 'No purchase order yet. Create one to order goods from a supplier.'
                : 'No purchase order yet.',
            )}
          />
        )}
      </div>
      {viewing ? (
        <PurchaseOrderDetailDialog orderId={viewing} onClose={() => setViewing(null)} />
      ) : null}
      {editing ? (
        <PurchaseOrderFormDialog
          key={editing === 'new' ? 'new' : editing.id}
          order={editing === 'new' ? null : editing}
          supplierId={editing === 'new' ? presetSupplier : undefined}
          onClose={() => {
            setEditing(null);
            if (presetSupplier) setParams({}, { replace: true });
          }}
        />
      ) : null}
    </BackofficePage>
  );
}
