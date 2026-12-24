import {
  DButton,
  DConfirmDialog,
  DCurrencyInput,
  DDatePicker,
  DDialog,
  DInfoNote,
  DSelect,
  DTabs,
  DTabsList,
  DTabsTrigger,
  DTextarea,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, FileText, MapPin, Printer } from 'lucide-react';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
} from '../../../shared/ui/record-dialog';
import type { StockAdjustmentReason, StockDocument, StockRow } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { costPerBaseUnitPreview, inInLineUnitText } from '../model/stock-quantity';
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
import { OrderLinesTable } from './order-lines-table';
import { escapeHtml, printPage, printTable } from './print-page';
import { stockKeys } from './stock-page';
import { SupplierPicker } from './supplier-picker';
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
  const [supplierId, setSupplierId] = useState<string | null>(null);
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
        ...(supplierId ? { supplierId } : {}),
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
      description={copy(
        opening
          ? 'Record the stock you had before using Inventory. Recorded once per item.'
          : 'Record goods received from a supplier. Stock increases when you save.',
      )}
      footer={
        <RecordDialogFooter
          outlineCancel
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
        <div className="grid gap-4 sm:grid-cols-3">
          {opening ? null : (
            <SupplierPicker value={supplierId} onChange={setSupplierId} enabled={open} />
          )}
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
        <DocumentLines
          lines={lines}
          items={items}
          profiles={profiles}
          priced={canReadCost}
          measured={!opening}
          onChange={setLines}
        />
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(
            opening
              ? 'Opening balance cost becomes the starting average cost of the item. Units can be chosen as packed.'
              : 'Receipts are recorded manually and do not use a purchase order. Units can be chosen as agreed on the document.',
          )}
        </p>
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
export function AdjustmentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const screen = useStockScreen();
  const { copy, locale, ledger, inventory, businessTimezone } = screen;
  const { showToast } = useToast();
  const saved = useDocumentSaved();
  const [location, setLocation] = useState(screen.locationId);
  const [date, setDate] = useState(() => businessToday(businessTimezone));
  const [direction, setDirection] = useState<'IN' | 'OUT'>('IN');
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
        sellingLocationId: location,
        documentDate: date,
        direction,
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
      size="xl"
      title={<RecordDialogTitle title={copy('Stock adjustment')} />}
      description={copy('Add or remove stock without a price. The value follows the current cost.')}
      footer={
        <RecordDialogFooter
          outlineCancel
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          disabled={!linesComplete(lines, false)}
          saveLabel={copy('Post adjustment')}
        />
      }
    >
      <div className="space-y-4">
        <DTabs
          defaultValue="IN"
          value={direction}
          onValueChange={(value) => setDirection(value as 'IN' | 'OUT')}
        >
          <DTabsList>
            <DTabsTrigger value="IN">{copy('Add')}</DTabsTrigger>
            <DTabsTrigger value="OUT">{copy('Reduce')}</DTabsTrigger>
          </DTabsList>
        </DTabs>
        <div className="grid gap-4 sm:grid-cols-3">
          <DSelect
            label={copy('Reason')}
            value={reason}
            searchable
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
        </div>
        <DocumentLines
          lines={lines}
          items={stock.data?.items ?? []}
          profiles={profiles}
          priced={false}
          showStock
          onChange={setLines}
        />
        <DTextarea
          label={copy('Note')}
          value={note}
          maxLength={500}
          onChange={setNote}
          placeholder={copy('For example: Tube leaked when opened')}
        />
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(
            'Added stock is valued at the current average cost, so the cost does not change. A reduction cannot take stock below zero.',
          )}
        </p>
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
  onCompletePrice,
}: {
  documentId: string | null;
  mode: 'complete' | 'view';
  onClose: () => void;
  /** Offered in the read-only view of a document still waiting for price. */
  onCompletePrice?: (() => void) | undefined;
}) {
  const { copy, ledger, canReadCost, money, formatDateTime, formatDateOnly } = useStockScreen();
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

  const printDocument = (current: StockDocument) =>
    printPage(
      `${current.number} \u00b7 ${copy(DOCUMENT_LABEL[current.type])}`,
      `<h1>${escapeHtml(`${current.number} \u00b7 ${copy(DOCUMENT_LABEL[current.type])}`)}</h1>
       <p>${escapeHtml(`${current.sellingLocationName} \u00b7 ${current.documentDate ? formatDateOnly(current.documentDate) : ''}`)}</p>
       ${printTable(
         [
           { label: copy('Item') },
           { label: copy('Quantity'), numeric: true },
           { label: copy('Unit of measure') },
           ...(canReadCost ? [{ label: copy('Total'), numeric: true }] : []),
         ],
         (current.lines ?? []).map((line) => [
           [line.itemName, line.variantName].filter(Boolean).join(' \u00b7 '),
           line.quantity,
           line.unitName,
           ...(canReadCost ? [line.value ? money(line.value) : '\u2014'] : []),
         ]),
       )}`,
    );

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
            title={
              doc
                ? `${doc.number} \u00b7 ${complete ? copy('Complete price') : copy(DOCUMENT_LABEL[doc.type])}`
                : ''
            }
          >
            {doc ? <DocStatus value={doc.status === 'POSTED' ? 'SAVED' : doc.status} /> : null}
          </RecordDialogTitle>
        }
        description={
          doc
            ? [
                copy('Recorded by {name}, {date}.', {
                  name: doc.createdBy.display ?? '',
                  date: formatDateTime(doc.createdAt),
                }),
                doc.status === 'WAITING_FOR_PRICE' ? copy('Price not filled in yet.') : '',
              ]
                .filter(Boolean)
                .join(' ')
            : undefined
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
              <DButton variant="outline" onClick={onClose} disabled={busy}>
                {copy('Cancel')}
              </DButton>
              <DButton disabled={!allPriced} loading={busy} onClick={() => void post(doc)}>
                {copy(doc.type === 'OPENING_BALANCE' ? 'Post opening balance' : 'Post receipt')}
              </DButton>
            </div>
          ) : doc ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DButton variant="outline" onClick={onClose}>
                {copy('Close')}
              </DButton>
              {doc.status === 'WAITING_FOR_PRICE' && onCompletePrice ? (
                <DButton onClick={onCompletePrice}>{copy('Complete price')}</DButton>
              ) : null}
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
            <div className="grid grid-cols-2 gap-4">
              <RecordInfoTile
                summary
                icon={<CalendarDays className="size-4" aria-hidden="true" />}
                label={copy(dateLabel)}
                value={doc.documentDate ? formatDateOnly(doc.documentDate) : null}
              />
              {doc.type === 'RECEIPT' ? (
                <RecordInfoTile
                  summary
                  icon={<Building2 className="size-4" aria-hidden="true" />}
                  label={copy('Supplier')}
                  value={doc.supplier?.name ?? null}
                />
              ) : null}
              {doc.purchaseOrder ? (
                <RecordInfoTile
                  summary
                  icon={<FileText className="size-4" aria-hidden="true" />}
                  label={copy('Purchase order')}
                  value={doc.purchaseOrder.number}
                />
              ) : null}
              <RecordInfoTile
                summary
                icon={<MapPin className="size-4" aria-hidden="true" />}
                label={copy('Location')}
                value={doc.sellingLocationName}
              />
            </div>
            <OrderLinesTable
              caption={copy('Items')}
              toolbar={
                <DButton
                  variant="secondary"
                  leftIcon={<Printer className="size-4" aria-hidden="true" />}
                  onClick={() => printDocument(doc)}
                >
                  {copy('Print document')}
                </DButton>
              }
              columns={[
                { key: 'item', label: copy('Item') },
                { key: 'qty', label: copy('Quantity') },
                { key: 'unit', label: copy('Unit of measure') },
                ...(canReadCost
                  ? [
                      { key: 'price', label: copy('Cost price') },
                      { key: 'total', label: copy('Total') },
                    ]
                  : []),
              ]}
              rows={lines.map((line) => {
                const price = priceOf(line.id, line.unitPrice);
                const perBase = costPerBaseUnitPreview(price, line.quantity, line.baseQuantity);
                return {
                  key: line.id,
                  cells: [
                    <Stacked key="item" main={line.itemName} sub={line.variantName ?? undefined} />,
                    line.quantity,
                    line.unitName,
                    ...(canReadCost
                      ? [
                          complete ? (
                            <DCurrencyInput
                              key="price"
                              aria-label={copy('Price per {unit}', { unit: line.unitName })}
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
                          ) : line.unitPrice ? (
                            money(line.unitPrice)
                          ) : (
                            '\u2014'
                          ),
                          line.value ? money(line.value) : copy('Not filled in'),
                        ]
                      : []),
                  ],
                };
              })}
            />
            {canReadCost ? (
              <p className="text-right text-sm font-semibold">
                {doc.value
                  ? copy('Total {total}', { total: money(doc.value) })
                  : copy('Total not calculated')}
              </p>
            ) : null}
            {doc.note ? <p className="text-sm text-[var(--color-text-muted)]">{doc.note}</p> : null}
            {doc.status === 'WAITING_FOR_PRICE' && !complete ? (
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                {copy(
                  'Stock has increased. Value and cost are calculated once the price is filled in.',
                )}
              </p>
            ) : null}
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
