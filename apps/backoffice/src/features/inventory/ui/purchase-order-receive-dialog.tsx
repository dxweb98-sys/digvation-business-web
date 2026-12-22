import { DDatePicker, DDecimalInput, DDialog, DInfoNote } from '@digvation/ui';
import { useState } from 'react';

import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
} from '../../../shared/ui/record-dialog';
import type { PurchaseOrder } from '../api/purchase-order-api';
import { receivedInLineUnit, remainingInLineUnit } from '../model/purchase-order-draft';
import { quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import { usePurchaseOrderScreen } from './purchase-order-shared';
import { businessToday, documentKeys } from './stock-document-dialogs';
import { Stacked } from './stock-ui';
import { stockKeys } from './stock-page';

/**
 * Goods that arrived against an order. Each line takes up to what is still to come; Runtime posts
 * a receipt linked to the order, at the order price, and moves the order to Partly received or
 * Received. A line that is complete takes no more.
 */
export function PurchaseOrderReceiveDialog({
  order,
  onClose,
  onReceived,
}: {
  order: PurchaseOrder;
  onClose: () => void;
  onReceived: () => void;
}) {
  const screen = usePurchaseOrderScreen();
  const { copy, locale, api, businessTimezone, queryClient } = screen;
  const [date, setDate] = useState(() => businessToday(businessTimezone));
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const receiving = order.lines.filter((line) => isPositiveStockDecimal(quantities[line.id] ?? ''));

  const save = async () => {
    setSaving(true);
    try {
      await api.receive(order, {
        documentDate: date,
        lines: receiving.map((line) => ({
          purchaseOrderLineId: line.id,
          quantity: (quantities[line.id] ?? '').trim(),
        })),
      });
      screen.showToast({ variant: 'success', title: copy('Goods received.') });
      void queryClient.invalidateQueries({ queryKey: documentKeys.all });
      void queryClient.invalidateQueries({ queryKey: stockKeys.all });
      screen.refresh();
      onReceived();
    } catch (error) {
      if (screen.fail(error)) onReceived();
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open
      onClose={saving ? () => undefined : onClose}
      size="xl"
      title={
        <RecordDialogTitle title={copy('Receive goods')}>
          <span className="font-mono text-sm text-[var(--color-text-muted)]">{order.number}</span>
        </RecordDialogTitle>
      }
      description={copy('Enter what arrived. The rest stays on the order for the next delivery.')}
      footer={
        <RecordDialogFooter
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={receiving.length === 0}
          saveLabel={copy('Receive goods')}
        />
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <RecordInfoTile label={copy('Supplier')} value={order.supplier.name} />
            <RecordInfoTile label={copy('Location')} value={order.sellingLocationName} />
            <DDatePicker
              label={copy('Received on')}
              value={date}
              maxDate={businessToday(businessTimezone)}
              onChange={setDate}
            />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={copy('Items')} count={order.lines.length} />
          <RecordPanelBody>
            <ul className="space-y-3">
              {order.lines.map((line) => {
                const remaining = remainingInLineUnit(line);
                const complete = remaining === '0';
                return (
                  <li
                    key={line.id}
                    className="grid grid-cols-1 items-start gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem_9rem]"
                  >
                    <Stacked main={line.itemName} sub={line.variantName ?? undefined} />
                    <RecordInfoTile
                      label={copy('Ordered')}
                      value={quantityText(line.quantity, line.unitName, locale)}
                    />
                    <RecordInfoTile
                      label={copy('Received')}
                      value={quantityText(receivedInLineUnit(line), line.unitName, locale)}
                    />
                    <RecordInfoTile
                      label={copy('Remaining')}
                      value={quantityText(remaining, line.unitName, locale)}
                    />
                    {complete ? (
                      <RecordInfoTile label={copy('Receive now')} value={copy('Fully received')} />
                    ) : (
                      <DDecimalInput
                        label={copy('Receive now')}
                        value={quantities[line.id] ?? ''}
                        scale={4}
                        suffix={line.unitName}
                        onValueChange={(value) =>
                          setQuantities((current) => ({ ...current, [line.id]: value }))
                        }
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </RecordPanelBody>
        </RecordPanel>
        <DInfoNote variant="info">
          {copy('Goods that arrive are recorded as a receipt linked to this order.')}
        </DInfoNote>
      </div>
    </DDialog>
  );
}
