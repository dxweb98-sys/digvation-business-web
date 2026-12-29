import {
  DAccordion,
  DAccordionItem,
  DAutocomplete,
  DBadge,
  DButton,
  DConfirmDialog,
  DDataTable,
  DDecimalInput,
  DDialog,
  DSelect,
  type TableColumn,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Boxes, Package, Pencil, Plus, Trash } from 'lucide-react';
import { useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { StockProfile } from '../api/inventory-api';
import type { StockAdjustmentDirection, StockRow } from '../api/stock-ledger-api';
import { inventoryFailure } from '../model/inventory-errors';
import {
  adjustmentUnit,
  type AdjustmentDraft,
  emptyAdjustmentLine,
  projectedStock,
  type ReasonChoice,
  reasonValue,
  SYSTEM_REASONS,
} from '../model/stock-adjustment';
import { baseQuantityPreview, quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import { CalculationRow } from './stock-lines';
import { REASON_LABEL, useStockScreen } from './stock-ui';
import './adjustment-items.css';

export const adjustmentReasonKey = ['inventory', 'adjustment-reasons'] as const;

export function useReasonText() {
  const { copy } = useStockScreen();
  return (reason: ReasonChoice | null | undefined) =>
    reason?.name ?? (reason?.code ? copy(REASON_LABEL[reason.code] ?? reason.code) : '');
}

/** The editable lines of one adjustment, and the dialog that adds or changes a line. */
export function AdjustmentItems({
  lines,
  onChange,
  draft,
  setDraft,
  items,
  profiles,
  loading,
  failed,
  busy,
  confirmRemove = false,
  onAsking,
}: {
  /** A saved document asks before an item leaves it, and keeps at least one. */
  confirmRemove?: boolean;
  /** True while that question is open, so the dialog underneath ignores Escape. */
  onAsking?: (asking: boolean) => void;
  lines: AdjustmentDraft[];
  onChange: (lines: AdjustmentDraft[]) => void;
  draft: AdjustmentDraft | null;
  setDraft: (line: AdjustmentDraft | null) => void;
  items: readonly StockRow[];
  profiles: ReadonlyMap<string, StockProfile>;
  loading: boolean;
  failed: boolean;
  busy?: boolean;
}) {
  const { copy, locale } = useStockScreen();
  const reasonText = useReasonText();
  const [removing, setRemovingState] = useState<{ key: string; name: string } | null>(null);
  const setRemoving = (next: { key: string; name: string } | null) => {
    setRemovingState(next);
    onAsking?.(next !== null);
  };
  const remove = (key: string) => onChange(lines.filter((l) => l.key !== key));
  const rows = lines.map((line) => {
    const row = items.find((r) => r.stockProfileId === line.stockProfileId);
    const { option, baseUnit } = adjustmentUnit(line, profiles);
    const base = baseQuantityPreview(line.quantity, option);
    const unit = row?.baseUnit ?? baseUnit;
    const waiting = line.direction === 'IN' && row?.hasValuation === false;
    return {
      key: line.key,
      line,
      name: row?.itemName ?? '',
      details: [row?.itemCode, row?.variantName].filter(Boolean).join(' · '),
      reason: reasonText(line.reason),
      current: row ? quantityText(row.quantity, unit, locale) : '0',
      change: base ? quantityText(base, unit, locale) : '0',
      result: waiting
        ? copy('Waiting for price')
        : row && base
          ? quantityText(projectedStock(row.quantity, base, line.direction!), unit, locale)
          : '0',
      waiting,
    };
  });
  type Row = (typeof rows)[number];
  const added = lines.filter((line) => line.direction === 'IN').length;
  const reduced = lines.length - added;

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      label: copy('Item'),
      render: (row) => (
        <div className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">
          <span className="block font-medium text-[var(--color-text)]">{row.name}</span>
          <span className="block text-xs text-[var(--color-text-muted)]">{row.details}</span>
          {row.line.error ? (
            <span role="alert" className="block text-xs text-[var(--color-danger)]">
              {row.line.error}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'reason',
      label: copy('Reason'),
      // A business's own reason can be long: it wraps inside its column.
      render: (row) => (
        <span className="block min-w-24 whitespace-normal [overflow-wrap:anywhere]">
          {row.reason}
        </span>
      ),
    },
    {
      key: 'change',
      label: copy('Adjustment'),
      render: (row) => (
        <DBadge
          variant={row.line.direction === 'IN' ? 'success' : 'danger'}
          className="whitespace-nowrap tabular-nums"
        >
          {row.line.direction === 'IN' ? '+' : '−'}
          {row.change}
        </DBadge>
      ),
    },
    {
      key: 'result',
      label: copy('Stock'),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          <span className="text-[var(--color-text-muted)]">{row.current} → </span>
          <strong className={`font-semibold ${row.waiting ? 'text-[var(--color-warning)]' : ''}`}>
            {row.result}
          </strong>
        </span>
      ),
    },
  ];
  // A saved document shows stock now and stock after in their own columns.
  if (confirmRemove) {
    columns.splice(2, 0, {
      key: 'current',
      label: copy('Current stock'),
      render: (row) => <span className="whitespace-nowrap tabular-nums">{row.current}</span>,
    });
    columns[columns.length - 1] = {
      key: 'result',
      label: copy('Ending stock'),
      render: (row) => (
        <strong
          className={`font-semibold whitespace-nowrap tabular-nums ${row.waiting ? 'text-[var(--color-warning)]' : ''}`}
        >
          {row.result}
        </strong>
      ),
    };
  }

  return (
    <div className="adjustment-items [&_td[colspan]]:py-6!">
      <DDataTable
        columns={columns}
        data={rows}
        rowKey="key"
        loading={loading}
        emptyMessage={copy(failed ? 'Cannot load items' : 'No adjustment items yet')}
        headerActions={
          <div data-adjustment-header className="flex w-full items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {confirmRemove
                  ? copy('{count} items', { count: lines.length })
                  : lines.length
                    ? copy('Item list ({count})', { count: lines.length })
                    : copy('Item list')}
              </p>
              {lines.length && !confirmRemove ? (
                <p className="mt-1 flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                  {added ? <span>{copy('{count} added', { count: added })}</span> : null}
                  {added && reduced ? (
                    <span aria-hidden className="h-3 w-px bg-[var(--color-border)]" />
                  ) : null}
                  {reduced ? <span>{copy('{count} reduced', { count: reduced })}</span> : null}
                </p>
              ) : null}
            </div>
            <DButton
              variant={confirmRemove ? 'secondary' : 'primary'}
              leftIcon={<Plus className="size-4" aria-hidden />}
              disabled={busy}
              onClick={() => setDraft(emptyAdjustmentLine())}
            >
              {copy('Add item')}
            </DButton>
          </div>
        }
        actions={(row) => (
          <div className="flex items-center justify-end gap-1">
            <DButton
              variant="ghost"
              size="icon"
              className="size-8 text-[var(--color-brand)]"
              disabled={busy}
              aria-label={copy('Edit item')}
              onClick={() => setDraft({ ...row.line, error: undefined })}
            >
              <Pencil className="size-4" aria-hidden />
            </DButton>
            <DButton
              variant="ghost"
              size="icon"
              className="size-8 text-[var(--color-danger)]"
              disabled={busy || (confirmRemove && lines.length === 1)}
              aria-label={copy('Remove item')}
              onClick={() => (confirmRemove ? setRemoving(row) : remove(row.key))}
            >
              <Trash className="size-4" aria-hidden />
            </DButton>
          </div>
        )}
      />
      {confirmRemove && lines.length === 1 ? (
        <p className="mt-2 text-xs text-[var(--color-text-muted)]">
          {copy('Keep at least one item. To delete the document, go back and choose Delete.')}
        </p>
      ) : null}
      <DConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.key);
          setRemoving(null);
        }}
        variant="danger"
        title={copy('Remove {name} from the list?', { name: removing?.name ?? '' })}
        message={copy('The change applies when the document is saved.')}
        confirmLabel={copy('Remove item')}
        cancelLabel={copy('Cancel')}
      />
      {draft ? (
        <AdjustmentItemDialog
          key={draft.key}
          draft={draft}
          setDraft={setDraft}
          lines={lines}
          onChange={onChange}
          items={items}
          profiles={profiles}
          loading={loading}
          failed={failed}
        />
      ) : null}
    </div>
  );
}

