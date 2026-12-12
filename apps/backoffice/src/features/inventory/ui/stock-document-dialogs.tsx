import {
  DButton,
  DConfirmDialog,
  DCurrencyInput,
  DDatePicker,
  DDialog,
  DInfoNote,
  DSelect,
  DTextarea,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
  RecordSectionLabel,
} from '../../../shared/ui/record-dialog';
import type { StockAdjustmentReason, StockDocument, StockRow } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { costPerBaseUnitPreview, inInLineUnitText, quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import {
  DocumentLines,
  emptyLine,
  lineInputs,
  linesComplete,
  unitOptionOf,
  useLineProfiles,
  type LineDraft,
} from './document-lines';
import { stockKeys } from './stock-page';
import { DOCUMENT_LABEL, DocStatus, Stacked, useStockScreen } from './stock-ui';

export const documentKeys = { all: ['inventory', 'stock-documents'] as const };

/** Today (YYYY-MM-DD) in the business timezone: the default and the latest document date. */
export function businessToday(timezone: string, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function useDocumentSaved() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: documentKeys.all });
    void queryClient.invalidateQueries({ queryKey: stockKeys.all });
  };
}

function LocationAndDate({
  location,
  date,
  dateLabel,
  onLocation,
  onDate,
}: {
  location: string;
  date: string;
  dateLabel: string;
  onLocation: (id: string) => void;
  onDate: (date: string) => void;
}) {
  const { copy, locations, locationName, businessTimezone } = useStockScreen();
  return (
    <>
      <DSelect
        label={copy('Location')}
        value={location}
        options={locations.map((l) => ({ value: l.id, label: locationName(l.id) }))}
        onValueChange={(value) => (value === null ? undefined : onLocation(String(value)))}
      />
      <DDatePicker
        label={dateLabel}
        value={date}
        maxDate={businessToday(businessTimezone)}
        hint={copy('For the record only. Stock changes when the document is posted.')}
        onChange={onDate}
      />
    </>
  );
}

