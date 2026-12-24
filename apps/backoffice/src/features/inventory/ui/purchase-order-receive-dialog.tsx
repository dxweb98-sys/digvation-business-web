import { DDecimalInput, DDialog } from '@digvation/ui';
import { Building2, CalendarDays } from 'lucide-react';
import { useState } from 'react';

import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
} from '../../../shared/ui/record-dialog';
import type { PurchaseOrder } from '../api/purchase-order-api';
import { receivedInLineUnit, remainingInLineUnit } from '../model/purchase-order-draft';
import { quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import { OrderLinesTable } from './order-lines-table';
import { usePurchaseOrderScreen } from './purchase-order-shared';
import { documentKeys } from './stock-document-dialogs';
import { stockKeys } from './stock-page';
import { Stacked } from './stock-ui';

/**
 * Goods that arrived against an order. Each line takes up to what is still to come; Runtime posts
 * a receipt linked to the order, at the order price, dated today, and moves the order to Partly
 * received or Received. A line that is complete takes no more.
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
  const { copy, locale, api, queryClient, formatDateOnly } = screen;
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const receiving = order.lines.filter((line) => isPositiveStockDecimal(quantities[line.id] ?? ''));

  const save = async () => {
    setSaving(true);
    try {
      await api.receive(order, {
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
      title={<RecordDialogTitle title={`${order.number} · ${copy('Receive goods')}`} />}
      description={copy('{supplier}. Enter what arrived today; the rest keeps waiting.', {
        supplier: order.supplier.name,
      })}
      footer={
        <RecordDialogFooter
          outlineCancel
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={receiving.length === 0}
          saveLabel={copy('Receive goods')}
        />
      }
    >
      <div className="space-y-4">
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
          columns={[
            { key: 'item', label: copy('Item') },
            { key: 'ordered', label: copy('Ordered') },
            { key: 'received', label: copy('Received') },
            { key: 'remaining', label: copy('Remaining') },
            { key: 'now', label: copy('Receive now') },
          ]}
          rows={order.lines.map((line) => {
            const complete = remainingInLineUnit(line) === '0';
            return {
              key: line.id,
              cells: [
                <Stacked key="item" main={line.itemName} sub={line.variantName ?? undefined} />,
                quantityText(line.quantity, line.unitName, locale),
                quantityText(receivedInLineUnit(line), line.unitName, locale),
                quantityText(remainingInLineUnit(line), line.unitName, locale),
                complete ? (
                  copy('Fully received')
                ) : (
                  <DDecimalInput
                    key="now"
                    aria-label={`${copy('Receive now')}: ${line.itemName}`}
                    placeholder={remainingInLineUnit(line)}
                    value={quantities[line.id] ?? ''}
                    scale={4}
                    onValueChange={(value) =>
                      setQuantities((current) => ({ ...current, [line.id]: value }))
                    }
                  />
                ),
              ],
            };
          })}
        />
        <p className="text-xs text-[var(--color-text-muted)]">
          {copy(
            'Goods are recorded as goods received at the order location. The quantity cannot be more than what is left on the order.',
          )}
        </p>
      </div>
    </DDialog>
  );
}
