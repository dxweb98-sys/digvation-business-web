import {
  DAccordion,
  DAccordionItem,
  DBadge,
  DButton,
  DCheckbox,
  DConfirmDialog,
  DConnectionError,
  DDataTable,
  DDecimalInput,
  DDialog,
  DDropdown,
  DLoadingIndicator,
  DSelect,
  type TableColumn,
  useToast,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, MoreHorizontal, Package } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type {
  AdjustmentReview,
  AdjustmentReviewLine,
  StockDocument,
  StockDocumentLine,
} from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import {
  adjustmentLineInput,
  adjustmentUnit,
  draftOfLine,
  idempotencyKeys,
  projectedStock,
} from '../model/stock-adjustment';
import { baseQuantityPreview, quantityText } from '../model/stock-quantity';
import {
  AdjustmentHead,
  CostPriceNotice,
  AdjustmentLinesTable,
  Notice,
  useLongDate,
  WIDE_DIALOG,
  reviewKey,
  useRefreshStock,
} from './adjustment-document-parts';
import { useReasonText } from './adjustment-items';
import { useLineProfileState } from './document-lines';
import { CalculationRow } from './stock-lines';
import { useStockScreen } from './stock-ui';

/** The checked lines of one review. A changed document or stock gives a new token and drops them. */
export interface Acknowledgment {
  token: string;
  lineIds: string[];
}

/** The review the user was last shown. Anything newer has to be loaded by them first. */
interface Seen {
  version: number;
  /** `null` until the first review arrives; empty once it is known to be out of date. */
  token: string | null;
  quantities: ReadonlyMap<string, string>;
}

/** The two are read separately: only the same version with the same lines may be posted. */
function matches(doc: StockDocument, review: AdjustmentReview) {
  const ids = new Set(review.lines.map((line) => line.lineId));
  const lines = doc.lines ?? [];
  return (
    review.documentId === doc.id &&
    review.version === doc.version &&
    review.lines.length === lines.length &&
    lines.every((line) => ids.has(line.id))
  );
}

