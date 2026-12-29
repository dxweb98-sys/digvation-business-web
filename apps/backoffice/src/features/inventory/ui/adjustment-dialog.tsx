import {
  DDatePicker,
  DDialog,
  DInfoNote,
  DInput,
  DSelect,
  DTextarea,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { RecordDialogFooter } from '../../../shared/ui/record-dialog';
import { inventoryFailure, type InventoryFailure } from '../model/inventory-errors';
import {
  adjustmentLineInput,
  type AdjustmentDraft,
  idempotencyKeys,
} from '../model/stock-adjustment';
import { quantityText } from '../model/stock-quantity';
import { AdjustmentItems, adjustmentReasonKey } from './adjustment-items';
import { useLineProfileState } from './document-lines';
import { businessToday, documentKeys } from './stock-document-dialogs';
import { stockKeys } from './stock-page';
import { useStockScreen } from './stock-ui';

/** Puts a Runtime rejection on the lines it names, by line index or stock profile. */
export function linesWithFailure(
  lines: AdjustmentDraft[],
  failure: InventoryFailure,
  message: (line: AdjustmentDraft) => string,
): AdjustmentDraft[] {
  const details = failure.details as {
    stockProfileId?: string;
    lines?: { index?: number; stockProfileId?: string }[];
  } | null;
  const named = details?.lines ?? (details?.stockProfileId ? [details] : []);
  return lines.map((line, index) =>
    named.some(
      (n) => ('index' in n && n.index === index) || n.stockProfileId === line.stockProfileId,
    )
      ? { ...line, error: message(line) }
      : line,
  );
}

/** Stok › Penyesuaian: every item carries its own type and reason. */
export function AdjustmentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const screen = useStockScreen();
  const { copy, ledger, inventory, businessTimezone, locations, locationName, locale } = screen;
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useState(screen.locationId);
  const [date, setDate] = useState(() => businessToday(businessTimezone));
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<AdjustmentDraft[]>([]);
  const [draft, setDraft] = useState<AdjustmentDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [keyFor] = useState(idempotencyKeys);

  const stock = useQuery({
    queryKey: stockKeys.list(location),
    queryFn: () => ledger.listStock(location),
    enabled: open && Boolean(location),
  });
  const items = stock.data?.items ?? [];
  const { profiles, failed: profileFailed } = useLineProfileState(
    inventory,
    draft ? [...lines, draft] : lines,
  );
  const failed = stock.isError || profileFailed;

  const unpriced = lines.flatMap((line) => {
    const row = items.find((r) => r.stockProfileId === line.stockProfileId);
    return line.direction === 'IN' && row?.hasValuation === false ? [row] : [];
  });
  const blocked =
    saving ||
    failed ||
    !!draft ||
    !location ||
    !date ||
    !lines.length ||
    lines.some((l) => !profiles.has(l.stockProfileId!));

  const save = async () => {
    setSaveError('');
    if (blocked) return;
    setSaving(true);
    const input = {
      sellingLocationId: location,
      documentDate: date,
      ...(note.trim() ? { note: note.trim() } : {}),
      lines: lines.map((line) => adjustmentLineInput(line, profiles)),
    };
    try {
      const document = await ledger.createAdjustment(input, keyFor(input));
      void queryClient.invalidateQueries({ queryKey: documentKeys.all });
      void queryClient.invalidateQueries({ queryKey: stockKeys.all });
      showToast({
        variant: 'success',
        title: copy(
          document.status === 'POSTED' ? 'Adjustment posted.' : 'Saved. Waiting for price.',
        ),
      });
      onClose();
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      const failure = inventoryFailure(error, copy, '');
      if (failure.code === 'ADJUSTMENT_BELOW_ZERO') {
        const available = String(failure.details?.available ?? '0');
        setLines(
          linesWithFailure(lines, failure, (line) => {
            const row = items.find((r) => r.stockProfileId === line.stockProfileId);
            return copy('Current stock is only {quantity}. Reduce the quantity.', {
              quantity: quantityText(available, row?.baseUnit ?? '', locale),
            });
          }),
        );
        void stock.refetch();
      } else {
        setLines(linesWithFailure(lines, failure, () => failure.message));
      }
      if (failure.code.startsWith('STOCK_ADJUSTMENT_REASON'))
        void queryClient.invalidateQueries({ queryKey: adjustmentReasonKey });
      setSaveError(failure.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open={open}
      onClose={onClose}
      closeOnEscape={!draft}
      closeOnOverlay={!draft}
      size="lg"
      title={copy('Stock adjustment')}
      description={copy('Set the type and reason for each item.')}
      footer={
        <RecordDialogFooter
          outlineCancel
          onClose={onClose}
          onSave={() => void save()}
          disabled={blocked}
          saving={saving}
          saveLabel={copy(unpriced.length ? 'Save, waiting for cost price' : 'Save adjustment')}
        />
      }
    >
      <div className="space-y-4">
        {saveError ? (
          <DInfoNote variant="danger" title={copy('Could not save the adjustment')}>
            {saveError}
          </DInfoNote>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <DDatePicker
            label={copy('Date')}
            clearable={false}
            value={date}
            maxDate={businessToday(businessTimezone)}
            onChange={setDate}
          />
          {locations.length === 1 ? (
            <DInput label={copy('Location')} value={locationName(location)} readOnly />
          ) : (
            <DSelect
              label={copy('Location')}
              clearable={false}
              value={location}
              options={locations.map((l) => ({ value: l.id, label: locationName(l.id) }))}
              onValueChange={(value) => {
                if (value === null) return;
                setLocation(String(value));
                setLines([]);
              }}
            />
          )}
        </div>
        <DTextarea
          label={copy('Note (optional)')}
          placeholder={copy('Add an adjustment note')}
          maxLength={500}
          rows={2}
          value={note}
          onChange={setNote}
        />
        {unpriced.length ? (
          <DInfoNote variant="warning" title={copy('Cost price not available yet')}>
            {copy(
              '{name} is waiting for a price. No item stock changes until the document is posted.',
              { name: unpriced.map((r) => r.itemName).join(', ') },
            )}
          </DInfoNote>
        ) : null}
        <AdjustmentItems
          lines={lines}
          onChange={setLines}
          draft={draft}
          setDraft={setDraft}
          items={items}
          profiles={profiles}
          loading={stock.isPending}
          failed={failed}
          busy={saving}
        />
      </div>
    </DDialog>
  );
}
