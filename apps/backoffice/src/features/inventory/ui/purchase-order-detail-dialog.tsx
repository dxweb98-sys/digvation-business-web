import { DButton, DConfirmDialog, DDialog, DInfoNote } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarDays, Printer } from 'lucide-react';
import { useState } from 'react';

import { RecordDialogTitle, RecordInfoTile } from '../../../shared/ui/record-dialog';
import type {
  PurchaseOrder,
  PurchaseOrderCancelReason,
  PurchaseOrderLine,
} from '../api/purchase-order-api';
import { receivedInLineUnit } from '../model/purchase-order-draft';
import { quantityText } from '../model/stock-quantity';
import { OrderLinesTable } from './order-lines-table';
import { CANCEL_REASON_LABEL, PurchaseOrderCancelDialog } from './purchase-order-cancel-dialog';
import { PurchaseOrderFormDialog } from './purchase-order-form-dialog';
import { PurchaseOrderReceiveDialog } from './purchase-order-receive-dialog';
import { printPurchaseOrder } from './purchase-order-print';
import {
  PurchaseOrderStatusBadge,
  purchaseOrderKeys,
  purchaseOrderSummary,
  usePurchaseOrderScreen,
} from './purchase-order-shared';
import { Stacked } from './stock-ui';

type Step = 'order' | 'close' | 'delete';

const CONFIRM: Record<Step, { title: string; message: string; label: string; danger: boolean }> = {
  order: {
    title: 'Mark this order as ordered?',
    message:
      'Do this once you have placed the order with the supplier. Items and prices can no longer be changed.',
    label: 'Mark as ordered',
    danger: false,
  },
  close: {
    title: 'Close this order?',
    message: 'The rest of the goods will not come. The order is marked Received.',
    label: 'Close order',
    danger: true,
  },
  delete: {
    title: 'Delete this draft order?',
    message: 'A draft that was never sent is removed for good.',
    label: 'Delete draft',
    danger: true,
  },
};

/** Received amount in the unit the line was ordered in. */
function receivedText(line: PurchaseOrderLine, locale: 'id' | 'en') {
  return quantityText(receivedInLineUnit(line), line.unitName, locale);
}