/** Review, check the lines that need it, then confirm the posting. */
export function AdjustmentReviewStep({
  doc,
  docState,
  acknowledgment,
  onAcknowledge,
  onEdit,
  onClose,
  reload,
}: {
  doc: StockDocument;
  docState: { isFetching: boolean; isError: boolean };
  acknowledgment: Acknowledgment | null;
  onAcknowledge: (acknowledgment: Acknowledgment | null) => void;
  onEdit: () => void;
  onClose: () => void;
  reload: () => Promise<{ data?: StockDocument | undefined; isError: boolean }>;
}) {
  const { copy, ledger, locale } = useStockScreen();
  const { showToast } = useToast();
  const refresh = useRefreshStock();
  const [selection, setSelection] = useState<string[] | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [seen, setSeen] = useState<Seen>(() => ({
    version: doc.version,
    token: null,
    quantities: new Map(),
  }));
  const retried = useRef(false);
  // The check dialog replaces this one, so focus has to be handed back to its button by hand.
  const backFromCheck = useRef(false);
  useEffect(() => {
    if (selection || !backFromCheck.current) return;
    // After the new dialog has taken focus for itself.
    const frame = requestAnimationFrame(() => {
      backFromCheck.current = false;
      document.querySelector<HTMLElement>('[data-check-trigger]')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [selection]);
  const [busy, setBusy] = useState(false);
  const [keyFor] = useState(idempotencyKeys);
  const query = useQuery({
    queryKey: reviewKey(doc.id),
    queryFn: () => ledger.reviewAdjustment(doc.id),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const review = query.data;
  const lines = doc.lines ?? [];
  const fetching = query.isFetching || docState.isFetching;
  const failed = query.isError || docState.isError;
  const consistent = !!review && matches(doc, review);
  const outdated =
    consistent &&
    (review.version !== seen.version || (seen.token !== null && review.reviewToken !== seen.token));
  const reloadBoth = () => Promise.all([query.refetch(), reload()]);
  const quantitiesOf = (next: AdjustmentReview) =>
    new Map(next.lines.map((line) => [line.lineId, line.currentQuantity]));

  const settled = !fetching && !failed;
  const dropChoices = () => {
    setSelection(null);
    setChanging(null);
    setRemoving(null);
    setConfirming(false);
  };

  // State follows what was read, during render, so nothing outdated is ever painted.
  if (settled && consistent && !outdated && seen.token === null)
    setSeen({
      version: seen.version,
      token: review.reviewToken,
      quantities: quantitiesOf(review),
    });
  // Once outdated it stays so until the user reloads, even if the earlier content returns.
  if (settled && outdated && seen.token !== '') {
    setSeen({ ...seen, token: '' });
    dropChoices();
  }
  if (settled && review && !consistent && (selection || changing || removing || confirming))
    dropChoices();

  useEffect(() => {
    if (!review || fetching || failed) return;
    if (consistent) retried.current = false;
    // One silent re-read settles two requests that simply crossed each other.
    else if (!retried.current) {
      retried.current = true;
      void Promise.all([query.refetch(), reload()]);
    }
  }, [review, fetching, failed, consistent, query, reload]);

  if (!review || failed || !consistent) {
    const problem = failed
      ? 'Could not refresh this adjustment.'
      : review
        ? 'The document and its review do not match.'
        : null;
    return (
      <DDialog
        open
        onClose={onClose}
        size="xl"
        className={WIDE_DIALOG}
        title={copy('Review adjustment')}
        footer={
          review && !fetching ? (
            <div className="flex w-full justify-end">
              <DButton onClick={() => void reloadBoth()}>{copy('Reload')}</DButton>
            </div>
          ) : undefined
        }
      >
        {fetching || !problem ? (
          <DLoadingIndicator />
        ) : review ? (
          <Notice variant="danger" title={copy(problem)}>
            {copy('Reload and check the latest result before confirming.')}
          </Notice>
        ) : (
          <DConnectionError
            title={copy('Could not load stock documents.')}
            message={inventoryFailure(query.error, copy, '').message}
            onRetry={() => void reloadBoth()}
            isRetrying={fetching}
          />
        )}
      </DDialog>
    );
  }

  const reviewed = new Map(review.lines.map((line) => [line.lineId, line]));
  const required = lines.filter((line) => reviewed.get(line.id)!.requiresAcknowledgment);
  const checked =
    !outdated && acknowledgment?.token === review.reviewToken ? acknowledgment.lineIds : [];
  const pending = required.filter((line) => !checked.includes(line.id));
  const blockers = review.lines.some((line) => line.blockers.length);
  const moved = outdated
    ? lines.find((line) => {
        const before = seen.quantities.get(line.id);
        return before !== undefined && before !== reviewed.get(line.id)!.currentQuantity;
      })
    : undefined;

  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return null;
    const failure = inventoryFailure(error, copy, '');
    showToast({ variant: 'danger', title: failure.message });
    return failure;
  };

  /** Reads both again first, so the confirmation is only asked about current content. */
  const askToPost = async () => {
    setBusy(true);
    const [next, detail] = await reloadBoth();
    setBusy(false);
    if (
      !next.isError &&
      !detail.isError &&
      next.data &&
      detail.data &&
      matches(detail.data, next.data) &&
      next.data.version === review.version &&
      next.data.reviewToken === review.reviewToken
    )
      setConfirming(true);
  };

  const post = async () => {
    setBusy(true);
    try {
      await ledger.postAdjustment(
        review,
        required.map((line) => line.id).filter((id) => checked.includes(id)),
      );
      showToast({ variant: 'success', title: copy('Adjustment posted.') });
      onClose();
      void refresh();
    } catch (error) {
      setConfirming(false);
      const failure = fail(error);
      if (!failure) return;
      if (['STOCK_ADJUSTMENT_REVIEW_STALE', 'VERSION_CONFLICT'].includes(failure.code))
        setSeen({ ...seen, token: '' });
      await reloadBoth();
    } finally {
      setBusy(false);
    }
  };

  const saveLines = async (next: StockDocumentLine[], drafts = next.map(draftOfLine)) => {
    setBusy(true);
    const input = { lines: drafts.map((draft) => adjustmentLineInput(draft, new Map())) };
    try {
      const next = await ledger.updateAdjustment(doc, input, keyFor([doc.version, input]));
      // The user's own change needs no second reading, only the version it produced.
      setSeen({ version: next.version, token: null, quantities: new Map() });
      await refresh();
      setChanging(null);
      setRemoving(null);
      setSelection(null);
      showToast({ variant: 'success', title: copy('Changes saved.') });
    } catch (error) {
      setRemoving(null);
      const failure = fail(error);
      if (!failure) return;
      // Someone else's version is now current: what was on screen is no longer offered.
      if (failure.code === 'VERSION_CONFLICT') {
        setSeen({ ...seen, token: '' });
        dropChoices();
        onAcknowledge(null);
      }
      await reloadBoth();
    } finally {
      setBusy(false);
    }
  };

  const resizing = lines.find((line) => line.id === changing);
  if (resizing)
    return (
      <QuantityDialog
        doc={doc}
        line={resizing}
        review={reviewed.get(resizing.id)!}
        busy={busy}
        onClose={() => setChanging(null)}
        onSave={(quantity, unit) =>
          void saveLines(
            lines,
            lines.map((line) =>
              line.id === resizing.id
                ? { ...draftOfLine(line), quantity, unit }
                : draftOfLine(line),
            ),
          )
        }
      />
    );

  const removed = lines.find((line) => line.id === removing);
  if (removed)
    return (
      <DConfirmDialog
        open
        onClose={() => setRemoving(null)}
        onConfirm={() => void saveLines(lines.filter((line) => line.id !== removed.id))}
        loading={busy}
        variant="danger"
        title={copy('Remove the item from the adjustment?')}
        message={copy(
          removed.direction === 'IN'
            ? 'The addition of {quantity} for {name} is removed from {number}. Stock does not change.'
            : 'The reduction of {quantity} for {name} is removed from {number}. Stock does not change.',
          {
            quantity: quantityText(removed.baseQuantity, removed.baseUnit, locale),
            name: removed.itemName,
            number: doc.number,
          },
        )}
        confirmLabel={copy('Remove item')}
        cancelLabel={copy('Cancel')}
      />
    );

  if (selection && required.length)
    return (
      <CheckDialog
        doc={doc}
        lines={required}
        reviewed={reviewed}
        selection={selection}
        saved={checked}
        onSelect={setSelection}
        onBack={() => {
          backFromCheck.current = true;
          setSelection(null);
        }}
        onSave={() => {
          backFromCheck.current = true;
          onAcknowledge({ token: review.reviewToken, lineIds: selection });
          setSelection(null);
        }}
        onChange={setChanging}
        // A document keeps at least one item.
        onRemove={lines.length > 1 ? setRemoving : undefined}
        onClose={onClose}
      />
    );

  const namesWith = (blocker: AdjustmentReviewLine['blockers'][number]) =>
    lines
      .filter((line) => reviewed.get(line.id)?.blockers.includes(blocker))
      .map((line) => line.itemName)
      .join(', ');
  if (confirming && !outdated)
    return (
      <DDialog
        open
        onClose={() => setConfirming(false)}
        size="xl"
        className={WIDE_DIALOG}
        title={copy('Confirm posting')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <DButton variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
              {copy('Back')}
            </DButton>
            <DButton loading={busy || fetching} onClick={() => void post()}>
              {copy('Confirm posting')}
            </DButton>
          </div>
        }
      >
        <div className="space-y-4">
          <AdjustmentHead doc={doc} />
          <Notice variant="info" title={copy('Post this adjustment?')}>
            {copy('Stock changes for every item. A posted document cannot be changed.')}
          </Notice>
          <AdjustmentLinesTable
            lines={lines}
            beforeLabel={copy('Current stock')}
            figures={(line) => ({
              before: reviewed.get(line.id)!.currentQuantity,
              after: reviewed.get(line.id)!.projectedQuantity,
            })}
          />
        </div>
      </DDialog>
    );

  const openingWaiting = lines.flatMap((line) => {
    const opening = reviewed.get(line.id)?.openingBalance;
    return opening?.status === 'WAITING_FOR_PRICE'
      ? [{ name: line.itemName, number: opening.documentNumber }]
      : [];
  });

  // Items with a waiting opening balance are explained by that document, not by a second notice.
  const unpricedNames = lines
    .filter(
      (line) =>
        reviewed.get(line.id)?.blockers.includes('VALUATION_MISSING') &&
        reviewed.get(line.id)?.openingBalance?.status !== 'WAITING_FOR_PRICE',
    )
    .map((line) => line.itemName)
    .join(', ');

  return (
    <>
      <DDialog
        open
        onClose={onClose}
        size="xl"
        className={WIDE_DIALOG}
        title={copy(outdated ? 'Review the adjustment again' : 'Review adjustment')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <DButton
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (outdated) onAcknowledge(null);
                onEdit();
              }}
            >
              {copy('Edit')}
            </DButton>
            {outdated ? (
              <DButton
                disabled={fetching}
                onClick={() => {
                  onAcknowledge(null);
                  setSeen({
                    version: review.version,
                    token: review.reviewToken,
                    quantities: quantitiesOf(review),
                  });
                }}
              >
                {copy('Reload')}
              </DButton>
            ) : (
              <DButton
                disabled={busy || fetching || blockers || pending.length > 0}
                onClick={() => void askToPost()}
              >
                {copy(required.length ? 'Confirm' : 'Continue')}
              </DButton>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          <AdjustmentHead doc={doc} />
          {outdated ? (
            <Notice
              variant="danger"
              title={
                moved
                  ? copy('Stock of {name} changed from {from} to {to}.', {
                      name: moved.itemName,
                      from: quantityText(seen.quantities.get(moved.id)!, moved.baseUnit, locale),
                      to: quantityText(
                        reviewed.get(moved.id)!.currentQuantity,
                        moved.baseUnit,
                        locale,
                      ),
                    })
                  : copy('This adjustment changed since you last saw it.')
              }
            >
              {copy('Reload and check the latest result before confirming.')}
            </Notice>
          ) : null}
          {namesWith('NOT_TRACKED') ? (
            <Notice
              variant="danger"
              title={copy('{name} is no longer tracked.', { name: namesWith('NOT_TRACKED') })}
            >
              {copy('Remove this item before continuing.')}
            </Notice>
          ) : null}
          {namesWith('INSUFFICIENT_STOCK') ? (
            <Notice
              variant="danger"
              title={copy('Not enough stock of {name}.', {
                name: namesWith('INSUFFICIENT_STOCK'),
              })}
            >
              {copy('Change the quantity or remove the item before continuing.')}
            </Notice>
          ) : null}
          {openingWaiting.length ? (
            <CostPriceNotice
              names={openingWaiting.map((opening) => opening.name).join(', ')}
              openingDocuments={openingWaiting.map((opening) => opening.number)}
            />
          ) : null}
          {unpricedNames ? <CostPriceNotice names={unpricedNames} /> : null}
          {!outdated && !blockers && !required.length ? (
            <Notice variant="info" title={copy('Check the quantities before posting.')}>
              {copy('No stock has changed yet.')}
            </Notice>
          ) : null}
          <AdjustmentLinesTable
            lines={lines}
            beforeLabel={copy('Current stock')}
            figures={(line) => {
              const found = reviewed.get(line.id)!;
              const problem = found.blockers.includes('NOT_TRACKED')
                ? { text: copy('Not tracked'), tone: 'danger' as const }
                : found.blockers.includes('VALUATION_MISSING')
                  ? { text: copy('Waiting for price'), tone: 'warning' as const }
                  : found.blockers.includes('INSUFFICIENT_STOCK')
                    ? { text: copy('Insufficient stock'), tone: 'danger' as const }
                    : undefined;
              return {
                before: found.currentQuantity,
                after: found.projectedQuantity,
                problem,
              };
            }}
            check={
              required.length
                ? (line) =>
                    reviewed.get(line.id)!.requiresAcknowledgment ? (
                      <DBadge
                        variant={checked.includes(line.id) ? 'success' : 'warning'}
                        className="whitespace-nowrap"
                      >
                        <Dot />
                        {copy(checked.includes(line.id) ? 'Checked' : 'Needs a check')}
                      </DBadge>
                    ) : null
                : undefined
            }
            headerActions={
              required.length ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      {copy('{count} items', { count: lines.length })}
                    </p>
                    {pending.length ? (
                      <DBadge variant="warning">
                        {copy('{count} need a check', { count: pending.length })}
                      </DBadge>
                    ) : null}
                  </div>
                  <DButton
                    variant="outline"
                    className="border-[var(--color-brand)]/30 bg-[color-mix(in_srgb,var(--color-brand)_8%,transparent)] text-[var(--color-brand)]"
                    data-check-trigger
                    leftIcon={<ClipboardCheck className="size-4" aria-hidden />}
                    disabled={busy || fetching || outdated}
                    onClick={() => setSelection(checked)}
                  >
                    {copy(pending.length ? 'Check items' : 'Check again')}
                  </DButton>
                </>
              ) : undefined
            }
          />
        </div>
      </DDialog>
    </>
  );
}

function Dot() {
  return <span aria-hidden className="mr-1.5 inline-block size-1.5 rounded-full bg-current" />;
}

function CheckDialog({
  doc,
  lines,
  reviewed,
  selection,
  saved,
  onSelect,
  onBack,
  onSave,
  onChange,
  onRemove,
  onClose,
}: {
  doc: StockDocument;
  lines: StockDocumentLine[];
  reviewed: ReadonlyMap<string, AdjustmentReviewLine>;
  selection: string[];
  saved: string[];
  onSelect: (lineIds: string[]) => void;
  onBack: () => void;
  onSave: () => void;
  onChange: (lineId: string) => void;
  onRemove: ((lineId: string) => void) | undefined;
  onClose: () => void;
}) {
  const { copy, locale } = useStockScreen();
  const sourcesOf = useSources();
  const longDate = useLongDate();
  const sources = (line: StockDocumentLine) => sourcesOf(reviewed.get(line.id)!);
  const unchanged =
    selection.length === saved.length && selection.every((id) => saved.includes(id));
  const checkbox = (line: StockDocumentLine) => (
    <DCheckbox
      className="[&>span]:rounded-full"
      aria-label={copy('Checked: {name}', { name: line.itemName })}
      checked={selection.includes(line.id)}
      onChange={(event) =>
        onSelect(
          event.target.checked ? [...selection, line.id] : selection.filter((id) => id !== line.id),
        )
      }
    />
  );
  const remaining = lines.filter((line) => !selection.includes(line.id)).length;
  const chip = (short: boolean) =>
    remaining ? (
      <DBadge variant="warning" className="whitespace-nowrap">
        <Dot />
        {copy(short ? '{count} remaining' : '{count} items remaining', { count: remaining })}
      </DBadge>
    ) : (
      <DBadge variant="success" className="whitespace-nowrap">
        <Dot />
        {copy('{count} checked', { count: lines.length })}
      </DBadge>
    );
  const actionsOf = (line: StockDocumentLine) => [
    { label: copy('Change quantity'), danger: false, run: () => onChange(line.id) },
    ...(onRemove
      ? [{ label: copy('Remove item'), danger: true, run: () => onRemove(line.id) }]
      : []),
  ];
  const signed = (line: StockDocumentLine) => (
    <DBadge
      variant={line.direction === 'IN' ? 'success' : 'danger'}
      className="whitespace-nowrap tabular-nums"
    >
      {line.direction === 'IN' ? '+' : '−'}
      {quantityText(line.baseQuantity, line.baseUnit, locale)}
    </DBadge>
  );
  const columns: TableColumn<StockDocumentLine>[] = [
    {
      key: 'id',
      label: copy('Checked'),
      render: checkbox,
    },
    {
      key: 'itemName',
      label: copy('Item'),
      render: (line) => (
        <div className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">
          <span className="block font-medium text-[var(--color-text)]">{line.itemName}</span>
          <span className="block text-xs text-[var(--color-text-muted)]">
            {[line.itemCode, line.variantName].filter(Boolean).join(' · ')}
          </span>
        </div>
      ),
    },
    { key: 'baseQuantity', label: copy('Adjustment'), render: signed },
    {
      key: 'stockProfileId',
      label: copy('Source document'),
      render: (line) => (
        <div className="space-y-2">
          {sources(line).map((source) => (
            <div key={source.key}>
              <span className="block font-medium text-[var(--color-text)]">{source.title}</span>
              <span className="block text-xs text-[var(--color-text-muted)]">
                {source.date ? longDate(source.date) : ''}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'quantity',
      label: copy('Recorded quantity'),
      render: (line) => (
        <div className="space-y-2 tabular-nums">
          {sources(line).map((source) => (
            <div key={source.key}>
              <span className="block whitespace-nowrap">
                {quantityText(source.quantity, line.baseUnit, locale)}
              </span>
              <span className="block text-xs text-[var(--color-text-muted)]">
                {source.variance === null
                  ? ' '
                  : copy(source.used ? 'Used {quantity}' : 'Variance {quantity}', {
                      quantity: quantityText(source.variance, line.baseUnit, locale),
                    })}
              </span>
            </div>
          ))}
        </div>
      ),
    },
  ];
  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      className={WIDE_DIALOG}
      title={copy('Check adjustment items')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-sm font-semibold text-[var(--color-text)]" role="status">
            {copy('{checked} of {count} items checked', {
              checked: lines.length - remaining,
              count: lines.length,
            })}
          </p>
          <DButton variant="outline" onClick={onBack}>
            {copy('Back')}
          </DButton>
          <DButton disabled={unchanged} onClick={onSave}>
            {copy('Save check')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <AdjustmentHead doc={doc} />
        <div className="adjustment-check-desktop flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[var(--color-text)]">
            {copy(
              'Tick if the quantity is not recorded yet. If it is, change the quantity or remove the item.',
            )}
          </p>
          {chip(false)}
        </div>
        <div className="adjustment-items adjustment-check-table">
          <DDataTable
            columns={columns}
            data={lines}
            rowKey="id"
            headerActions={
              <div
                data-adjustment-header
                className="adjustment-check-tablet w-full flex-wrap items-center justify-between gap-3"
              >
                <p className="text-sm text-[var(--color-text)]">
                  {copy('Tick if the adjustment is not yet included in the source document.')}
                </p>
                {chip(true)}
              </div>
            }
            actions={actionsOf(lines[0]!).map((action, index) => ({
              label: action.label,
              ...(action.danger ? { variant: 'danger' as const } : {}),
              onClick: (line: StockDocumentLine) => actionsOf(line)[index]!.run(),
            }))}
          />
        </div>
        <div className="adjustment-check-phone rounded-2xl border border-[var(--color-border)]">
          <div className="space-y-2 border-b border-[var(--color-border)] p-4">
            <p className="text-sm text-[var(--color-text)]">
              {copy('Tick if the quantity is not recorded yet.')}
            </p>
            {chip(true)}
          </div>
          <ul className="divide-y divide-[var(--color-border)]">
            {lines.map((line) => (
              <li key={line.id} className="flex items-start gap-3 p-4">
                <span className="pt-0.5">{checkbox(line)}</span>
                <div className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      {line.itemName}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {[line.itemCode, line.variantName].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {signed(line)}
                  {sources(line).map((source) => (
                    <div
                      key={source.key}
                      className="flex justify-between gap-3 border-t border-[var(--color-border)] pt-2 text-sm"
                    >
                      <span>
                        <span className="block font-medium text-[var(--color-text)]">
                          {source.title}
                        </span>
                        <span className="block text-xs text-[var(--color-text-muted)]">
                          {source.date ? longDate(source.date) : ''}
                        </span>
                      </span>
                      <span className="text-right font-semibold whitespace-nowrap tabular-nums">
                        {quantityText(source.quantity, line.baseUnit, locale)}
                        {source.variance === null ? null : (
                          <span className="block text-xs font-normal text-[var(--color-text-muted)]">
                            {copy(source.used ? 'Used {quantity}' : 'Variance {quantity}', {
                              quantity: quantityText(source.variance, line.baseUnit, locale),
                            })}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <DDropdown
                  trigger={() => (
                    <DButton
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={copy('Actions for {name}', { name: line.itemName })}
                    >
                      <MoreHorizontal className="size-4" aria-hidden />
                    </DButton>
                  )}
                >
                  {actionsOf(line).map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      className={`block min-h-11 w-full px-4 text-left text-sm ${action.danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'}`}
                      onClick={action.run}
                    >
                      {action.label}
                    </button>
                  ))}
                </DDropdown>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </DDialog>
  );
}

/** The opening balance and stock counts a line has to be compared with. */
function useSources() {
  const { copy } = useStockScreen();
  return (found: AdjustmentReviewLine) => [
    ...(found.openingBalance?.status === 'POSTED'
      ? [
          {
            key: found.openingBalance.documentNumber,
            title: `${copy('Opening balance')} · ${found.openingBalance.documentNumber}`,
            date: found.openingBalance.postedAt,
            quantity: found.openingBalance.quantity,
            variance: null,
            used: false,
          },
        ]
      : []),
    ...found.stockCounts.map((count) => ({
      key: count.countId,
      title: `${copy('Stock count')} · ${count.countNumber}`,
      date: count.postedAt,
      quantity: count.countedQuantity,
      used: count.movementType === 'PERIODIC_CONSUMPTION',
      // Usage is shown as a positive amount, as on the stock count itself.
      variance:
        count.movementType === 'PERIODIC_CONSUMPTION'
          ? count.varianceQuantity.replace(/^-/, '')
          : count.varianceQuantity,
    })),
  ];
}

/** "Ubah jumlah": the item and its source stay, only the quantity and unit change. */
function QuantityDialog({
  doc,
  line,
  review,
  busy,
  onClose,
  onSave,
}: {
  doc: StockDocument;
  line: StockDocumentLine;
  review: AdjustmentReviewLine;
  busy: boolean;
  onClose: () => void;
  onSave: (quantity: string, unit: string) => void;
}) {
  const { copy, locale, inventory } = useStockScreen();
  const reasonText = useReasonText();
  const sourcesOf = useSources();
  const longDate = useLongDate();
  const [draft, setDraft] = useState(() => draftOfLine(line));
  const { profiles, failed } = useLineProfileState(inventory, [line]);
  const { option, options } = adjustmentUnit(draft, profiles);
  const base = baseQuantityPreview(draft.quantity, option);
  const amount = (value: string) => quantityText(value, line.baseUnit, locale);
  const after =
    base && /[1-9]/.test(base)
      ? projectedStock(review.currentQuantity, base, line.direction!)
      : null;
  const short = line.direction === 'OUT' && !!after?.startsWith('-');
  return (
    <DDialog
      open
      onClose={onClose}
      size="md"
      title={copy('Change adjustment quantity')}
      description={`${doc.number} · ${doc.sellingLocationName}`}
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <DButton variant="outline" disabled={busy} onClick={onClose}>
            {copy('Cancel')}
          </DButton>
          <DButton
            disabled={!after || short || !option || failed}
            loading={busy}
            onClick={() => onSave(draft.quantity, option!.value)}
          >
            {copy('Save changes')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--color-border)] p-4">
          <p className="font-semibold text-[var(--color-text)]">{line.itemName}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {[
              line.itemCode,
              line.variantName,
              copy(line.direction === 'IN' ? 'Add' : 'Reduce'),
              reasonText(line.reason),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {sourcesOf(review).map((source) => (
            <div
              key={source.key}
              className="mt-3 flex justify-between gap-3 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]"
            >
              <span>
                {[source.title, source.date ? longDate(source.date) : '']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <span className="text-sm font-semibold whitespace-nowrap text-[var(--color-text)] tabular-nums">
                {amount(source.quantity)}
              </span>
            </div>
          ))}
        </div>
        {failed ? <Notice variant="danger">{copy('Cannot load items')}</Notice> : null}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <DDecimalInput
            label={copy('Quantity')}
            scale={4}
            value={draft.quantity}
            error={after ? undefined : copy('Quantity must be greater than zero.')}
            onValueChange={(quantity) => setDraft({ ...draft, quantity })}
          />
          <DSelect
            containerClassName="min-w-0"
            label={copy('Unit of measure')}
            clearable={false}
            disabled={!options.length}
            options={options.map((o) => ({ value: o.value, label: o.label }))}
            value={option?.value ?? null}
            onValueChange={(v) => setDraft({ ...draft, unit: String(v) })}
          />
        </div>
        <DAccordion variant="separated" defaultValue={['details']}>
          <DAccordionItem
            className="rounded-xl [&>button]:h-11 [&>button]:leading-5 [&>button]:text-[var(--color-text)]"
            value="details"
            disabled={!base}
            title={copy('Adjustment details')}
          >
            {base ? (
              <div className="space-y-3 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] pt-3 leading-5 text-[var(--color-text)] [&>div:not(:last-child)]:pb-3">
                <CalculationRow
                  icon={Package}
                  title={copy(line.direction === 'OUT' ? 'Quantity reduced' : 'Quantity added')}
                  formula={copy('Previously {quantity}', {
                    quantity: amount(line.baseQuantity),
                  })}
                  result={amount(base)}
                />
                <CalculationRow
                  icon={Package}
                  title={copy('Current stock')}
                  formula={copy('Before the adjustment')}
                  result={amount(review.currentQuantity)}
                />
              </div>
            ) : null}
          </DAccordionItem>
        </DAccordion>
        <div
          role="status"
          className="grid min-h-16 items-center rounded-[var(--radius-control)] bg-[var(--color-surface-muted)] px-4 py-2.5"
        >
          <CalculationRow
            subtotal
            icon={Package}
            title={copy(short ? 'Insufficient stock' : 'Stock after adjustment')}
            formula={
              base
                ? `${amount(review.currentQuantity)} ${line.direction === 'IN' ? '+' : '−'} ${amount(base)}`
                : copy('Complete the item details')
            }
            result={
              short
                ? copy('Short {quantity}', { quantity: amount(after!.slice(1)) })
                : after
                  ? amount(after)
                  : '0'
            }
            highlight={!!after}
            danger={short}
          />
        </div>
      </div>
    </DDialog>
  );
}
