import {
  DInput,
  DButton,
  DConfirmDialog,
  DCurrencyInput,
  DDatePicker,
  DDialog,
  DInfoNote,
  DSelect,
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
import type { StockDocument, StockRow } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { costPerBaseUnitPreview } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import {
  emptyLine,
  lineInputs,
  linesComplete,
  useLineProfileState,
  type LineDraft,
} from './document-lines';
import { OrderLinesTable } from './order-lines-table';
import { escapeHtml, printPage, printTable } from './print-page';
import { StockLines } from './stock-lines';
import { stockKeys } from './stock-page';
import { SupplierPicker } from './supplier-picker';
import { useItemCreate } from './use-item-create';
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
  showHint = true,
  location,
  date,
  dateLabel,
  onLocation,
  onDate,
}: {
  showHint?: boolean;
  location: string;
  date: string;
  dateLabel: string;
  onLocation: (id: string) => void;
  onDate: (date: string) => void;
}) {
  const { copy, locations, locationName, businessTimezone } = useStockScreen();
  return (
    <>
      <DDatePicker
        label={dateLabel}
        clearable={false}
        value={date}
        maxDate={businessToday(businessTimezone)}
        hint={
          showHint
            ? copy('For the record only. Stock changes when the document is posted.')
            : undefined
        }
        onChange={onDate}
      />
      {locations.length === 1 ? (
        <DInput label={copy('Location')} value={locationName(location)} readOnly />
      ) : (
        <DSelect
          label={copy('Location')}
          clearable={false}
          value={location}
          options={locations.map((l) => ({ value: l.id, label: locationName(l.id) }))}
          onValueChange={(value) => (value === null ? undefined : onLocation(String(value)))}
        />
      )}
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
  const [lines, setLines] = useState<LineDraft[]>([]);
  const initialDraft = () =>
    initialRow
      ? {
          ...emptyLine(),
          catalogItemId: initialRow.catalogItemId,
          stockProfileId: initialRow.stockProfileId,
          quantity: initialQuantity ?? '',
          unit: `std:${initialRow.baseUnit}`,
        }
      : null;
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
  const [draft, setDraft] = useState<LineDraft | null>(initialDraft);
  const itemCreate = useItemCreate(location, stock.data?.items);
  const { profiles, failed: profileFailed } = useLineProfileState(
    inventory,
    draft ? [...lines, draft] : lines,
  );
  const blocked =
    saving ||
    stock.isError ||
    profileFailed ||
    !!draft ||
    !location ||
    !date ||
    !linesComplete(lines, canReadCost) ||
    lines.some(
      (l) =>
        !profiles.has(l.stockProfileId!) ||
        !items.some((r) => r.stockProfileId === l.stockProfileId),
    );

  const [saveError, setSaveError] = useState('');
  const save = async () => {
    setSaveError('');
    if (blocked) return;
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
      setSaveError(failure.message || copy('Could not save. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DDialog
        open={open}
        closeOnEscape={!draft && !itemCreate.creating}
        closeOnOverlay={!draft && !itemCreate.creating}
        onClose={onClose}
        size="xl"
        className={opening ? 'w-full! max-w-[720px]!' : 'w-full! max-w-[640px]!'}
        title={<RecordDialogTitle title={copy(opening ? 'Opening balance' : 'Receive stock')} />}
        description={copy(
          opening
            ? 'Record the stock you had before using Inventory. Recorded once per item.'
            : 'Record goods received from a supplier. Stock increases when the document is posted.',
        )}
        footer={
          <RecordDialogFooter
            outlineCancel
            onClose={onClose}
            onSave={() => void save()}
            saving={saving}
            disabled={blocked}
            saveLabel={
              canReadCost
                ? copy(opening ? 'Save opening balance' : 'Save receipt')
                : copy('Save as waiting for price')
            }
          />
        }
      >
        <div className="space-y-3 sm:px-1">
          {opening && onImport ? (
            <DButton variant="outline" onClick={onImport}>
              {copy('Import')}
            </DButton>
          ) : null}
          {opening ? null : (
            <SupplierPicker value={supplierId} onChange={setSupplierId} enabled={open} />
          )}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <LocationAndDate
              showHint={false}
              location={location}
              date={date}
              dateLabel={copy(opening ? 'Balance date' : 'Received on')}
              onLocation={(id) => {
                setLocation(id);
                setLines([]);
              }}
              onDate={setDate}
            />
          </div>
          {saveError && (
            <p className="text-sm text-[var(--color-danger)]" role="alert">
              {saveError}
            </p>
          )}
          <StockLines
            busy={saving}
            draft={draft}
            setDraft={setDraft}
            loading={stock.isLoading}
            failed={stock.isError || profileFailed}
            lines={lines}
            items={items}
            profiles={profiles}
            priced={canReadCost}
            opening={opening}
            single={!!initialRow}
            onCreate={initialRow ? undefined : itemCreate.create}
            creating={itemCreate.creating}
            onChange={(next) => {
              setSaveError('');
              setLines(next);
            }}
          />
          {canReadCost || !opening ? (
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              {copy(
                opening
                  ? 'Opening balance cost becomes the starting average cost of the item. Units can be chosen as packed.'
                  : 'Select Add item to record the quantity and packaging unit.',
              )}
            </p>
          ) : null}
          {canReadCost ? null : (
            <DInfoNote variant="info">
              {copy(
                'You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.',
              )}
            </DInfoNote>
          )}
        </div>
      </DDialog>
      {itemCreate.dialog}
    </>
  );
}

/** Adjustment with a reason (D4); a shortfall is shown on the quantity of its line (decision 6). */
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
        closeOnEscape={!confirmDelete}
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
                  'Stock increases only after the price is entered and the document is posted.',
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