/** The order with the actions its status allows. Receiving goods against it is a separate dialog. */
export function PurchaseOrderDetailDialog({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const screen = usePurchaseOrderScreen();
  const { copy, locale, api, can, canReadCost, money, formatDateOnly, formatDateTime } = screen;
  const [step, setStep] = useState<Step | null>(null);
  const [editing, setEditing] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: [...purchaseOrderKeys.all, 'detail', orderId],
    queryFn: () => api.get(orderId),
  });
  const order: PurchaseOrder | undefined = query.data;
  const manage = can('managePurchaseOrders');

  const run = async (
    current: PurchaseOrder,
    action: Step | 'cancel',
    cancelInput?: { reason: PurchaseOrderCancelReason; note?: string },
  ) => {
    setBusy(true);
    try {
      if (action === 'delete') await api.remove(current);
      else if (action === 'cancel' && cancelInput) await api.cancel(current, cancelInput);
      else if (action !== 'cancel') await api[action](current);
      screen.showToast({
        variant: 'success',
        title: copy(
          {
            order: 'Order marked as ordered.',
            cancel: 'Order cancelled.',
            close: 'Order closed.',
            delete: 'Draft deleted.',
          }[action],
        ),
      });
      screen.refresh();
      setStep(null);
      setCancelling(false);
      if (action === 'delete') onClose();
      else void query.refetch();
    } catch (error) {
      setStep(null);
      setCancelling(false);
      if (screen.fail(error)) void query.refetch();
    } finally {
      setBusy(false);
    }
  };

  if (editing && order)
    return (
      <PurchaseOrderFormDialog
        order={order}
        onClose={() => {
          setEditing(false);
          void query.refetch();
        }}
      />
    );

  if (receiving && order)
    return (
      <PurchaseOrderReceiveDialog
        order={order}
        onClose={() => setReceiving(false)}
        onReceived={() => {
          setReceiving(false);
          void query.refetch();
        }}
      />
    );

  const draft = order?.status === 'DRAFT';
  const receivable = order?.status === 'ORDERED' || order?.status === 'PARTIALLY_RECEIVED';
  return (
    <>
      <DDialog
        open
        onClose={onClose}
        size="xl"
        title={
          <RecordDialogTitle
            title={order ? `${order.number} · ${copy('Purchase order')}` : copy('Purchase order')}
          >
            {order ? <PurchaseOrderStatusBadge status={order.status} /> : null}
          </RecordDialogTitle>
        }
        description={order ? purchaseOrderSummary(order, copy, formatDateOnly) : undefined}
        footer={
          order ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {draft && manage ? (
                <DButton
                  variant="ghost"
                  className="mr-auto text-[var(--color-danger)]"
                  disabled={busy}
                  onClick={() => setStep('delete')}
                >
                  {copy('Delete draft')}
                </DButton>
              ) : null}
              <DButton variant="outline" onClick={onClose} disabled={busy}>
                {copy('Back')}
              </DButton>
              {order.status === 'PARTIALLY_RECEIVED' && manage ? (
                <DButton variant="outline" disabled={busy} onClick={() => setStep('close')}>
                  {copy('Close order')}
                </DButton>
              ) : null}
              {order.status === 'ORDERED' && manage ? (
                <DButton variant="outline" disabled={busy} onClick={() => setCancelling(true)}>
                  {copy('Cancel order')}
                </DButton>
              ) : null}
              {receivable && can('receiveStock') ? (
                <DButton disabled={busy} onClick={() => setReceiving(true)}>
                  {copy('Receive goods')}
                </DButton>
              ) : null}
              {draft && can('editPurchaseOrders') ? (
                <DButton variant="outline" disabled={busy} onClick={() => setEditing(true)}>
                  {copy('Edit order')}
                </DButton>
              ) : null}
              {draft && manage ? (
                <DButton loading={busy} onClick={() => setStep('order')}>
                  {copy('Mark as ordered')}
                </DButton>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {order ? (
          <div className="space-y-4">
            {order.cancellation ? (
              <DInfoNote variant="warning">
                {copy('Cancelled {date} by {name}. Reason: {reason}.', {
                  date: formatDateTime(order.cancellation.at),
                  name: order.cancellation.by.display ?? '—',
                  reason: copy(CANCEL_REASON_LABEL[order.cancellation.reason]),
                })}
                {order.cancellation.note ? ` ${order.cancellation.note}` : ''}
              </DInfoNote>
            ) : null}
            {order.closedShortAt ? (
              <DInfoNote variant="warning">
                {copy('This order was closed with goods still missing.')}
              </DInfoNote>
            ) : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <RecordInfoTile
                summary
                icon={<CalendarDays className="size-4" aria-hidden="true" />}
                label={copy('Order date')}
                value={formatDateOnly(order.orderDate)}
              />
              <RecordInfoTile
                summary
                icon={<Building2 className="size-4" aria-hidden="true" />}
                label={copy('Supplier')}
                value={order.supplier.name}
              />
            </div>
            <OrderLinesTable
              caption={copy('Items')}
              toolbar={
                <DButton
                  variant="secondary"
                  leftIcon={<Printer aria-hidden="true" className="size-4" />}
                  onClick={() =>
                    printPurchaseOrder({ order, copy, money, formatDate: formatDateOnly, locale })
                  }
                >
                  {copy('Print order')}
                </DButton>
              }
              columns={[
                { key: 'item', label: copy('Item') },
                { key: 'ordered', label: copy('Ordered') },
                { key: 'received', label: copy('Received') },
                ...(canReadCost
                  ? [
                      { key: 'price', label: copy('Cost price') },
                      { key: 'subtotal', label: copy('Subtotal') },
                    ]
                  : []),
              ]}
              rows={order.lines.map((line) => ({
                key: line.id,
                cells: [
                  <Stacked key="item" main={line.itemName} sub={line.variantName ?? undefined} />,
                  quantityText(line.quantity, line.unitName, locale),
                  receivedText(line, locale),
                  ...(canReadCost
                    ? [
                        line.unitPrice ? money(line.unitPrice) : '—',
                        line.total ? money(line.total) : '—',
                      ]
                    : []),
                ],
              }))}
            />
            {order.total ? (
              <p className="text-right text-sm font-semibold">
                {copy('Total {amount}', { amount: money(order.total) })}
              </p>
            ) : null}
            {order.note ? (
              <p className="text-sm text-[var(--color-text-muted)]">{order.note}</p>
            ) : null}
            {order.status === 'DRAFT' || order.status === 'CANCELLED' ? null : (
              <p className="text-xs text-[var(--color-text-muted)]">
                {copy('Goods that arrive are recorded as goods received and linked to this order.')}
              </p>
            )}
          </div>
        ) : null}
      </DDialog>
      {cancelling && order ? (
        <PurchaseOrderCancelDialog
          busy={busy}
          onClose={() => setCancelling(false)}
          onConfirm={(input) => void run(order, 'cancel', input)}
        />
      ) : null}
      <DConfirmDialog
        open={Boolean(step)}
        onClose={() => setStep(null)}
        onConfirm={() => (order && step ? void run(order, step) : undefined)}
        loading={busy}
        variant={step && CONFIRM[step].danger ? 'danger' : 'primary'}
        title={step ? copy(CONFIRM[step].title) : ''}
        message={step ? copy(CONFIRM[step].message) : ''}
        confirmLabel={step ? copy(CONFIRM[step].label) : ''}
        cancelLabel={copy('Back')}
      />
    </>
  );
}
