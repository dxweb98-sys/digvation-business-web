import { DDatePicker, DDialog, DInfoNote, DSelect, DTextarea } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
  RecordSectionLabel,
} from '../../../shared/ui/record-dialog';
import type { PurchaseOrder } from '../api/purchase-order-api';
import { draftLinesOf, orderTotal } from '../model/purchase-order-draft';
import {
  DocumentLines,
  emptyLine,
  lineInputs,
  linesComplete,
  useLineProfiles,
} from './document-lines';
import { usePurchaseOrderScreen } from './purchase-order-shared';
import { businessToday } from './stock-document-dialogs';
import { stockKeys } from './stock-page';
import { SupplierPicker } from './supplier-picker';

const NOTE_LIMIT = 500;

/**
 * Create (order = null) or change a draft purchase order. It needs inventory:purchase and cost
 * access because every line carries a price. The order stays a Draft until it is ordered.
 */
export function PurchaseOrderFormDialog({
  order,
  onClose,
}: {
  order: PurchaseOrder | null;
  onClose: () => void;
}) {
  const screen = usePurchaseOrderScreen();
  const { copy, api, inventory, ledger, locations, locationName, businessTimezone, money } = screen;
  const [location, setLocation] = useState(order?.sellingLocationId ?? screen.locationId);
  const [date, setDate] = useState(order?.orderDate ?? businessToday(businessTimezone));
  const [supplierId, setSupplierId] = useState<string | null>(order?.supplier.id ?? null);
  const [note, setNote] = useState(order?.note ?? '');
  const [lines, setLines] = useState(() => {
    let counter = 0;
    return order ? draftLinesOf(order, () => `order-line-${++counter}`) : [emptyLine()];
  });
  const [saving, setSaving] = useState(false);
  const stock = useQuery({
    queryKey: stockKeys.list(location),
    queryFn: () => ledger.listStock(location),
    enabled: Boolean(location),
  });
  const profiles = useLineProfiles(inventory, lines);

  const save = async () => {
    if (!supplierId) return;
    setSaving(true);
    try {
      const input = {
        supplierId,
        orderDate: date,
        note: note.trim() || null,
        lines: lineInputs(lines, profiles, { priced: true, measured: false }).map((line) => ({
          ...line,
          unitPrice: line.unitPrice ?? '',
        })),
      };
      if (order) await api.update(order, input);
      else await api.create({ ...input, sellingLocationId: location });
      screen.showToast({
        variant: 'success',
        title: copy(order ? 'Order saved.' : 'Order saved as a draft.'),
      });
      screen.refresh();
      onClose();
    } catch (error) {
      if (screen.fail(error)) onClose();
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
        <RecordDialogTitle title={copy(order ? 'Edit purchase order' : 'Create purchase order')} />
      }
      description={copy(
        'Order goods from a supplier. Goods that arrive are recorded from the order.',
      )}
      footer={
        <RecordDialogFooter
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={!supplierId || !linesComplete(lines, true)}
          saveLabel={copy('Save order')}
        />
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <RecordSectionLabel>{copy('Document context')}</RecordSectionLabel>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <DDatePicker
              label={copy('Order date')}
              value={date}
              maxDate={businessToday(businessTimezone)}
              onChange={setDate}
            />
            <SupplierPicker
              required
              enabled
              value={supplierId}
              onChange={setSupplierId}
              {...(order ? { current: order.supplier } : {})}
            />
            <DSelect
              label={copy('Location')}
              value={location}
              disabled={Boolean(order)}
              options={locations.map((l) => ({ value: l.id, label: locationName(l.id) }))}
              onValueChange={(value) => {
                if (value === null) return;
                setLocation(String(value));
                setLines([emptyLine()]);
              }}
            />
          </div>
          <div className="mt-3">
            <DTextarea
              label={copy('Note')}
              value={note}
              maxLength={NOTE_LIMIT}
              onChange={setNote}
              placeholder={copy('For example: Deliver on Tuesday')}
            />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={copy('Items')} count={lines.length} />
          <RecordPanelBody>
            <DocumentLines
              lines={lines}
              items={stock.data?.items ?? []}
              profiles={profiles}
              priced
              onChange={setLines}
            />
            <p className="mt-3 text-right text-sm font-semibold">
              {copy('Total {amount}', { amount: money(orderTotal(lines)) })}
            </p>
          </RecordPanelBody>
        </RecordPanel>
        <DInfoNote variant="info">
          {copy('The order is saved as a draft until you send it to the supplier.')}
        </DInfoNote>
      </div>
    </DDialog>
  );
}
