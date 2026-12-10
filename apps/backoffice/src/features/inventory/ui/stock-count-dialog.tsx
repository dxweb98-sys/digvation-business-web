import {
  DButton,
  DConfirmDialog,
  DConnectionError,
  DDataTable,
  DDecimalInput,
  DDialog,
  DInfoNote,
  DSelect,
  DSkeleton,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { isSessionExpiredError, useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import {
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
} from '../../../shared/ui/record-dialog';
import type { StockProfile } from '../api/inventory-api';
import type { StockCount, StockCountLine } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { lineUnitOptions, quantityText, unitChoice } from '../model/stock-quantity';
import { isStockDecimal } from '../model/stock-units';
import { profileKey } from './document-lines';
import { countKeys, countScope } from './stock-counts-page';
import { stockKeys } from './stock-page';
import { DocStatus, itemLabel, Stacked, useStockScreen } from './stock-ui';

const negate = (value: string) =>
  value.startsWith('-') ? value.slice(1) : value === '0' ? value : `-${value}`;

/** Counted by: every person who entered a count, in line order. */
export function countersOf(lines: readonly StockCountLine[]) {
  return [...new Set(lines.flatMap((l) => (l.countedBy?.display ? [l.countedBy.display] : [])))];
}

/** 1 Hitung stok › 2 Periksa selisih › 3 Selesaikan (decision 26). */
function CountSteps({ step }: { step: 1 | 2 | 3 }) {
  const { copy } = useStockScreen();
  const steps = [copy('Count'), copy('Check the difference'), copy('Complete')];
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label={copy('Stock count')}>
      {steps.map((label, index) => {
        const number = index + 1;
        const current = number === step;
        const done = number < step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-current={current ? 'step' : undefined}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 font-medium ${
                current
                  ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                  : done
                    ? 'border-[var(--color-border)] text-[var(--color-text)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
              }`}
            >
              <span className="tabular-nums">{number}</span>
              {label}
            </span>
            {number < steps.length ? (
              <span aria-hidden="true" className="text-[var(--color-text-muted)]">
                ›
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Closes the count dialog; set by StockCountDialog for every step. */
const CountClose = createContext<() => void>(() => undefined);

/** The count dialog (Draft 9.2): full size over Hitung stok, steps inside, actions in the footer. */
function CountShell({
  count,
  step,
  actions,
  children,
}: {
  count: StockCount | undefined;
  step?: 1 | 2 | 3 | undefined;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { copy } = useStockScreen();
  const onClose = useContext(CountClose);
  return (
    <DDialog
      open
      onClose={onClose}
      size="full"
      title={
        <RecordDialogTitle title={`${copy('Stock count')} ${count?.number ?? ''}`.trim()}>
          {count ? <DocStatus value={count.status} /> : null}
        </RecordDialogTitle>
      }
      description={count ? `${count.sellingLocationName} · ${countScope(count, copy)}` : undefined}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {actions ?? (
            <DButton variant="secondary" onClick={onClose}>
              {copy('Close')}
            </DButton>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {step ? <CountSteps step={step} /> : null}
        {children}
      </div>
    </DDialog>
  );
}

/** One count entry: quantity and unit, saved when the field is left (C2). */
function CountEntry({
  count,
  line,
  profile,
  onSaved,
  onSaving,
}: {
  count: StockCount;
  line: StockCountLine;
  profile: StockProfile | undefined;
  onSaved: (next: StockCount) => void;
  onSaving: (change: number) => void;
}) {
  const { copy, ledger } = useStockScreen();
  const { showToast } = useToast();
  const options = profile ? lineUnitOptions(profile) : [];
  const initialUnit = line.unitId ? `unit:${line.unitId}` : `std:${line.unitName ?? line.baseUnit}`;
  const [quantity, setQuantity] = useState(line.enteredQuantity ?? '');
  const [unit, setUnit] = useState(initialUnit);
  const [invalid, setInvalid] = useState(false);
  const save = async (nextQuantity = quantity, nextUnit = unit) => {
    if (!isStockDecimal(nextQuantity)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (nextQuantity === line.enteredQuantity && nextUnit === initialUnit) return;
    onSaving(1);
    try {
      onSaved(
        await ledger.enterCounts(count, [
          { lineId: line.id, quantity: nextQuantity.trim(), ...unitChoice(nextUnit) },
        ]),
      );
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      showToast({ variant: 'danger', title: inventoryFailure(error, copy, line.baseUnit).message });
    } finally {
      onSaving(-1);
    }
  };
  return (
    <div className="grid w-72 grid-cols-[minmax(0,1fr)_8rem] items-start gap-2">
      <DDecimalInput
        value={quantity}
        scale={4}
        placeholder="0"
        aria-label={copy('Counted quantity')}
        error={invalid ? copy('Enter a valid quantity.') : undefined}
        onValueChange={setQuantity}
        onBlur={() => void save()}
      />
      <DSelect
        value={unit}
        clearable={false}
        aria-label={copy('Unit of measure')}
        options={(options.length ? options : [{ value: initialUnit, label: line.baseUnit }]).map(
          (o) => ({ value: o.value, label: o.label }),
        )}
        onValueChange={(value) => {
          if (value === null) return;
          setUnit(String(value));
          void save(quantity, String(value));
        }}
      />
    </div>
  );
}

/**
 * One stock count as a dialog over Hitung stok (Draft 9.2): counting (C2), review (C3), post
 * confirmation (C4), posted (C5).
 */
export function StockCountDialog({
  countId,
  onClose,
}: {
  countId: string | null;
  onClose: () => void;
}) {
  if (!countId) return null;
  return (
    <CountClose.Provider value={onClose}>
      <CountDialogBody countId={countId} onClose={onClose} />
    </CountClose.Provider>
  );
}

function CountDialogBody({ countId, onClose }: { countId: string; onClose: () => void }) {
  const [reviewStep, setReviewStep] = useState(false);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { session } = useBackofficeAuth();
  const screen = useStockScreen();
  const { copy, locale, ledger, inventory, can, canReadCost, money, formatDateTime, formatDate } =
    screen;
  const [confirm, setConfirm] = useState<'post' | 'cancel' | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [search, setSearch] = useState('');
  const reviewing = reviewStep && can('postStockCount');
  const count = useQuery({
    queryKey: [...countKeys.all, 'detail', countId],
    queryFn: () => ledger.getCount(countId),
  });
  const status = count.data?.status;
  const review = useQuery({
    queryKey: [...countKeys.all, 'review', countId],
    queryFn: () => ledger.reviewCount(countId),
    enabled: reviewing && status === 'COUNTING',
  });
  const lines = count.data?.lines ?? [];
  const profileIds = status === 'COUNTING' && !reviewing ? lines.map((l) => l.stockProfileId) : [];
  const profileResults = useQueries({
    queries: profileIds.map((id) => ({
      queryKey: profileKey(id),
      queryFn: () => inventory.getProfile(id),
      staleTime: 60_000,
    })),
  });
  const profiles = new Map(
    profileResults.flatMap((r, i) => (r.data ? [[profileIds[i]!, r.data] as const] : [])),
  );

  const refresh = (next?: StockCount) => {
    if (next) queryClient.setQueryData([...countKeys.all, 'detail', countId], next);
    void queryClient.invalidateQueries({ queryKey: countKeys.all });
  };
  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    const failure = inventoryFailure(error, copy, '');
    showToast({
      variant: failure.conflict ? 'warning' : 'danger',
      title: failure.conflict
        ? copy('This stock count was posted by someone else. Reload to see it.')
        : failure.message,
    });
    if (failure.conflict) refresh();
  };
  const run = async (action: () => Promise<StockCount>, toast: string, after?: () => void) => {
    setBusy(true);
    try {
      refresh(await action());
      void queryClient.invalidateQueries({ queryKey: stockKeys.all });
      showToast({ variant: 'success', title: copy(toast) });
      setConfirm(null);
      after?.();
    } catch (error) {
      setConfirm(null);
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  if (count.isError)
    return (
      <CountShell count={undefined}>
        <DConnectionError onRetry={() => void count.refetch()} isRetrying={count.isFetching} />
      </CountShell>
    );
  if (!count.data)
    return (
      <CountShell count={undefined}>
        <DSkeleton height={240} />
      </CountShell>
    );
  const current = count.data;

  const cancelAction =
    can('postStockCount') && (current.status === 'COUNTING' || current.status === 'DRAFT') ? (
      <DButton variant="secondary" onClick={() => setConfirm('cancel')}>
        {copy('Cancel stock count')}
      </DButton>
    ) : null;
  const dialogs = (
    <>
      <DConfirmDialog
        open={confirm === 'post'}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          void run(
            () => ledger.postCount(current),
            'Stock count posted.',
            () => setReviewStep(false),
          )
        }
        loading={busy}
        variant="primary"
        title={copy('Post stock count {number}?', { number: current.number })}
        message={copy(
          'Differences are recorded as stock movements and periodic usage is calculated. A posted stock count cannot be changed. You are posting a count made by {name}.',
          { name: countersOf(lines).join(', ') || (current.createdBy.display ?? '') },
        )}
        confirmLabel={copy('Post stock count')}
        cancelLabel={copy('Cancel')}
      />
      <DConfirmDialog
        open={confirm === 'cancel'}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          void run(() => ledger.cancelCount(current), 'Stock count cancelled.', onClose)
        }
        loading={busy}
        variant="danger"
        title={copy('Cancel stock count {number}?', { number: current.number })}
        message={copy('Counted quantities are discarded and no stock changes.')}
        confirmLabel={copy('Cancel stock count')}
        cancelLabel={copy('Cancel')}
      />
    </>
  );

  // ---- Counting (C2): blind, system quantities never shown ----
  if ((current.status === 'COUNTING' || current.status === 'DRAFT') && !reviewing) {
    const term = search.trim().toLowerCase();
    const rows = term ? lines.filter((l) => itemLabel(l).toLowerCase().includes(term)) : lines;
    const counting = current.status === 'COUNTING' && can('countStock');
    const columns: TableColumn<StockCountLine>[] = [
      {
        key: 'item',
        label: copy('Item'),
        render: (l) => <span className="font-medium">{itemLabel(l)}</span>,
      },
      {
        key: 'counted',
        label: copy('Counted quantity'),
        render: (l) =>
          counting ? (
            <CountEntry
              count={current}
              line={l}
              profile={profiles.get(l.stockProfileId)}
              onSaved={refresh}
              onSaving={(change) => setPendingSaves((current) => current + change)}
            />
          ) : l.enteredQuantity ? (
            quantityText(l.enteredQuantity, l.unitName ?? l.baseUnit, locale)
          ) : (
            '—'
          ),
      },
      {
        key: 'time',
        label: copy('Counted at'),
        render: (l) =>
          l.countedAt ? (
            <span className="whitespace-nowrap">{formatDateTime(l.countedAt)}</span>
          ) : (
            <span className="text-[var(--color-text-muted)]">{copy('Not counted yet')}</span>
          ),
      },
      { key: 'by', label: copy('Counted by'), render: (l) => l.countedBy?.display ?? '—' },
    ];
    const finish = () => {
      showToast({
        variant: 'success',
        title: copy(
          can('postStockCount')
            ? 'Counting finished. Review the difference before posting.'
            : 'Progress saved.',
        ),
      });
      if (can('postStockCount')) setReviewStep(true);
      else onClose();
    };
    return (
      <CountShell
        count={current}
        step={1}
        actions={
          <>
            {cancelAction}
            {counting || (current.status === 'COUNTING' && can('postStockCount')) ? (
              <DButton
                disabled={pendingSaves > 0}
                leftIcon={<ClipboardCheck className="size-4" />}
                onClick={finish}
              >
                {copy('Finish counting')}
              </DButton>
            ) : null}
          </>
        }
      >
        <DInfoNote variant="info" title={copy('System quantities are hidden while counting')}>
          {copy(
            'Selling continues. Each item is compared with its balance at the time it was counted, so a sale after counting does not create a false difference.',
          )}
        </DInfoNote>
        <DInfoNote variant="warning">
          {copy('Items without opening stock are not counted. Fill in their opening stock first.')}
        </DInfoNote>
        <DDataTable
          columns={columns}
          data={rows}
          rowKey="id"
          searchable
          searchPlaceholder={copy('Search item...')}
          searchValue={search}
          onSearchChange={setSearch}
          emptyMessage={copy('No matching items found.')}
        />
        <p className="text-xs text-[var(--color-text-muted)]">
          {copy('{counted} of {total} items counted. Saved automatically.', {
            counted: current.countedCount,
            total: current.lineCount,
          })}
        </p>
        {dialogs}
      </CountShell>
    );
  }

  // ---- Review (C3), posted (C5), cancelled ----
  const shown = current.status === 'COUNTING' ? review.data : current;
  if (current.status === 'COUNTING' && !shown)
    return (
      <CountShell count={current} step={2}>
        {review.isError ? (
          <DConnectionError onRetry={() => void review.refetch()} isRetrying={review.isFetching} />
        ) : (
          <DSkeleton height={240} />
        )}
      </CountShell>
    );
  const shownLines = shown?.lines ?? [];
  const posted = current.status === 'POSTED';
  const periodic = shownLines.filter((l) => l.periodic);
  const perTransaction = shownLines.filter((l) => !l.periodic && l.countedQuantity !== null);
  const differences = shownLines.filter(
    (l) =>
      l.varianceQuantity && l.varianceQuantity !== '0' && !/^-?0(\.0+)?$/.test(l.varianceQuantity),
  ).length;
  const signed = (value: string, unit: string) => {
    const zero = /^-?0(\.0+)?$/.test(value);
    return `${zero ? '' : value.startsWith('-') ? '−' : '+'}${quantityText(value.replace(/^-/, ''), unit, locale)}`;
  };
  const columns: TableColumn<StockCountLine>[] = [
    {
      key: 'item',
      label: copy('Item'),
      render: (l) => <span className="font-medium">{itemLabel(l)}</span>,
    },
    {
      key: 'time',
      label: copy('Counted at'),
      render: (l) => (
        <span className="whitespace-nowrap">{l.countedAt ? formatDateTime(l.countedAt) : '—'}</span>
      ),
    },
    {
      key: 'system',
      label: copy('System at count time'),
      align: 'right',
      render: (l) => (
        <span className="tabular-nums">
          {l.systemQuantity ? quantityText(l.systemQuantity, l.baseUnit, locale) : '—'}
        </span>
      ),
    },
    {
      key: 'counted',
      label: copy('Counted'),
      align: 'right',
      render: (l) => (
        <span className="tabular-nums">
          {l.countedQuantity ? quantityText(l.countedQuantity, l.baseUnit, locale) : '—'}
        </span>
      ),
    },
    {
      key: 'variance',
      label: copy('Difference'),
      align: 'right',
      render: (l) =>
        l.varianceQuantity ? (
          <span
            className={`font-semibold tabular-nums ${/^-?0(\.0+)?$/.test(l.varianceQuantity) ? '' : l.varianceQuantity.startsWith('-') ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}
          >
            {signed(l.varianceQuantity, l.baseUnit)}
          </span>
        ) : (
          '—'
        ),
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Difference value'),
            align: 'right' as const,
            render: (l: StockCountLine) =>
              l.varianceValue ? (
                <span className="tabular-nums">{money(l.varianceValue)}</span>
              ) : (
                '—'
              ),
          },
        ]
      : []),
  ];
  const counters = countersOf(shownLines).join(', ') || (current.createdBy.display ?? '');
  return (
    <CountShell
      count={current}
      step={posted ? 3 : current.status === 'COUNTING' ? 2 : undefined}
      actions={
        current.status === 'COUNTING' && can('postStockCount') ? (
          <>
            {can('countStock') ? (
              <DButton variant="secondary" onClick={() => setReviewStep(false)}>
                {copy('Back to counting')}
              </DButton>
            ) : null}
            <DButton
              leftIcon={<CheckCircle2 className="size-4" />}
              onClick={() => setConfirm('post')}
            >
              {copy('Post stock count')}
            </DButton>
          </>
        ) : null
      }
    >
      <div
        className={`grid grid-cols-2 gap-3 ${canReadCost ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
      >
        <RecordInfoTile label={copy('Counted by')} value={counters} />
        <RecordInfoTile
          label={posted ? copy('Posted by') : copy('Will be posted by')}
          value={posted ? current.postedBy?.display : session?.identity.displayName}
          hint={posted && current.postedAt ? formatDateTime(current.postedAt) : undefined}
        />
        <RecordInfoTile
          label={copy('Items with a difference')}
          value={String(differences)}
          tone={differences ? 'warning' : undefined}
        />
        {canReadCost && shown?.varianceValue !== undefined ? (
          <RecordInfoTile
            label={copy('Total difference value')}
            value={shown.varianceValue ? money(shown.varianceValue) : null}
            tone={shown.varianceValue?.startsWith('-') ? 'danger' : undefined}
          />
        ) : null}
      </div>
      {posted ? (
        <DInfoNote variant="success" title={copy('Posted')}>
          {copy(
            'Differences were recorded as Count variance movements. A posted stock count cannot be changed.',
          )}
        </DInfoNote>
      ) : null}
      <RecordPanel padded={false}>
        <RecordPanelHeader title={copy('Per transaction items')} count={perTransaction.length} />
        <DDataTable
          columns={columns}
          data={perTransaction}
          rowKey="id"
          emptyMessage={copy('No item counted.')}
        />
      </RecordPanel>
      {periodic.length ? (
        <RecordPanel padded={false}>
          <RecordPanelHeader title={copy('Periodic items')} count={periodic.length} />
          <RecordPanelBody className="space-y-3">
            <p className="text-xs leading-5 text-[var(--color-text-muted)]">
              {copy(
                'Usage for the period = opening + received − counted. It is recorded as Periodic usage when you post.',
              )}
            </p>
            {periodic.map((l) => {
              const p = l.periodic!;
              const usage = l.varianceQuantity ? negate(l.varianceQuantity) : null;
              const usageValue = l.varianceValue ? negate(l.varianceValue) : null;
              return (
                <div
                  key={l.id}
                  className="grid gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-5"
                >
                  <Stacked
                    main={itemLabel(l)}
                    sub={
                      p.since
                        ? copy('Since {date}', {
                            date: formatDate(new Date(p.since), { dateStyle: 'medium' }),
                          })
                        : undefined
                    }
                  />
                  <RecordInfoTile
                    label={copy('Opening')}
                    value={quantityText(p.opening, l.baseUnit, locale)}
                  />
                  <RecordInfoTile
                    label={copy('Received')}
                    value={quantityText(p.received, l.baseUnit, locale)}
                  />
                  <RecordInfoTile
                    label={copy('Counted')}
                    value={
                      l.countedQuantity ? quantityText(l.countedQuantity, l.baseUnit, locale) : null
                    }
                  />
                  <RecordInfoTile
                    label={copy('Usage')}
                    value={usage ? quantityText(usage, l.baseUnit, locale) : null}
                    hint={canReadCost && usageValue ? money(usageValue) : undefined}
                  />
                </div>
              );
            })}
          </RecordPanelBody>
        </RecordPanel>
      ) : null}
      {dialogs}
    </CountShell>
  );
}