function AdjustmentItemDialog({
  draft,
  setDraft,
  lines,
  onChange,
  items,
  profiles,
  loading,
  failed,
}: {
  draft: AdjustmentDraft;
  setDraft: (line: AdjustmentDraft | null) => void;
  lines: AdjustmentDraft[];
  onChange: (lines: AdjustmentDraft[]) => void;
  items: readonly StockRow[];
  profiles: ReadonlyMap<string, StockProfile>;
  loading: boolean;
  failed: boolean;
}) {
  const { copy, locale, ledger, can } = useStockScreen();
  const reasonText = useReasonText();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const [creating, setCreating] = useState(false);
  const editing = lines.some((l) => l.key === draft.key);
  const direction = draft.direction;

  // Items already in the list are not offered again; other variants of the product still are.
  const available = items.filter(
    (r) => !lines.some((l) => l.key !== draft.key && l.stockProfileId === r.stockProfileId),
  );
  const catalog = [...new Map(available.map((r) => [r.catalogItemId, r])).values()];
  const variants = available.filter(
    (r) => r.catalogItemId === draft.catalogItemId && r.catalogVariantId,
  );
  const selected = available.find((r) => r.stockProfileId === draft.stockProfileId);
  const { option, options, baseUnit } = adjustmentUnit(draft, profiles);
  const base = baseQuantityPreview(draft.quantity, option);
  const after =
    selected && base && direction ? projectedStock(selected.quantity, base, direction) : null;
  const short = direction === 'OUT' && !!after?.startsWith('-');
  const amount = (value: string) => quantityText(value, baseUnit, locale);

  const reasons = useQuery({
    queryKey: [...adjustmentReasonKey, direction],
    queryFn: () => ledger.listAdjustmentReasons(direction!),
    enabled: Boolean(direction),
  });
  const choices: ReasonChoice[] = direction
    ? [
        ...SYSTEM_REASONS[direction].map((code) => ({ code, id: null, name: null })),
        ...(reasons.data ?? [])
          .filter((r) => r.active)
          .map((r) => ({ code: null, id: r.id, name: r.name })),
      ]
    : [];
  // A line may still hold a reason that was deactivated after it was saved.
  if (draft.reason && !choices.some((c) => reasonValue(c) === reasonValue(draft.reason!)))
    choices.push(draft.reason);

  const update = (change: Partial<AdjustmentDraft>) =>
    setDraft({ ...draft, error: undefined, ...change });

  const createReason = async (name: string) => {
    setCreating(true);
    try {
      const reason = await ledger.createAdjustmentReason({ direction: direction!, name });
      await queryClient.invalidateQueries({ queryKey: adjustmentReasonKey });
      update({ reason: { code: null, id: reason.id, name: reason.name } });
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      showToast({ variant: 'danger', title: inventoryFailure(error, copy, '').message });
    } finally {
      setCreating(false);
    }
  };

  const incomplete =
    !selected || !direction || !draft.reason || !option || !base || !/[1-9]/.test(base);
  const blocked = failed || loading || creating || short;
  const confirm = (more: boolean) => {
    if (blocked || incomplete) {
      setInvalid(true);
      return;
    }
    const line = { ...draft, unit: option.value, error: undefined };
    onChange(editing ? lines.map((l) => (l.key === line.key ? line : l)) : [...lines, line]);
    setDraft(more ? emptyAdjustmentLine() : null);
  };

  return (
    <DDialog
      open
      onClose={() => setDraft(null)}
      size="md"
      title={copy(editing ? 'Edit item' : 'Add item')}
      description={copy(
        !direction
          ? 'Choose the item, adjustment type, and reason.'
          : direction === 'IN'
            ? 'Add to the current stock.'
            : 'Reduce stock by the selected quantity.',
      )}
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <DButton variant="outline" onClick={() => setDraft(null)}>
            {copy('Cancel')}
          </DButton>
          {!editing ? (
            <DButton variant="secondary" disabled={blocked} onClick={() => confirm(true)}>
              {copy('Add and continue')}
            </DButton>
          ) : null}
          <DButton disabled={blocked} onClick={() => confirm(false)}>
            {copy(editing ? 'Save changes' : 'Add this item')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <DAutocomplete
            label={copy('Item')}
            ariaLabel={copy('Item')}
            value={draft.catalogItemId}
            options={catalog.map((r) => ({ value: r.catalogItemId, label: r.itemName }))}
            placeholder={copy(loading ? 'Loading items' : 'Search item')}
            disabled={loading || failed}
            renderEmpty={() => copy('No matching items')}
            error={invalid && !selected && !variants.length ? copy('Choose an item.') : undefined}
            onChange={(v) =>
              update({
                catalogItemId: v === null ? null : String(v),
                stockProfileId:
                  available.find((r) => r.catalogItemId === v && !r.catalogVariantId)
                    ?.stockProfileId ?? null,
                unit: '',
              })
            }
          />
          <p className="text-xs leading-4 text-[var(--color-text-muted)]">
            {selected
              ? ['SKU ' + selected.itemCode, selected.variantName].filter(Boolean).join(' · ')
              : copy('Search by name or SKU.')}
          </p>
        </div>
        {variants.length > 0 ? (
          <DSelect
            label={copy('Variant')}
            error={invalid && !selected ? copy('Choose a variant.') : undefined}
            value={draft.stockProfileId}
            options={variants.map((r) => ({
              value: r.stockProfileId,
              label: r.variantName ?? '',
            }))}
            onValueChange={(v) =>
              update({ stockProfileId: v === null ? null : String(v), unit: '' })
            }
          />
        ) : null}
        <>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <DSelect
              label={copy('Adjustment type')}
              placeholder={copy('Choose a type')}
              clearable={false}
              value={direction}
              error={invalid && !direction ? copy('Choose an adjustment type.') : undefined}
              options={[
                { value: 'IN', label: copy('Add') },
                { value: 'OUT', label: copy('Reduce') },
              ]}
              onValueChange={(v) =>
                update({ direction: String(v) as StockAdjustmentDirection, reason: null })
              }
            />
            <DAutocomplete
              label={copy('Reason')}
              ariaLabel={copy('Reason')}
              placeholder={copy('Choose a reason')}
              disabled={!direction || creating}
              loading={creating}
              value={draft.reason ? reasonValue(draft.reason) : null}
              options={choices.map((c) => ({ value: reasonValue(c), label: reasonText(c) }))}
              error={invalid && !draft.reason ? copy('Choose a reason.') : undefined}
              // The built-in reasons still work when the business's own list cannot load.
              hint={
                reasons.isError
                  ? copy('Only the built-in reasons are available right now.')
                  : undefined
              }
              allowCreate={!reasons.isError && can('adjustStock')}
              onCreateOption={(name) => void createReason(name)}
              renderCreateOption={(name, create) =>
                choices.some(
                  (c) => reasonText(c).toLowerCase() === name.trim().toLowerCase(),
                ) ? null : (
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--color-brand)] hover:bg-[var(--color-surface-muted)]"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => {
                      event.stopPropagation();
                      create();
                    }}
                  >
                    {copy('+ Add reason "{name}"', { name: name.trim() })}
                  </button>
                )
              }
              onChange={(v) => {
                // A newly typed name also arrives here; createReason selects it instead.
                const next = choices.find((c) => reasonValue(c) === v);
                if (next) update({ reason: next });
                else if (v === null) update({ reason: null });
              }}
            />
            <DDecimalInput
              label={copy('Quantity')}
              placeholder="0"
              scale={4}
              value={draft.quantity}
              error={
                invalid && (!isPositiveStockDecimal(draft.quantity) || (!!option && !base))
                  ? copy('Quantity must be greater than zero.')
                  : undefined
              }
              onValueChange={(quantity) => update({ quantity })}
            />
            <DSelect
              containerClassName="min-w-0"
              label={copy('Unit of measure')}
              placeholder={copy('Select a unit')}
              clearable={false}
              disabled={!options.length}
              options={options.map((o) => ({ value: o.value, label: o.label }))}
              value={option?.value ?? null}
              onValueChange={(v) => update({ unit: String(v) })}
            />
          </div>
          <DAccordion key={draft.stockProfileId} variant="separated">
            <DAccordionItem
              className="rounded-xl [&>button]:h-11 [&>button]:leading-5 [&>button]:text-[var(--color-text)]"
              value="details"
              disabled={!selected || !option || !base}
              title={copy('Adjustment details')}
            >
              {selected && option && base ? (
                <div className="space-y-3 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] pt-3 leading-5 text-[var(--color-text)] [&>div:not(:last-child)]:pb-3">
                  <CalculationRow
                    icon={ArrowLeftRight}
                    title={copy('Unit conversion')}
                    formula={`1 ${option.label} ${option.approximate ? '≈' : '='} ${amount(option.factorToBase)}`}
                  />
                  <CalculationRow
                    icon={Boxes}
                    title={copy(direction === 'OUT' ? 'Quantity reduced' : 'Quantity added')}
                    formula={`${quantityText(draft.quantity, option.label, locale)} × ${amount(option.factorToBase)}`}
                    result={amount(base)}
                  />
                  <CalculationRow
                    icon={Package}
                    title={copy('Current stock')}
                    formula={copy('Before the adjustment')}
                    result={amount(selected.quantity)}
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
                short
                  ? copy('Reduce at most {quantity}', { quantity: amount(selected!.quantity) })
                  : after && selected && base
                    ? `${amount(selected.quantity)} ${direction === 'IN' ? '+' : '−'} ${amount(base)}`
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
        </>
        {draft.error ? (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {draft.error}
          </p>
        ) : null}
        {failed ? (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {copy('Cannot load items')}
          </p>
        ) : null}
      </div>
    </DDialog>
  );
}
