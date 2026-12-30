import {
  DAccordion,
  DAccordionItem,
  DAutocomplete,
  DButton,
  DCurrencyInput,
  DDataTable,
  type TableColumn,
  DDecimalInput,
  DDialog,
  DSelect,
} from '@digvation/ui';
import { ArrowLeftRight, Boxes, Pencil, Plus, Tags, Trash, Wallet } from 'lucide-react';
import { useEffect, useState, type ComponentProps } from 'react';
import { orderTotal } from '../model/purchase-order-draft';
import { baseQuantityPreview, costPerBaseUnitPreview, quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal, formatQuantity } from '../model/stock-units';
import {
  type DocumentLines,
  emptyLine,
  linesComplete,
  unitOptionOf,
  type LineDraft,
} from './document-lines';
import { multiplyDecimal } from '../model/unit-chain';
import {
  createdRow,
  itemCreateProps,
  keepEscapeInField,
  type CreateItem,
} from './item-create-option';
import { useStockScreen } from './stock-ui';

type Props = Pick<
  ComponentProps<typeof DocumentLines>,
  'lines' | 'items' | 'profiles' | 'priced' | 'onChange'
> & {
  draft: LineDraft | null;
  setDraft: (line: LineDraft | null) => void;
  busy?: boolean;
  loading: boolean;
  failed: boolean;
  opening?: boolean;
  single?: boolean;
  /** Offered when the typed name matches no item. */
  onCreate?: CreateItem | undefined;
  /** The create editor is open above the line dialog. */
  creating?: boolean;
};

export function CalculationRow({
  icon: Icon,
  title,
  formula,
  result,
  highlight,
  subtotal = Icon === Wallet,
  danger,
}: {
  icon: typeof Boxes;
  title: string;
  formula: string;
  result?: string;
  highlight?: boolean;
  /** The closing row of a dialog: brand icon and a larger result. */
  subtotal?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums">
      <span
        className={
          subtotal
            ? 'grid size-8 place-items-center rounded-full bg-[var(--color-brand)]/10 text-[var(--color-brand)]'
            : 'grid size-8 place-items-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'
        }
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <div className="min-w-0 flex-[1_1_9rem] space-y-1 [overflow-wrap:anywhere]">
        <p className="font-semibold">{title}</p>
        {formula && <p className="text-xs leading-5 text-[var(--color-text-muted)]">{formula}</p>}
      </div>
      {result && (
        <strong
          className={
            subtotal
              ? `ml-auto text-right text-base font-semibold [overflow-wrap:anywhere]${danger ? ' text-[var(--color-danger)]' : highlight ? ' text-[var(--color-brand)]' : ''}`
              : 'ml-auto text-right font-semibold [overflow-wrap:anywhere]'
          }
        >
          {result}
        </strong>
      )}
    </div>
  );
}

