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
import { CalendarDays, Layers, MapPin, Printer, Wallet } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { RecordDialogTitle, RecordInfoTile } from '../../../shared/ui/record-dialog';
import type { StockProfile } from '../api/inventory-api';
import type { StockCount, StockCountLine } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import { lineUnitOptions, quantityText, unitChoice } from '../model/stock-quantity';
import { formatQuantity, isStockDecimal } from '../model/stock-units';
import { profileKey } from './document-lines';
import { escapeHtml, printPage, printTable } from './print-page';
import { countKeys, countScope } from './stock-counts-page';
import { stockKeys } from './stock-page';
import { CountStatus, itemLabel, Stacked, useStockScreen } from './stock-ui';

const negate = (value: string) =>
  value.startsWith('-') ? value.slice(1) : value === '0' ? value : `-${value}`;

/** Counted by: every person who entered a count, in line order. */
export function countersOf(lines: readonly StockCountLine[]) {
  return [...new Set(lines.flatMap((l) => (l.countedBy?.display ? [l.countedBy.display] : [])))];
}

/** Closes the count dialog; set by StockCountDialog for every step. */
const CountClose = createContext<() => void>(() => undefined);

/** The count dialog (Draft 9.2): full size over Hitung stok, steps inside, actions in the footer. */
function CountShell({
  count,
  description,
  actions,
  children,
}: {
  count: StockCount | undefined;
  description?: string | undefined;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { copy } = useStockScreen();
  const onClose = useContext(CountClose);
  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      title={
        <RecordDialogTitle
          title={count ? `${count.number} \u00b7 ${copy('Stock count')}` : copy('Stock count')}
        >
          {count ? <CountStatus count={count} /> : null}
        </RecordDialogTitle>
      }
      description={description}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {actions ?? (
            <DButton variant="outline" onClick={onClose}>
              {copy('Close')}
            </DButton>
          )}
        </div>
      }
    >
      <div className="space-y-4">{children}</div>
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

/** The count sheet: item and an empty cell to write the counted amount on. */
function printSheet(count: StockCount, lines: readonly StockCountLine[]) {
  const title = `${count.number} \u00b7 Stock count`;
  printPage(
    title,
    `<h1>${escapeHtml(title)}</h1>${printTable(
      [{ label: 'Item' }, { label: 'Counted', numeric: true }, { label: 'Unit' }],
      lines.map((l) => [itemLabel(l), '', l.baseUnit]),
    )}`,
  );
}

function CountDialogBody({ countId, onClose }: { countId: string; onClose: () => void }) {
  const [reviewStep, setReviewStep] = useState(false);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const screen = useStockScreen();
  const { copy, locale, ledger, inventory, can, canReadCost, money, formatDateTime, formatDate } =
    screen;
  const [confirm, setConfirm] = useState<'post' | 'cancel' | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingSaves, setPendingSaves] = useState(0);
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
    const rows = lines;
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
        key: 'state',
        label: copy('Status'),
        render: (l) =>
          l.countedAt ? (
            <span>{copy('Counted')}</span>
          ) : (
            <span className="text-[var(--color-danger)]">{copy('Not counted yet')}</span>
          ),
      },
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
        description={copy('Counting. System quantities are hidden so the count stays honest.')}
        actions={
          <>
            {cancelAction}
            <DButton variant="outline" onClick={onClose}>
              {copy('Save for now')}
            </DButton>
            {counting || (current.status === 'COUNTING' && can('postStockCount')) ? (
              <DButton disabled={pendingSaves > 0} onClick={finish}>
                {copy('Finish counting')}
              </DButton>
            ) : null}
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <RecordInfoTile
            summary
            icon={<CalendarDays className="size-4" aria-hidden="true" />}
            label={copy('Date')}
            value={formatDate(current.createdAt)}
          />
          <RecordInfoTile
            summary
            icon={<Layers className="size-4" aria-hidden="true" />}
            label={copy('Scope')}
            value={countScope(current, copy)}
          />
          <RecordInfoTile
            summary
            icon={<MapPin className="size-4" aria-hidden="true" />}
            label={copy('Location')}
            value={current.sellingLocationName}
          />
        </div>
        <DDataTable
          columns={columns}
          data={rows}
          rowKey="id"
          headerActions={
            <DButton
              variant="secondary"
              leftIcon={<Printer className="size-4" aria-hidden="true" />}
              onClick={() => printSheet(current, lines)}
            >
              {copy('Print count sheet')}
            </DButton>
          }
          emptyMessage={copy('No matching items found.')}
        />
        <p className="text-right text-sm font-semibold">
          {copy('{counted} of {total} items counted', {
            counted: current.countedCount,
            total: current.lineCount,
          })}
        </p>
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(
            'Save any time and continue later. Quantities are saved as you enter them. Items without opening stock are not counted. Selling continues; each item is compared with its balance at the moment it was counted. The difference appears when you review.',
          )}
        </p>
        {dialogs}
      </CountShell>
    );
  }

  // ---- Review (C3), posted (C5), cancelled ----
  const shown = current.status === 'COUNTING' ? review.data : current;
  if (current.status === 'COUNTING' && !shown)
    return (
      <CountShell count={current}>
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
  const signedQuantity = (value: string) =>
    `${value.startsWith('-') ? '−' : '+'}${formatQuantity(value.replace(/^-/, ''), locale)}`;
  const plainQuantity = (value: string | null | undefined) =>
    value ? formatQuantity(value, locale) : '—';
  const columns: TableColumn<StockCountLine>[] = [
    {
      key: 'item',
      label: copy('Item'),
      render: (l) => itemLabel(l),
    },
    {
      key: 'system',
      label: copy('System'),
      render: (l) => <span className="tabular-nums">{plainQuantity(l.systemQuantity)}</span>,
    },
    {
      key: 'counted',
      label: copy('Count quantity'),
      render: (l) => <span className="tabular-nums">{plainQuantity(l.countedQuantity)}</span>,
    },
    {
      key: 'unit',
      label: copy('Unit of measure'),
      render: (l) => l.baseUnit,
    },
    {
      key: 'variance',
      label: copy('Difference'),
      render: (l) =>
        l.varianceQuantity ? (
          /^-?0(\.0+)?$/.test(l.varianceQuantity) ? (
            copy('Match')
          ) : (
            <span
              className={`tabular-nums ${l.varianceQuantity.startsWith('-') ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}
            >
              {signedQuantity(l.varianceQuantity)}
            </span>
          )
        ) : (
          '—'
        ),
    },
    ...(canReadCost
      ? [
          {
            key: 'value',
            label: copy('Difference value'),
            render: (l: StockCountLine) =>
              l.varianceValue ? (
                <span
                  className={`tabular-nums ${l.varianceValue.startsWith('-') ? 'text-[var(--color-danger)]' : ''}`}
                >
                  {money(l.varianceValue)}
                </span>
              ) : (
                '—'
              ),
          },
        ]
      : []),
  ];
  const usedText = 'font-medium tabular-nums text-[var(--color-danger)]';
  const periodicColumns: TableColumn<StockCountLine>[] = [
    {
      key: 'item',
      label: copy('Item'),
      render: (l) => (
        <Stacked
          main={itemLabel(l)}
          sub={
            l.periodic?.since
              ? copy('Last counted {date}', {
                  date: formatDate(new Date(l.periodic.since), { dateStyle: 'medium' }),
                })
              : undefined
          }
        />
      ),
    },
    {
      key: 'opening',
      label: copy('Opening stock'),
      render: (l) => (l.periodic ? quantityText(l.periodic.opening, l.baseUnit, locale) : '—'),
    },
    {
      key: 'received',
      label: copy('Stock received'),
      render: (l) => (l.periodic ? quantityText(l.periodic.received, l.baseUnit, locale) : '—'),
    },
    {
      key: 'counted',
      label: copy('Count result'),
      render: (l) =>
        l.countedQuantity ? quantityText(l.countedQuantity, l.baseUnit, locale) : '—',
    },
    {
      key: 'used',
      label: copy('Used'),
      render: (l) =>
        l.varianceQuantity ? (
          <span className={usedText}>
            {quantityText(negate(l.varianceQuantity), l.baseUnit, locale)}
          </span>
        ) : (
          '—'
        ),
    },
    ...(canReadCost
      ? [
          {
            key: 'usedValue',
            label: copy('Value used'),
            render: (l: StockCountLine) =>
              l.varianceValue ? (
                <span className={usedText}>{money(negate(l.varianceValue))}</span>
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
      description={
        posted
          ? copy('Posted by {name}, {date}.', {
              name: current.postedBy?.display ?? '',
              date: current.postedAt ? formatDateTime(current.postedAt) : '',
            })
          : copy('Reviewed. Counted by {name}. {count} items differ.', {
              name: counters,
              count: String(differences),
            })
      }
      actions={
        <>
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {current.status === 'COUNTING' && can('postStockCount') ? (
            <>
              {can('countStock') ? (
                <DButton variant="secondary" onClick={() => setReviewStep(false)}>
                  {copy('Back to counting')}
                </DButton>
              ) : null}
              <DButton onClick={() => setConfirm('post')}>{copy('Post differences')}</DButton>
            </>
          ) : null}
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <RecordInfoTile
          summary
          icon={<CalendarDays className="size-4" aria-hidden="true" />}
          label={copy('Date')}
          value={formatDate(current.createdAt)}
        />
        <RecordInfoTile
          summary
          icon={<Layers className="size-4" aria-hidden="true" />}
          label={copy('Scope')}
          value={countScope(current, copy)}
        />
        {canReadCost && shown?.varianceValue !== undefined ? (
          <RecordInfoTile
            summary
            icon={<Wallet className="size-4" aria-hidden="true" />}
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
      <DDataTable
        columns={columns}
        data={perTransaction}
        rowKey="id"
        emptyMessage={copy('No item counted.')}
        headerActions={
          <DButton
            variant="secondary"
            leftIcon={<Printer className="size-4" aria-hidden="true" />}
            onClick={() => printSheet(current, shownLines)}
          >
            {copy('Print count sheet')}
          </DButton>
        }
      />
      <p className="text-right text-sm font-semibold">
        {differences
          ? copy('{count} items differ', { count: String(differences) })
          : copy('No differences')}
      </p>
      {periodic.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">{copy('Items already used')}</h3>
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            {copy(
              'These items are not reduced each time they are used. The amount used is known from this stock count.',
            )}
          </p>
          <DDataTable
            columns={periodicColumns}
            data={periodic}
            rowKey="id"
            emptyMessage={copy('No item counted.')}
          />
        </section>
      ) : null}
      <p className="text-xs leading-5 text-[var(--color-text-muted)]">
        {copy(
          'Posting creates an adjustment for items that differ. A posted count cannot be changed.',
        )}
      </p>
      {dialogs}
    </CountShell>
  );
}
