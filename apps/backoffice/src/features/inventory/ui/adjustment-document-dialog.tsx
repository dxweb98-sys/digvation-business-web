import {
  DButton,
  DConfirmDialog,
  DConnectionError,
  DDialog,
  DLoadingIndicator,
  DTextarea,
  useToast,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Printer, Wallet } from 'lucide-react';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { StockDocument, StockRow } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import {
  adjustmentLineInput,
  type AdjustmentDraft,
  draftOfLine,
  idempotencyKeys,
} from '../model/stock-adjustment';
import { quantityText } from '../model/stock-quantity';
import { linesWithFailure } from './adjustment-dialog';
import {
  AdjustmentHead,
  CostPriceNotice,
  AdjustmentLinesTable,
  useRefreshStock,
  Notice,
  WIDE_DIALOG,
} from './adjustment-document-parts';
import { AdjustmentItems } from './adjustment-items';
import { type Acknowledgment, AdjustmentReviewStep } from './adjustment-review';
import { useLineProfileState } from './document-lines';
import { escapeHtml, printPage, printTable } from './print-page';
import { documentKeys } from './stock-document-dialogs';
import { CalculationRow } from './stock-lines';
import { stockKeys } from './stock-page';
import { useStockScreen } from './stock-ui';

/** Stok › Riwayat: one adjustment — its detail, its editing, and its confirmation. */
export function AdjustmentDocumentDialog({
  documentId,
  onClose,
}: {
  documentId: string;
  onClose: () => void;
}) {
  const { copy, ledger } = useStockScreen();
  const [view, setView] = useState<'detail' | 'edit' | 'review'>('detail');
  const [saved, setSaved] = useState(false);
  const [acknowledgment, setAcknowledgment] = useState<Acknowledgment | null>(null);
  const query = useQuery({
    queryKey: [...documentKeys.all, 'detail', documentId],
    queryFn: () => ledger.getDocument(documentId),
  });
  const doc = query.data;

  if (!doc)
    return (
      <DDialog
        open
        onClose={onClose}
        size="xl"
        className={WIDE_DIALOG}
        title={copy('Adjustment detail')}
      >
        {query.isError ? (
          <DConnectionError
            title={copy('Could not load stock documents.')}
            message={inventoryFailure(query.error, copy, '').message}
            onRetry={() => void query.refetch()}
            isRetrying={query.isFetching}
          />
        ) : (
          <DLoadingIndicator />
        )}
      </DDialog>
    );

  // A document posted meanwhile has nothing left to edit or confirm.
  const step = doc.status === 'POSTED' ? 'detail' : view;
  if (step === 'edit')
    return (
      <AdjustmentEdit
        doc={doc}
        onClose={onClose}
        onBack={() => setView('detail')}
        onSaved={() => {
          setSaved(true);
          setView('detail');
        }}
        reload={() => query.refetch()}
      />
    );
  if (step === 'review')
    return (
      <AdjustmentReviewStep
        doc={doc}
        docState={query}
        acknowledgment={acknowledgment}
        onAcknowledge={setAcknowledgment}
        onEdit={() => setView('edit')}
        onClose={onClose}
        reload={() => query.refetch()}
      />
    );
  return (
    <AdjustmentDetail
      doc={doc}
      saved={saved}
      onClose={onClose}
      onEdit={() => setView('edit')}
      onConfirm={() => setView('review')}
    />
  );
}