export function StockLines({
  draft: activeDraft,
  setDraft,
  lines,
  items,
  profiles,
  priced,
  onChange,
  opening,
  single,
  busy,
  loading,
  failed,
  onCreate,
  creating,
}: Props) {
  const { copy, money, locale } = useStockScreen();
  const receipt = !opening;
  const [closing, setClosing] = useState<{ draft: LineDraft; editing: boolean } | null>(null);
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => setClosing(null), 400);
    return () => window.clearTimeout(timer);
  }, [closing]);
  const draft = activeDraft ?? closing?.draft;
  const [invalid, setInvalid] = useState(false);
  const editing = closing?.editing ?? lines.some((l) => l.key === draft?.key);
  const available = items.filter(
    (r) => !lines.some((l) => l.key !== draft?.key && l.stockProfileId === r.stockProfileId),
  );
  const catalog = [...new Map(available.map((r) => [r.catalogItemId, r])).values()];
  const variants = available.filter(
    (r) => r.catalogItemId === draft?.catalogItemId && r.catalogVariantId,
  );
  const selected = available.find((r) => r.stockProfileId === draft?.stockProfileId);
  const { option, options, baseUnit } = draft
    ? unitOptionOf(draft, profiles)
    : { option: undefined, options: [], baseUnit: '' };
  const measured = !opening && option?.approximate;
  const base =
    draft && measured && isPositiveStockDecimal(draft.measured)
      ? draft.measured
      : baseQuantityPreview(draft?.quantity ?? '', option);
  const conversion: string[] = [];
  if (draft?.stockProfileId && option) {
    conversion.push('1 ' + option.label);
    const units = profiles.get(draft.stockProfileId)?.units ?? [];
    let unit = units.find((u) => 'unit:' + u.id === option.value);
    let count = '1';
    for (let i = 0; unit?.ofUnitId && i < units.length; i++) {
      count = multiplyDecimal(count, unit.quantity);
      const parentId: string = unit.ofUnitId;
      unit = units.find((u) => u.id === parentId);
      if (unit) conversion.push(quantityText(count, unit.name, locale));
    }
    conversion.push(quantityText(option.factorToBase, baseUnit, locale));
  }
  const perBase =
    priced && draft ? costPerBaseUnitPreview(draft.price, draft.quantity, base) : null;
  const total = priced && draft ? money(orderTotal([draft])) : '';
  const priceLabel = !option
    ? copy(opening ? 'Opening unit cost' : 'Purchase price')
    : copy(opening ? 'Opening cost per {unit}' : 'Purchase price per {unit}', {
        unit: option.label,
      });
  const subtotalMissing =
    !selected || !option || !base
      ? 'Complete the item details'
      : !perBase
        ? opening
          ? 'Enter the opening cost'
          : 'Enter the purchase price'
        : null;
  const start = (line: LineDraft | null) => {
    setClosing(!line && activeDraft ? { draft: activeDraft, editing } : null);
    setInvalid(false);
    setDraft(line);
  };
  const update = (change: Partial<LineDraft>) => {
    if (activeDraft) setDraft({ ...activeDraft, error: undefined, ...change });
  };
  const create =
    onCreate && !loading && !failed && activeDraft
      ? (name: string) =>
          onCreate(name, (rows) =>
            // Quantity and price already typed stay; units belong to the new item.
            setDraft({
              ...activeDraft,
              catalogItemId: rows[0]!.catalogItemId,
              stockProfileId: createdRow(rows)?.stockProfileId ?? null,
              unit: '',
              measured: '',
              error: undefined,
            }),
          )
      : undefined;
  function confirm(more: boolean) {
    if (!activeDraft) return;
    if (
      busy ||
      failed ||
      !draft ||
      !selected ||
      !option ||
      !base ||
      !/[1-9]/.test(base) ||
      !linesComplete([{ ...draft, confirmed: true }], priced) ||
      (measured && draft.measured && !isPositiveStockDecimal(draft.measured))
    ) {
      setInvalid(true);
      return;
    }
    const line = {
      ...draft,
      confirmed: true,
      unit: option.value,
      price: priced ? draft.price : '',
      measured: measured ? draft.measured : '',
      error: undefined,
    };
    onChange(editing ? lines.map((l) => (l.key === line.key ? line : l)) : [...lines, line]);
    start(more ? emptyLine() : null);
  }

  const filled = lines.filter((l) => l.confirmed && (!opening || l.key !== activeDraft?.key));
  const columns: TableColumn<LineDraft>[] = [
    {
      key: 'stockProfileId',
      label: copy('Item'),
      render: (line) => {
        const row = items.find((r) => r.stockProfileId === line.stockProfileId);
        return (
          <div className="min-w-0">
            <span className="block font-medium text-[var(--color-text)]">{row?.itemName}</span>
            <span className="block text-xs text-[var(--color-text-muted)]">
              {[row?.itemCode, row?.variantName].filter(Boolean).join(' · ')}
            </span>
            {line.error && (
              <span role="alert" className="block text-[var(--color-danger)]">
                {line.error}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'quantity',
      label: copy('Quantity'),
      render: (line) => (
        <span className="whitespace-nowrap tabular-nums">
          <strong className="font-semibold">{formatQuantity(line.quantity, locale)}</strong>{' '}
          <span className="text-[var(--color-text-muted)]">
            · {unitOptionOf(line, profiles).option?.label}
          </span>
        </span>
      ),
    },
  ];
  if (priced)
    columns.push(
      {
        key: 'price',
        label: copy('Price per unit'),
        align: 'right',
        render: (line) => money(line.price),
      },
      {
        key: 'subtotal',
        label: copy('Subtotal'),
        align: 'right',
        render: (line) => (
          <span className="font-semibold tabular-nums">{money(orderTotal([line]))}</span>
        ),
      },
    );
  const description = !priced
    ? copy('Stock increases after posting.')
    : copy(
        opening
          ? 'Enter quantity and opening cost.'
          : 'Enter quantity and purchase price per unit.',
      );
  return (
    <div className="space-y-2 [&_td[colspan]]:py-6!">
      <DDataTable
        columns={columns}
        data={lines}
        rowKey="key"
        loading={loading}
        emptyMessage={copy(
          failed ? 'Cannot load items' : 'No items yet. Select Add item to start.',
        )}
        headerActions={
          <DButton
            leftIcon={<Plus className="size-4" aria-hidden />}
            disabled={busy || (!!single && !!lines.length)}
            onClick={() => start(emptyLine())}
          >
            {copy('Add item')}
          </DButton>
        }
        actions={(line) => (
          <div className="flex items-center justify-end gap-1">
            <DButton
              variant="ghost"
              size="icon"
              className="size-8 text-[var(--color-brand)]"
              disabled={busy}
              aria-label={copy('Edit item')}
              onClick={() => start({ ...line })}
            >
              <Pencil className="size-4" aria-hidden />
            </DButton>
            <DButton
              variant="ghost"
              size="icon"
              className="size-8 text-[var(--color-danger)]"
              disabled={busy}
              aria-label={copy('Remove item')}
              onClick={() => onChange(lines.filter((x) => x.key !== line.key))}
            >
              <Trash className="size-4" aria-hidden />
            </DButton>
          </div>
        )}
      />
      {failed && lines.length > 0 && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {copy('Cannot load items')}
        </p>
      )}
      {priced && (
        <div className="grid min-h-16 items-center rounded-[var(--radius-control)] bg-[var(--color-surface-muted)] px-4 py-2.5">
          <CalculationRow
            icon={Wallet}
            title={copy('Total of filled rows')}
            formula={copy('{count} items', { count: filled.length })}
            result={money(orderTotal(filled))}
            highlight={filled.length > 0}
          />
        </div>
      )}
      <DDialog
        open={!!activeDraft}
        description={description}
        onClose={() => start(null)}
        closeOnEscape={!creating}
        closeOnOverlay={!creating}
        className={receipt ? 'w-full! max-w-[520px]!' : 'w-full! max-w-[560px]!'}
        title={copy(editing ? 'Edit item' : 'Add item')}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <DButton variant="outline" onClick={() => start(null)}>
              {copy('Cancel')}
            </DButton>
            {!editing && !single && (
              <DButton
                disabled={failed || loading || !!(selected && !option)}
                variant="secondary"
                onClick={() => confirm(true)}
              >
                {copy('Add and continue')}
              </DButton>
            )}
            <DButton
              disabled={failed || loading || !!(selected && !option)}
              onClick={() => confirm(false)}
            >
              {copy(editing ? 'Save changes' : 'Add this item')}
            </DButton>
          </div>
        }
      >
        {draft && (
          <div key={draft.key} className="space-y-3 sm:px-1">
            <div
              className={
                receipt
                  ? 'grid grid-cols-1 items-start gap-x-3 gap-y-6 pb-3 sm:grid-cols-2'
                  : 'space-y-3'
              }
            >
              <div className="space-y-3">
                <div className={receipt && !variants.length ? 'relative' : 'space-y-1'}>
                  <div {...keepEscapeInField}>
                    <DAutocomplete
                      label={copy('Item')}
                      ariaLabel={copy('Item')}
                      error={
                        invalid && !selected && !variants.length
                          ? copy('Choose an item.')
                          : undefined
                      }
                      value={draft.catalogItemId}
                      options={catalog.map((r) => ({ value: r.catalogItemId, label: r.itemName }))}
                      placeholder={copy(loading ? 'Loading items' : 'Search item')}
                      disabled={loading || failed}
                      {...itemCreateProps(copy, create)}
                      onChange={(v) =>
                        (v === null || catalog.some((r) => r.catalogItemId === v)) &&
                        update({
                          catalogItemId: v === null ? null : String(v),
                          stockProfileId:
                            available.find((r) => r.catalogItemId === v && !r.catalogVariantId)
                              ?.stockProfileId ?? null,
                          unit: '',
                          price: '',
                          measured: '',
                        })
                      }
                    />
                  </div>
                  {!(invalid && !selected && !variants.length) && (
                    <p
                      className={
                        'text-xs leading-4 text-[var(--color-text-muted)]' +
                        (receipt && !variants.length
                          ? ' mt-1 sm:absolute sm:inset-x-0 sm:top-full'
                          : '')
                      }
                    >
                      {selected
                        ? ['SKU ' + selected.itemCode, selected.variantName]
                            .filter(Boolean)
                            .join(' · ')
                        : copy('Select an item to see its SKU and variant.')}
                    </p>
                  )}
                </div>
                {variants.length > 0 && (
                  <DSelect
                    label={copy('Variant')}
                    error={invalid && !selected ? copy('Choose a variant.') : undefined}
                    value={draft.stockProfileId}
                    options={variants.map((r) => ({
                      value: r.stockProfileId,
                      label: r.variantName ?? '',
                    }))}
                    onValueChange={(v) =>
                      update({
                        stockProfileId: v === null ? null : String(v),
                        unit: '',
                        price: '',
                        measured: '',
                      })
                    }
                  />
                )}
              </div>
              <div
                className={
                  receipt
                    ? 'grid grid-cols-[minmax(7rem,1fr)_minmax(0,2fr)] items-start gap-4 sm:contents!'
                    : 'grid grid-cols-2 items-start gap-4'
                }
              >
                <DDecimalInput
                  label={copy('Quantity')}
                  placeholder="0"
                  scale={4}
                  value={draft.quantity}
                  error={
                    invalid &&
                    (!isPositiveStockDecimal(draft.quantity) ||
                      (!!option && (!base || !/[1-9]/.test(base))))
                      ? copy('Quantity must be greater than zero.')
                      : draft.error
                  }
                  onValueChange={(quantity) => update({ quantity })}
                />
                <DSelect
                  containerClassName="min-w-0"
                  label={copy('Unit of measure')}
                  placeholder={copy(receipt ? 'Select a unit' : 'Unit of measure')}
                  clearable={false}
                  disabled={!options.length}
                  options={options.map((o) => ({ value: o.value, label: o.label }))}
                  value={option?.value ?? null}
                  onValueChange={(v) => update({ unit: String(v), measured: '' })}
                />
              </div>
              {priced && (
                <DCurrencyInput
                  label={priceLabel}
                  placeholder="0"
                  error={
                    invalid && !isPositiveStockDecimal(draft.price)
                      ? copy('Price not filled in yet.')
                      : undefined
                  }
                  value={draft.price}
                  onValueChange={(price) => update({ price })}
                />
              )}
            </div>
            {selected && !option && !failed && <p role="status">{copy('Loading items')}</p>}
            {measured && (
              <DDecimalInput
                label={copy('Measured amount (optional)')}
                scale={4}
                suffix={baseUnit}
                value={draft.measured}
                error={
                  invalid && draft.measured && !isPositiveStockDecimal(draft.measured)
                    ? copy('Quantity must be greater than zero.')
                    : undefined
                }
                onValueChange={(value) => update({ measured: value })}
                hint={copy(
                  '{unit} is an approximate unit. Enter the weighed amount to replace the estimate.',
                  { unit: option.label },
                )}
              />
            )}
            <DAccordion key={draft.stockProfileId} variant="separated">
              <DAccordionItem
                className="rounded-xl [&>button]:h-11 [&>button]:leading-5 [&>button]:text-[var(--color-text)]"
                value="details"
                disabled={!selected || !option}
                title={copy('Calculation details')}
              >
                {option && (
                  <div className="space-y-3 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] pt-3 text-[var(--color-text)] leading-5 [&>div:not(:last-child)]:pb-3">
                    <CalculationRow
                      icon={ArrowLeftRight}
                      title={copy('Unit conversion')}
                      formula={conversion.join(option.approximate ? ' ≈ ' : ' = ')}
                    />
                    {base && (
                      <CalculationRow
                        icon={Boxes}
                        title={copy(opening ? 'Opening stock quantity' : 'Quantity received')}
                        formula={
                          measured && isPositiveStockDecimal(draft.measured)
                            ? quantityText(draft.quantity, option.label, locale) +
                              ' → ' +
                              quantityText(base, baseUnit, locale)
                            : quantityText(draft.quantity, option.label, locale) +
                              ' × ' +
                              quantityText(option.factorToBase, baseUnit, locale)
                        }
                        result={quantityText(
                          base,
                          baseUnit,
                          locale,
                          !!measured && !isPositiveStockDecimal(draft.measured),
                        )}
                      />
                    )}
                    {priced && perBase && base && (
                      <CalculationRow
                        icon={Tags}
                        title={copy('Cost per stock unit')}
                        formula={total + ' ÷ ' + quantityText(base, baseUnit, locale)}
                        result={money(perBase) + '/' + baseUnit}
                      />
                    )}
                  </div>
                )}
              </DAccordionItem>
            </DAccordion>
            {priced && (
              <div className="grid min-h-16 items-center rounded-[var(--radius-control)] bg-[var(--color-surface-muted)] px-4 py-2.5">
                <CalculationRow
                  icon={Wallet}
                  title={copy('Subtotal')}
                  formula={
                    subtotalMissing
                      ? copy(subtotalMissing)
                      : quantityText(draft.quantity, option!.label, locale) +
                        ' × ' +
                        money(draft.price)
                  }
                  result={subtotalMissing ? money('0') : total}
                  highlight={!subtotalMissing}
                />
              </div>
            )}
            {failed && (
              <p role="alert" className="text-sm text-[var(--color-danger)]">
                {copy('Cannot load items')}
              </p>
            )}
          </div>
        )}
      </DDialog>
    </div>
  );
}
