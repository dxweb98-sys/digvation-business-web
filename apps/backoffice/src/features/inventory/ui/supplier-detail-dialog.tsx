import { DBadge, DButton, DDialog } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Package, Phone } from 'lucide-react';
import { useNavigate } from 'react-router';

import { RecordDialogTitle, RecordInfoTile } from '../../../shared/ui/record-dialog';
import { PurchaseOrderApi } from '../api/purchase-order-api';
import type { InventorySupplier } from '../api/inventory-supplier-api';
import { OrderLinesTable } from './order-lines-table';
import { purchaseOrderKeys, PurchaseOrderStatusBadge } from './purchase-order-shared';
import { useStockScreen } from './stock-ui';

/** The latest orders shown with a supplier; the full list stays under Purchase orders. */
const RECENT_ORDERS = 5;

/** A supplier with its contact details and latest purchase orders (board "Pemasok · Detail"). */
export function SupplierDetailDialog({
  supplier,
  canEdit,
  onEdit,
  onClose,
}: {
  supplier: InventorySupplier;
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const { copy, client, can, canReadCost, money, formatDateOnly } = useStockScreen();
  const navigate = useNavigate();
  const canOrder = supplier.active && can('editPurchaseOrders');
  const canSee = can('managePurchaseOrders');
  const orders = useQuery({
    queryKey: [...purchaseOrderKeys.all, 'supplier', supplier.id],
    queryFn: () =>
      new PurchaseOrderApi(client).list({
        supplierId: supplier.id,
        limit: RECENT_ORDERS,
        offset: 0,
      }),
    enabled: canSee,
  });
  const latest = orders.data?.items[0];
  const description = [
    copy(supplier.active ? 'Active supplier.' : 'Inactive supplier.'),
    latest ? copy('Latest order {date}.', { date: formatDateOnly(latest.orderDate) }) : '',
  ]
    .filter(Boolean)
    .join(' ');
  const total = orders.data?.total ?? 0;

  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      title={
        <RecordDialogTitle title={supplier.name}>
          <DBadge variant={supplier.active ? 'success' : 'secondary'}>
            {copy(supplier.active ? 'Active' : 'Inactive')}
          </DBadge>
        </RecordDialogTitle>
      }
      description={description}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canEdit ? (
            <DButton variant="secondary" onClick={onEdit}>
              {copy('Edit supplier')}
            </DButton>
          ) : null}
          {canOrder ? (
            <DButton
              onClick={() => void navigate(`/inventory/purchase-orders?supplier=${supplier.id}`)}
            >
              {copy('Create order')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        <div className={`grid grid-cols-1 gap-4 ${canSee ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <RecordInfoTile
            summary
            icon={<Phone className="size-4" aria-hidden="true" />}
            label={copy('Phone')}
            value={supplier.phone}
          />
          <RecordInfoTile
            summary
            icon={<MapPin className="size-4" aria-hidden="true" />}
            label={copy('Address')}
            value={supplier.address}
          />
          {canSee ? (
            <RecordInfoTile
              summary
              icon={<Package className="size-4" aria-hidden="true" />}
              label={copy('Total orders')}
              value={copy('{count} orders', { count: String(total) })}
            />
          ) : null}
        </div>
        {canSee ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                {copy('Recent orders')}
              </h3>
              {total > RECENT_ORDERS ? (
                <span className="text-xs text-[var(--color-text-muted)]">
                  {copy('Showing {shown} of {total}', {
                    shown: String(RECENT_ORDERS),
                    total: String(total),
                  })}
                </span>
              ) : null}
            </div>
            {orders.data && orders.data.items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--color-border)] px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
                {copy('No orders from this supplier yet.')}
              </p>
            ) : (
              <OrderLinesTable
                caption={copy('Purchase orders')}
                columns={[
                  { key: 'number', label: copy('Number') },
                  { key: 'date', label: copy('Date') },
                  { key: 'status', label: copy('Status') },
                  { key: 'items', label: copy('Items') },
                  ...(canReadCost ? [{ key: 'total', label: copy('Total') }] : []),
                ]}
                rows={(orders.data?.items ?? []).map((order) => ({
                  key: order.id,
                  cells: [
                    order.number,
                    formatDateOnly(order.orderDate),
                    <PurchaseOrderStatusBadge key="status" status={order.status} />,
                    copy('{count} items', { count: String(order.lines.length) }),
                    ...(canReadCost ? [order.total ? money(order.total) : '\u2014'] : []),
                  ],
                }))}
              />
            )}
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              {copy('Other orders from this supplier are under Purchase orders.')}
            </p>
          </>
        ) : null}
      </div>
    </DDialog>
  );
}
