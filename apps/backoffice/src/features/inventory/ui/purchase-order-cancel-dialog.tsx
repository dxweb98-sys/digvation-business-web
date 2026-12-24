import { DButton, DDialog, DSelect, DTextarea } from '@digvation/ui';
import { useState } from 'react';

import type { PurchaseOrderCancelReason } from '../api/purchase-order-api';
import { useInventoryLocalization } from '../localization/use-inventory-localization';

export const CANCEL_REASON_LABEL: Record<PurchaseOrderCancelReason, string> = {
  WRONG_ENTRY: 'Entered by mistake',
  NOT_BUYING: 'Not buying anymore',
  SUPPLIER_UNAVAILABLE: 'Supplier cannot deliver',
  OTHER: 'Other reason',
};

/** A purchase order is never cancelled without a reason; "Other reason" needs a written note. */
export function PurchaseOrderCancelDialog({
  busy,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  onClose: () => void;
  onConfirm: (input: { reason: PurchaseOrderCancelReason; note?: string }) => void;
}) {
  const { copy } = useInventoryLocalization();
  const [reason, setReason] = useState<PurchaseOrderCancelReason | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const noteMissing = reason === 'OTHER' && !note.trim();

  const submit = () => {
    setSubmitted(true);
    if (!reason || noteMissing) return;
    onConfirm({ reason, ...(note.trim() ? { note: note.trim() } : {}) });
  };

  return (
    <DDialog
      open
      onClose={onClose}
      size="md"
      title={copy('Cancel this order?')}
      description={copy('Nothing was received yet. A cancelled order cannot be used again.')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" disabled={busy} onClick={onClose}>
            {copy('Back')}
          </DButton>
          <DButton variant="danger" loading={busy} onClick={submit}>
            {copy('Cancel order')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <DSelect
          label={copy('Reason')}
          value={reason}
          error={submitted && !reason ? copy('Choose a reason.') : undefined}
          options={(Object.keys(CANCEL_REASON_LABEL) as PurchaseOrderCancelReason[]).map(
            (value) => ({ value, label: copy(CANCEL_REASON_LABEL[value]) }),
          )}
          onValueChange={(value) =>
            setReason(value === null ? null : (value as PurchaseOrderCancelReason))
          }
        />
        <DTextarea
          label={reason === 'OTHER' ? copy('Note (required)') : copy('Note')}
          value={note}
          maxLength={500}
          error={submitted && noteMissing ? copy('Write why the order is cancelled.') : undefined}
          onChange={setNote}
        />
      </div>
    </DDialog>
  );
}