/** Opening balance (D2) and manual receipt (D3). Without cost access: Waiting for price. */
export function ReceiptDialog({
  kind,
  open,
  onClose,
  onImport,
  initialRow,
  initialQuantity,
}: {
  kind: 'OPENING_BALANCE' | 'RECEIPT';
  open: boolean;
  onClose: () => void;
  onImport?: () => void;
  initialRow?: StockRow;
  initialQuantity?: string;
}) {
  const screen = useStockScreen();
  const { copy, ledger, inventory, canReadCost, businessTimezone } = screen;
  const { showToast } = useToast();
  const saved = useDocumentSaved();
  const opening = kind === 'OPENING_BALANCE';
  const [location, setLocation] = useState(screen.locationId);
  const [date, setDate] = useState(() => businessToday(businessTimezone));
  const [lines, setLines] = useState<LineDraft[]>(() => [
    initialRow
      ? {
          ...emptyLine(),
          catalogItemId: initialRow.catalogItemId,
          stockProfileId: initialRow.stockProfileId,
          quantity: initialQuantity ?? '',
          unit: `std:${initialRow.baseUnit}`,
        }
      : emptyLine(),
  ]);
  const [saving, setSaving] = useState(false);
  const stock = useQuery({
    queryKey: stockKeys.list(location),
    queryFn: () => ledger.listStock(location),
    enabled: open && Boolean(location),
  });
  // Decision 22: an item with an opening balance at this location (posted or waiting) is not listed.
  const items = (stock.data?.items ?? []).filter(
    (row) =>
      (!initialRow || row.stockProfileId === initialRow.stockProfileId) &&
      (!opening || row.openingBalanceStatus === 'NONE'),
  );
  const profiles = useLineProfiles(inventory, lines);

  const save = async () => {
    setSaving(true);
    try {
      const input = {
        sellingLocationId: location,
        documentDate: date,
        lines: lineInputs(lines, profiles, { priced: canReadCost, measured: !opening }),
      };
      const document = await ledger.createDocument(
        opening ? 'opening-balances' : 'receipts',
        input,
      );
      saved();
      showToast({
        variant: 'success',
        title:
          document.status === 'POSTED'
            ? copy(opening ? 'Opening balance posted.' : 'Receipt posted.')
            : copy('Saved. Waiting for price.'),
      });
      onClose();
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      const failure = inventoryFailure(error, copy, '');
      showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open={open}
      onClose={onClose}
      size="xl"
      title={<RecordDialogTitle title={copy(opening ? 'Opening balance' : 'Receive stock')} />}
      footer={
        <RecordDialogFooter
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={
            !linesComplete(lines, canReadCost) ||
            (Boolean(initialRow) &&
              !items.some((item) => item.stockProfileId === initialRow?.stockProfileId))
          }
          saveLabel={
            canReadCost
              ? copy(opening ? 'Post opening balance' : 'Post receipt')
              : copy('Save as waiting for price')
          }
        />
      }
    >
      <div className="space-y-4">
        {opening && onImport ? (
          <DButton variant="outline" onClick={onImport}>
            {copy('Import')}
          </DButton>
        ) : null}
        <RecordPanel>
          <RecordSectionLabel>{copy('Document context')}</RecordSectionLabel>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <LocationAndDate
              location={location}
              date={date}
              dateLabel={copy(opening ? 'Balance date' : 'Received on')}
              onLocation={(id) => {
                setLocation(id);
                if (!initialRow) setLines([emptyLine()]);
              }}
              onDate={setDate}
            />
          </div>
        </RecordPanel>
        {opening ? (
          <DInfoNote variant="info">
            {copy(
              'Each item gets one opening balance per location. Items that already have one are not listed here; change their quantity with an adjustment.',
            )}
          </DInfoNote>
        ) : null}
        <RecordPanel padded={false}>
          <RecordPanelHeader title={copy('Items')} count={lines.length} />
          <RecordPanelBody>
            <DocumentLines
              lines={lines}
              items={items}
              profiles={profiles}
              priced={canReadCost}
              measured={!opening}
              onChange={setLines}
            />
          </RecordPanelBody>
        </RecordPanel>
        {canReadCost ? null : (
          <DInfoNote variant="info">
            {copy(
              'You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.',
            )}
          </DInfoNote>
        )}
      </div>
    </DDialog>
  );
}

/** Adjustment with a reason (D4); a shortfall is shown on the quantity of its line (decision 6). */
export function AdjustmentDialog({
  open,
  onClose,
  linkedSale,
}: {
  open: boolean;
  onClose: () => void;
  linkedSale?: {
    saleId: string;
    saleLineId: string;
    sellingLocationId: string;
    saleNumber: string;
    lineName: string;
  };
}) {
  const screen = useStockScreen();
  const { copy, locale, ledger, inventory, businessTimezone } = screen;
  const { showToast } = useToast();
  const saved = useDocumentSaved();
  const [location, setLocation] = useState(linkedSale?.sellingLocationId ?? screen.locationId);
  const [date, setDate] = useState(() => businessToday(businessTimezone));
  const [reason, setReason] = useState<StockAdjustmentReason | null>(null);
  const [reasonMissing, setReasonMissing] = useState(false);
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<LineDraft[]>(() => [emptyLine()]);
  const [saving, setSaving] = useState(false);
  const stock = useQuery({
    queryKey: stockKeys.list(location),
    queryFn: () => ledger.listStock(location),
    enabled: open && Boolean(location),
  });
  const profiles = useLineProfiles(inventory, lines);

  const save = async () => {
    if (!reason) {
      setReasonMissing(true);
      return;
    }
    setSaving(true);
    try {
      await ledger.createAdjustment({
        ...(linkedSale ? { saleId: linkedSale.saleId, saleLineId: linkedSale.saleLineId } : {}),
        sellingLocationId: location,
        documentDate: date,
        direction: 'OUT',
        reason,
        ...(note.trim() ? { note: note.trim() } : {}),
        lines: lineInputs(lines, profiles, { priced: false, measured: false }),
      });
      saved();
      showToast({ variant: 'success', title: copy('Adjustment posted.') });
      onClose();
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      const failure = inventoryFailure(error, copy, '');
      const details = failure.details;
      if (failure.code === 'ADJUSTMENT_BELOW_ZERO' && details) {
        setLines((current) =>
          current.map((line) => {
            if (line.stockProfileId !== details.stockProfileId) return line;
            const { option, baseUnit } = unitOptionOf(line, profiles);
            const amount = (value: unknown) =>
              inInLineUnitText(String(value), option, baseUnit, locale);
            return {
              ...line,
              error: copy('Not enough stock: {available} available, {requested} requested.', {
                available: amount(details.available),
                requested: amount(details.requested),
              }),
            };
          }),
        );
        return;
      }
      showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open={open}
      onClose={onClose}
      size="lg"
      title={<RecordDialogTitle title={copy('Adjust stock')} />}
      footer={
        <RecordDialogFooter
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={!linesComplete(lines, false)}
          saveLabel={copy('Post adjustment')}
        />
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <RecordSectionLabel>{copy('Document context')}</RecordSectionLabel>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {linkedSale ? (
              <RecordInfoTile label={copy('Location')} value={screen.locationName(location)} />
            ) : (
              <LocationAndDate
                location={location}
                date={date}
                dateLabel={copy('Date')}
                onLocation={(id) => {
                  setLocation(id);
                  setLines([emptyLine()]);
                }}
                onDate={setDate}
              />
            )}
          </div>
          {linkedSale ? (
            <p className="mt-3 text-sm">
              {linkedSale.saleNumber} · {linkedSale.lineName}
            </p>
          ) : null}
          {linkedSale ? (
            <DInfoNote variant="info">
              {copy(
                'The sale is completed, so extra material is recorded as an adjustment linked to this service line. The standard vs actual report includes it.',
              )}
            </DInfoNote>
          ) : null}
        </RecordPanel>
        <RecordPanel>
          <div className="grid gap-3 sm:grid-cols-2">
            <DSelect
              label={copy('Reason')}
              value={reason}
              error={reasonMissing && !reason ? copy('Choose a reason.') : undefined}
              options={[
                { value: 'DAMAGED', label: copy('Damaged') },
                { value: 'LOST', label: copy('Lost') },
                { value: 'INTERNAL_USE', label: copy('Internal use') },
                { value: 'CORRECTION', label: copy('Correction') },
              ]}
              onValueChange={(value) =>
                setReason(value === null ? null : (value as StockAdjustmentReason))
              }
            />
          </div>
          <div className="mt-3">
            <DTextarea
              label={copy('Note')}
              value={note}
              maxLength={500}
              onChange={setNote}
              placeholder={copy('For example: Tube leaked when opened')}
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
              priced={false}
              onChange={setLines}
            />
          </RecordPanelBody>
        </RecordPanel>
        <DInfoNote variant="warning">
          {copy('An adjustment cannot take stock below zero. Only sales may go below zero.')}
        </DInfoNote>
      </div>
    </DDialog>
  );
}

/**
 * Complete price (D6) of a document waiting for price, and the read-only view of any document.
 * Posting is enabled once every line has a price; "Delete draft" asks first.
 */
export function StockDocumentDialog({
  documentId,
  mode,
  onClose,
}: {
  documentId: string | null;
  mode: 'complete' | 'view';
  onClose: () => void;
}) {
  const { copy, locale, ledger, canReadCost, money, formatDateTime, formatDateOnly } =
    useStockScreen();
  const { showToast } = useToast();
  const saved = useDocumentSaved();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const document = useQuery({
    queryKey: [...documentKeys.all, 'detail', documentId],
    queryFn: () => ledger.getDocument(documentId!),
    enabled: Boolean(documentId),
  });
  const doc = document.data;
  const complete = mode === 'complete' && doc?.status === 'WAITING_FOR_PRICE';
  const lines = doc?.lines ?? [];
  const priceOf = (lineId: string, current?: string | null) =>
    prices[lineId] ?? (current ? current : '');
  const allPriced = lines.every((line) => isPositiveStockDecimal(priceOf(line.id, line.unitPrice)));

  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    const failure = inventoryFailure(error, copy, '');
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    if (failure.conflict) void document.refetch();
  };
  const post = async (current: StockDocument) => {
    setBusy(true);
    try {
      const priced = await ledger.savePrices(
        current,
        lines.map((line) => ({ lineId: line.id, unitPrice: priceOf(line.id, line.unitPrice) })),
      );
      await ledger.postDocument(priced);
      saved();
      showToast({
        variant: 'success',
        title: copy(
          current.type === 'OPENING_BALANCE' ? 'Opening balance posted.' : 'Receipt posted.',
        ),
      });
      onClose();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (current: StockDocument) => {
    setBusy(true);
    try {
      await ledger.deleteDocument(current);
      saved();
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setConfirmDelete(false);
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const dateLabel =
    doc?.type === 'OPENING_BALANCE'
      ? 'Balance date'
      : doc?.type === 'ADJUSTMENT'
        ? 'Date'
        : 'Received on';
  return (
    <>
      <DDialog
        open={Boolean(documentId)}
        onClose={onClose}
        size="xl"
        title={
          <RecordDialogTitle
            title={complete ? copy('Complete price') : doc ? copy(DOCUMENT_LABEL[doc.type]) : ''}
          >
            {doc ? (
              <>
                <span className="font-mono text-sm text-[var(--color-text-muted)]">
                  {doc.number}
                </span>
                <DocStatus value={doc.status} />
              </>
            ) : null}
          </RecordDialogTitle>
        }
        footer={
          complete && doc ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DButton
                variant="ghost"
                className="mr-auto text-[var(--color-danger)]"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                {copy('Delete draft')}
              </DButton>
              <DButton variant="secondary" onClick={onClose} disabled={busy}>
                {copy('Cancel')}
              </DButton>
              <DButton disabled={!allPriced} loading={busy} onClick={() => void post(doc)}>
                {copy(doc.type === 'OPENING_BALANCE' ? 'Post opening balance' : 'Post receipt')}
              </DButton>
            </div>
          ) : undefined
        }
      >
        {doc ? (
          <div className="space-y-4">
            {complete ? (
              <DInfoNote variant="info">
                {copy(
                  'Fill in the price from the supplier note, then post. Stock increases when you post.',
                )}
              </DInfoNote>
            ) : null}
            <RecordPanel>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <RecordInfoTile
                  label={copy('Recorded by')}
                  value={doc.createdBy.display}
                  hint={formatDateTime(doc.createdAt)}
                />
                <RecordInfoTile label={copy('Location')} value={doc.sellingLocationName} />
                <RecordInfoTile
                  label={copy(dateLabel)}
                  value={doc.documentDate ? formatDateOnly(doc.documentDate) : null}
                />
              </div>
            </RecordPanel>
            <RecordPanel padded={false}>
              <RecordPanelHeader title={copy('Items')} count={lines.length} />
              <RecordPanelBody>
                <ul className="space-y-3">
                  {lines.map((line) => {
                    const price = priceOf(line.id, line.unitPrice);
                    const perBase = costPerBaseUnitPreview(price, line.quantity, line.baseQuantity);
                    return (
                      <li
                        key={line.id}
                        className={`grid grid-cols-1 items-start gap-3 rounded-xl border border-[var(--color-border)] p-3 ${canReadCost ? 'sm:grid-cols-[minmax(0,1fr)_10rem_14rem]' : 'sm:grid-cols-[minmax(0,1fr)_10rem]'}`}
                      >
                        <Stacked main={line.itemName} sub={line.variantName ?? undefined} />
                        <RecordInfoTile
                          label={copy('Quantity')}
                          value={quantityText(line.quantity, line.unitName, locale)}
                          hint={
                            line.factorToBase === '1' && !line.measuredBaseQuantity
                              ? undefined
                              : quantityText(
                                  line.baseQuantity,
                                  line.baseUnit,
                                  locale,
                                  line.approximate && !line.measuredBaseQuantity,
                                )
                          }
                        />
                        {canReadCost ? (
                          complete ? (
                            <DCurrencyInput
                              label={copy('Price per {unit}', { unit: line.unitName })}
                              value={price}
                              onValueChange={(value) =>
                                setPrices((current) => ({ ...current, [line.id]: value }))
                              }
                              hint={perBase ? `= ${money(perBase)} / ${line.baseUnit}` : undefined}
                              error={
                                isPositiveStockDecimal(price)
                                  ? undefined
                                  : copy('Fill in the price. Example: 85000')
                              }
                            />
                          ) : (
                            <RecordInfoTile
                              label={copy('Value')}
                              value={line.value ? money(line.value) : null}
                              hint={
                                line.unitCost
                                  ? `${money(line.unitCost)} / ${line.baseUnit}`
                                  : undefined
                              }
                            />
                          )
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                {doc.note ? (
                  <p className="mt-3 text-sm text-[var(--color-text-muted)]">{doc.note}</p>
                ) : null}
              </RecordPanelBody>
            </RecordPanel>
          </div>
        ) : null}
      </DDialog>
      <DConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => (doc ? void remove(doc) : undefined)}
        loading={busy}
        variant="danger"
        title={copy('Delete this draft receipt?')}
        message={copy('Stock does not change. {name} can record it again.', {
          name: doc?.createdBy.display ?? '',
        })}
        confirmLabel={copy('Delete draft')}
        cancelLabel={copy('Cancel')}
      />
    </>
  );
}