function AdjustmentDetail({
  doc,
  saved,
  onClose,
  onEdit,
  onConfirm,
}: {
  doc: StockDocument;
  saved: boolean;
  onClose: () => void;
  onEdit: () => void;
  onConfirm: () => void;
}) {
  const { copy, ledger, can, canReadCost, money, locale, formatDateOnly } = useStockScreen();
  const { showToast } = useToast();
  const refresh = useRefreshStock();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const lines = doc.lines ?? [];
  const posted = doc.status === 'POSTED';
  const ready = doc.confirmationState === 'READY';
  const unpriced = lines.filter((l) => l.direction === 'IN' && l.hasValuation === false);
  const mayAdjust = can('adjustStock');
  // Only the review knows which of these items have an opening balance waiting for its price.
  const openings = useQuery({
    queryKey: [...documentKeys.all, 'waiting-openings', doc.id, doc.version],
    queryFn: () => ledger.reviewAdjustment(doc.id),
    enabled: mayAdjust && !posted && !ready && unpriced.length > 0,
  });
  const waitingOpenings = unpriced.flatMap((line) => {
    const found = openings.data?.lines.find((l) => l.lineId === line.id)?.openingBalance;
    return found?.status === 'WAITING_FOR_PRICE' ? [found.documentNumber] : [];
  });

  const remove = async () => {
    setBusy(true);
    try {
      await ledger.deleteAdjustment(doc);
      showToast({ variant: 'success', title: copy('Document deleted.') });
      onClose();
      void refresh();
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      showToast({ variant: 'danger', title: inventoryFailure(error, copy, '').message });
      setConfirmDelete(false);
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const print = () =>
    printPage(
      `${doc.number} · ${copy('Adjustment')}`,
      `<h1>${escapeHtml(`${doc.number} · ${copy('Adjustment')}`)}</h1>
       <p>${escapeHtml(`${doc.sellingLocationName} · ${doc.documentDate ? formatDateOnly(doc.documentDate) : ''}`)}</p>
       ${printTable(
         [{ label: copy('Item') }, { label: copy('Adjustment'), numeric: true }],
         lines.map((line) => [
           [line.itemName, line.variantName].filter(Boolean).join(' · '),
           `${line.direction === 'IN' ? '+' : '−'}${quantityText(line.baseQuantity, line.baseUnit, locale)}`,
         ]),
       )}`,
    );

  const value = canReadCost && posted ? doc.value : null;
  return (
    <>
      <DDialog
        open
        onClose={onClose}
        closeOnEscape={!confirmDelete}
        size="xl"
        className={WIDE_DIALOG}
        title={copy('Adjustment detail')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <DButton variant="outline" onClick={onClose}>
              {copy('Close')}
            </DButton>
            {posted ? (
              <DButton
                variant="secondary"
                leftIcon={<Printer className="size-4" aria-hidden />}
                onClick={print}
              >
                {copy('Print document')}
              </DButton>
            ) : mayAdjust ? (
              <>
                <DButton variant="danger" onClick={() => setConfirmDelete(true)}>
                  {copy('Delete')}
                </DButton>
                <DButton variant={ready ? 'secondary' : 'primary'} onClick={onEdit}>
                  {copy('Edit')}
                </DButton>
                {ready ? <DButton onClick={onConfirm}>{copy('Confirm')}</DButton> : null}
              </>
            ) : null}
          </div>
        }
      >
        <div className="space-y-4">
          <AdjustmentHead doc={doc} />
          {posted ? null : ready ? (
            <Notice
              variant="info"
              title={copy(
                saved
                  ? 'Changes saved. Stock has not changed.'
                  : 'Cost price available. Stock has not changed.',
              )}
            >
              {copy(
                mayAdjust
                  ? 'Check the stock before confirming.'
                  : 'A user with the stock adjustment permission can confirm this document.',
              )}
            </Notice>
          ) : (
            <CostPriceNotice
              saved={saved}
              names={unpriced.map((l) => l.itemName).join(', ')}
              openingDocuments={[...new Set(waitingOpenings)]}
              others={waitingOpenings.length < unpriced.length}
            />
          )}
          <AdjustmentLinesTable
            lines={lines}
            beforeLabel={copy(posted ? 'Stock before' : 'Current stock')}
            figures={(line) => ({
              before: line.stockBefore ?? '0',
              after: line.stockAfter ?? '0',
              problem:
                !posted && line.direction === 'IN' && line.hasValuation === false
                  ? { text: copy('Waiting for price'), tone: 'warning' as const }
                  : undefined,
            })}
          />
          {value ? (
            <div className="rounded-[var(--radius-control)] bg-[var(--color-surface-muted)] px-4 py-3">
              <CalculationRow
                subtotal
                icon={Wallet}
                title={copy('Net adjustment value')}
                formula={`${copy('{count} items', { count: lines.length })} · ${copy('Already posted')}`}
                result={`${Number(value) > 0 ? '+' : ''}${money(value)}`}
                highlight
                danger={value.startsWith('-')}
              />
            </div>
          ) : null}
        </div>
      </DDialog>
      <DConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
        loading={busy}
        variant="danger"
        title={copy('Delete document {number}?', { number: doc.number })}
        message={copy('All items are removed. Stock does not change.')}
        confirmLabel={copy('Delete document')}
        cancelLabel={copy('Cancel')}
      />
    </>
  );
}

function AdjustmentEdit({
  doc,
  onClose,
  onBack,
  onSaved,
  reload,
}: {
  doc: StockDocument;
  onClose: () => void;
  onBack: () => void;
  onSaved: () => void;
  reload: () => unknown;
}) {
  const { copy, ledger, inventory, locale } = useStockScreen();
  const { showToast } = useToast();
  const refresh = useRefreshStock();
  // The version being edited: a newer one is never overwritten silently.
  const [base, setBase] = useState(doc);
  const [note, setNote] = useState(doc.note ?? '');
  const [lines, setLines] = useState<AdjustmentDraft[]>(() => (doc.lines ?? []).map(draftOfLine));
  const [draft, setDraft] = useState<AdjustmentDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; conflict: boolean } | null>(null);
  const [leaving, setLeaving] = useState<'back' | 'close' | null>(null);
  const [askingRemoval, setAskingRemoval] = useState(false);
  const [keyFor] = useState(idempotencyKeys);

  const stock = useQuery({
    queryKey: stockKeys.list(base.sellingLocationId),
    queryFn: () => ledger.listStock(base.sellingLocationId),
  });
  const listed = stock.data?.items ?? [];
  // A saved item the stock list no longer offers still shows its name.
  const items: StockRow[] = [
    ...listed,
    ...(base.lines ?? [])
      .filter((l) => !listed.some((r) => r.stockProfileId === l.stockProfileId))
      .map((l) => ({
        stockProfileId: l.stockProfileId,
        catalogItemId: l.catalogItemId,
        catalogVariantId: l.catalogVariantId,
        itemName: l.itemName,
        itemCode: l.itemCode,
        variantName: l.variantName,
        categoryName: l.categoryName,
        baseUnit: l.baseUnit,
        trackingMethod: l.trackingMethod,
        sellingLocationId: base.sellingLocationId,
        quantity: l.stockBefore ?? '0',
        minimumStock: null,
        state: 'IN_STOCK' as const,
        openingBalanceStatus: 'NONE' as const,
        packaging: [],
      })),
  ];
  const { profiles, failed: profileFailed } = useLineProfileState(
    inventory,
    draft ? [...lines, draft] : lines,
  );
  const failed = stock.isError || profileFailed;
  const blocked =
    saving ||
    failed ||
    !!draft ||
    !lines.length ||
    !!error?.conflict ||
    lines.some((l) => !profiles.has(l.stockProfileId!));

  const dirty =
    note !== (base.note ?? '') ||
    JSON.stringify(lines.map((l) => ({ ...l, error: undefined }))) !==
      JSON.stringify((base.lines ?? []).map(draftOfLine));
  const leave = (to: 'back' | 'close') => {
    if (dirty) setLeaving(to);
    else if (to === 'back') onBack();
    else onClose();
  };

  const save = async () => {
    if (blocked) return;
    setError(null);
    setSaving(true);
    const input = {
      note: note.trim(),
      lines: lines.map((line) => adjustmentLineInput(line, profiles)),
    };
    try {
      await ledger.updateAdjustment(base, input, keyFor([base.version, input]));
      await refresh();
      showToast({ variant: 'success', title: copy('Changes saved.') });
      onSaved();
    } catch (failure) {
      if (isSessionExpiredError(failure)) return;
      const known = inventoryFailure(failure, copy, '');
      if (known.code === 'ADJUSTMENT_BELOW_ZERO') {
        const named = (known.details?.lines ?? []) as {
          stockProfileId: string;
          available: string;
        }[];
        setLines(
          linesWithFailure(lines, known, (line) =>
            copy('Current stock is only {quantity}. Reduce the quantity.', {
              quantity: quantityText(
                named.find((n) => n.stockProfileId === line.stockProfileId)?.available ?? '0',
                items.find((r) => r.stockProfileId === line.stockProfileId)?.baseUnit ?? '',
                locale,
              ),
            }),
          ),
        );
        void stock.refetch();
      } else {
        setLines(linesWithFailure(lines, known, () => known.message));
      }
      const conflict = [
        'VERSION_CONFLICT',
        'STOCK_DOCUMENT_POSTED',
        'STOCK_DOCUMENT_NOT_FOUND',
      ].includes(known.code);
      setError({ message: known.message, conflict });
    } finally {
      setSaving(false);
    }
  };

  const reloadDocument = async () => {
    const result = (await reload()) as { data?: StockDocument };
    const next = result.data;
    if (!next) return;
    setBase(next);
    setNote(next.note ?? '');
    setLines((next.lines ?? []).map(draftOfLine));
    setError(null);
  };

  return (
    <>
      <DDialog
        open
        onClose={() => leave('close')}
        closeOnEscape={!draft && !leaving && !askingRemoval}
        closeOnOverlay={false}
        size="xl"
        className={WIDE_DIALOG}
        title={copy('Edit adjustment')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <DButton variant="outline" disabled={saving} onClick={() => leave('back')}>
              {copy('Cancel')}
            </DButton>
            <DButton disabled={blocked} loading={saving} onClick={() => void save()}>
              {copy('Save changes')}
            </DButton>
          </div>
        }
      >
        <div className="space-y-4">
          <AdjustmentHead doc={base} note={false} />
          {error ? (
            <Notice variant="danger" title={copy('Could not save the adjustment')}>
              <p>{error.message}</p>
              {error.conflict ? (
                <DButton variant="outline" className="mt-2" onClick={() => void reloadDocument()}>
                  {copy('Reload')}
                </DButton>
              ) : null}
            </Notice>
          ) : null}
          <DTextarea
            label={copy('Note (optional)')}
            placeholder={copy('Add an adjustment note')}
            maxLength={500}
            rows={1}
            value={note}
            onChange={setNote}
          />
          <Notice variant="warning" title={copy('Save to update the document.')}>
            {copy('Stock changes only after the posting is confirmed.')}
          </Notice>
          <AdjustmentItems
            onAsking={setAskingRemoval}
            confirmRemove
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
      <DConfirmDialog
        open={Boolean(leaving)}
        onClose={() => setLeaving(null)}
        onConfirm={() => (leaving === 'close' ? onClose() : onBack())}
        variant="danger"
        title={copy('Discard changes?')}
        message={copy('The last saved content stays. Stock does not change.')}
        confirmLabel={copy('Discard changes')}
        cancelLabel={copy('Keep editing')}
      />
    </>
  );
}
