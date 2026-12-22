import { DButton, DConfirmDialog, DDialog, DInfoNote } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import {
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
} from '../../../shared/ui/record-dialog';
import type { PurchaseOrder, PurchaseOrderLine } from '../api/purchase-order-api';
import { receivedInLineUnit } from '../model/purchase-order-draft';
import { quantityText } from '../model/stock-quantity';
import { PurchaseOrderFormDialog } from './purchase-order-form-dialog';
import { PurchaseOrderReceiveDialog } from './purchase-order-receive-dialog';
import {
  purchaseOrderKeys,
  PurchaseOrderStatusBadge,
  usePurchaseOrderScreen,
} from './purchase-order-shared';
import { Stacked } from './stock-ui';

type Step = 'order' | 'cancel' | 'close' | 'delete';

const CONFIRM: Record<Step, { title: string; message: string; label: string; danger: boolean }> = {
  order: {
    title: 'Send this order to the supplier?',
    message: 'The order moves to Ordered. Its items and prices can no longer be changed.',
    label: 'Send order',
    danger: false,
  },
  cancel: {
    title: 'Cancel this order?',
    message: 'Nothing was received yet. A cancelled order cannot be used again.',
    label: 'Cancel order',
    danger: true,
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
  const { copy, locale, api, can, canReadCost, money, formatDateOnly } = screen;
  const [step, setStep] = useState<Step | null>(null);
  const [editing, setEditing] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: [...purchaseOrderKeys.all, 'detail', orderId],
    queryFn: () => api.get(orderId),
  });
  const order: PurchaseOrder | undefined = query.data;
  const manage = can('managePurchaseOrders');

  const run = async (current: PurchaseOrder, action: Step) => {
    setBusy(true);
    try {
      if (action === 'delete') await api.remove(current);
      else await api[action](current);
      screen.showToast({
        variant: 'success',
        title: copy(
          {
            order: 'Order sent.',
            cancel: 'Order cancelled.',
            close: 'Order closed.',
            delete: 'Draft deleted.',
          }[action],
        ),
      });
      screen.refresh();
      setStep(null);
      if (action === 'delete') onClose();
      else void query.refetch();
    } catch (error) {
      setStep(null);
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
          <RecordDialogTitle title={copy('Purchase order')}>
            {order ? (
              <>
                <span className="font-mono text-sm text-[var(--color-text-muted)]">
                  {order.number}
                </span>
                <PurchaseOrderStatusBadge status={order.status} />
              </>
            ) : null}
          </RecordDialogTitle>
        }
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
              <DButton variant="secondary" onClick={onClose} disabled={busy}>
                {copy('Back')}
              </DButton>
              {order.status === 'PARTIALLY_RECEIVED' && manage ? (
                <DButton variant="outline" disabled={busy} onClick={() => setStep('close')}>
                  {copy('Close order')}
                </DButton>
              ) : null}
              {order.status === 'ORDERED' && manage ? (
                <DButton variant="outline" disabled={busy} onClick={() => setStep('cancel')}>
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
                  {copy('Send order')}
                </DButton>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {order ? (
          <div className="space-y-4">
            {order.closedShortAt ? (
              <DInfoNote variant="warning">
                {copy('This order was closed with goods still missing.')}
              </DInfoNote>
            ) : null}
            <RecordPanel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <RecordInfoTile label={copy('Supplier')} value={order.supplier.name} />
                <RecordInfoTile
                  label={copy('Order date')}
                  value={formatDateOnly(order.orderDate)}
                />
                <RecordInfoTile label={copy('Location')} value={order.sellingLocationName} />
                <RecordInfoTile label={copy('Recorded by')} value={order.createdBy.display} />
              </div>
            </RecordPanel>
            <RecordPanel padded={false}>
              <RecordPanelHeader title={copy('Items')} count={order.lines.length} />
              <RecordPanelBody>
                <ul className="space-y-3">
                  {order.lines.map((line) => (
                    <li
                      key={line.id}
                      className={`grid grid-cols-1 items-start gap-3 rounded-xl border border-[var(--color-border)] p-3 ${canReadCost ? 'sm:grid-cols-[minmax(0,1fr)_8rem_8rem_10rem_10rem]' : 'sm:grid-cols-[minmax(0,1fr)_8rem_8rem]'}`}
                    >
                      <Stacked main={line.itemName} sub={line.variantName ?? undefined} />
                      <RecordInfoTile
                        label={copy('Ordered')}
                        value={quantityText(line.quantity, line.unitName, locale)}
                      />
                      <RecordInfoTile label={copy('Received')} value={receivedText(line, locale)} />
                      {canReadCost ? (
                        <>
                          <RecordInfoTile
                            label={copy('Cost price')}
                            value={line.unitPrice ? money(line.unitPrice) : null}
                          />
                          <RecordInfoTile
                            label={copy('Subtotal')}
                            value={line.total ? money(line.total) : null}
                          />
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {order.total ? (
                  <p className="mt-3 text-right text-sm font-semibold">
                    {copy('Total {amount}', { amount: money(order.total) })}
                  </p>
                ) : null}
                {order.note ? (
                  <p className="mt-3 text-sm text-[var(--color-text-muted)]">{order.note}</p>
                ) : null}
              </RecordPanelBody>
            </RecordPanel>
          </div>
        ) : null}
      </DDialog>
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
