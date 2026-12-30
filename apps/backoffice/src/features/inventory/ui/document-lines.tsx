import { DAutocomplete, DButton, DCurrencyInput, DDecimalInput, DSelect } from '@digvation/ui';
import { useQueries } from '@tanstack/react-query';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import type { InventoryApi, StockProfile } from '../api/inventory-api';
import type { DocumentLineInput, StockRow } from '../api/stock-ledger-api';
import {
  baseQuantityPreview,
  costPerBaseUnitPreview,
  lineUnitOptions,
  quantityText,
  unitChoice,
  type LineUnitOption,
} from '../model/stock-quantity';
import { orderTotal } from '../model/purchase-order-draft';
import { isPositiveStockDecimal } from '../model/stock-units';
import {
  createdRow,
  itemCreateProps,
  keepEscapeInField,
  type CreateItem,
} from './item-create-option';
import { useStockScreen } from './stock-ui';

export interface LineDraft {
  confirmed: boolean;
  key: string;
  catalogItemId: string | null;
  stockProfileId: string | null;
  quantity: string;
  /** Option value of lineUnitOptions; empty until the profile is loaded. */
  unit: string;
  price: string;
  measured: string;
  error?: string | undefined;
}

let nextKey = 0;
export const emptyLine = (): LineDraft => ({
  confirmed: false,
  key: `line-${++nextKey}`,
  catalogItemId: null,
  stockProfileId: null,
  quantity: '',
  unit: '',
  price: '',
  measured: '',
});

export const profileKey = (id: string) => ['inventory', 'stock-profile', id] as const;

/** Stock profiles of the chosen lines, for their units (Runtime resolves every factor). */
export function useLineProfiles(api: InventoryApi, lines: readonly LineDraft[]) {
  return useLineProfileState(api, lines).profiles;
}

export function useLineProfileState(
  api: InventoryApi,
  lines: readonly Pick<LineDraft, 'stockProfileId'>[],
) {
  const ids = [...new Set(lines.flatMap((l) => (l.stockProfileId ? [l.stockProfileId] : [])))];
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: profileKey(id),
      queryFn: () => api.getProfile(id),
      staleTime: 60_000,
    })),
  });
  const profiles = new Map<string, StockProfile>();
  results.forEach((result, index) => {
    if (result.data) profiles.set(ids[index]!, result.data);
  });
  return { profiles, failed: results.some((result) => result.isError) };
}

export function unitOptionOf(line: LineDraft, profiles: ReadonlyMap<string, StockProfile>) {
  const profile = line.stockProfileId ? profiles.get(line.stockProfileId) : undefined;
  const options = profile ? lineUnitOptions(profile) : [];
  return {
    options,
    option: options.find((o) => o.value === line.unit) ?? options[0],
    baseUnit: profile?.baseUnit ?? '',
  };
}

const isConfirmed = (line: LineDraft, priced: boolean) =>
  line.confirmed && lineComplete(line, priced);

export function linesComplete(lines: readonly LineDraft[], priced: boolean) {
  return lines.length > 0 && lines.every((line) => isConfirmed(line, priced));
}

export function lineInputs(
  lines: readonly LineDraft[],
  profiles: ReadonlyMap<string, StockProfile>,
  options: { priced: boolean; measured: boolean },
): DocumentLineInput[] {
  return lines.map((line) => {
    const { option } = unitOptionOf(line, profiles);
    return {
      stockProfileId: line.stockProfileId!,
      quantity: line.quantity.trim(),
      ...unitChoice(option?.value ?? ''),
      ...(options.priced ? { unitPrice: line.price.trim() } : {}),
      ...(options.measured && option?.approximate && isPositiveStockDecimal(line.measured)
        ? { measuredBaseQuantity: line.measured.trim() }
        : {}),
    };
  });
}

const lineComplete = (line: LineDraft, priced: boolean) =>
  Boolean(line.stockProfileId) &&
  isPositiveStockDecimal(line.quantity) &&
  (!priced || isPositiveStockDecimal(line.price));

/**
 * Stock document lines as a table (board line editor): Item, Quantity, Unit and (when priced)
 * Price per unit and Total. A finished row reads as text with edit and delete; a row being filled
 * in shows its fields with confirm and cancel. The unit shows its base equivalent and the price
 * its cost per base unit (decision 7); an approximate unit offers the measured amount (D3).
 */
export function DocumentLines({
  lines,
  items,
  profiles,
  priced,
  measured = false,
  showStock = false,
  onChange,
  onCreate,
}: {
  lines: LineDraft[];
  /** Tracked stock rows the user may choose from. */
  items: readonly StockRow[];
  profiles: ReadonlyMap<string, StockProfile>;
  priced: boolean;
  measured?: boolean;
  /** Show the current stock under the item (adjustments). */
  showStock?: boolean;
  onChange: (lines: LineDraft[]) => void;
  /** Offered when the typed name matches no item. */
  onCreate?: CreateItem | undefined;
}) {
  const { copy, locale, money } = useStockScreen();
  const confirmed = lines.filter((line) => isConfirmed(line, priced));
  const pending = lines.length - confirmed.length;
  const [snapshots, setSnapshots] = useState<Record<string, LineDraft>>({});
  const catalogItems = [...new Map(items.map((row) => [row.catalogItemId, row])).values()];
  const variantsOf = (catalogItemId: string | null) =>
    items.filter((row) => row.catalogItemId === catalogItemId && row.catalogVariantId);
  const rowOf = (line: LineDraft) =>
    items.find((row) => row.stockProfileId === line.stockProfileId);
  const update = (key: string, change: Partial<LineDraft>) =>
    onChange(
      lines.map((line) => (line.key === key ? { ...line, ...change, error: undefined } : line)),
    );
  const chooseItem = (line: LineDraft, catalogItemId: string | null) => {
    if (catalogItemId !== null && !items.some((row) => row.catalogItemId === catalogItemId)) return;
    const own = items.find((row) => row.catalogItemId === catalogItemId && !row.catalogVariantId);
    update(line.key, {
      catalogItemId,
      stockProfileId: own?.stockProfileId ?? null,
      unit: '',
      measured: '',
    });
  };
  const used = new Set(lines.map((line) => line.stockProfileId));
  const columns = priced ? 6 : 4;

  const edit = (line: LineDraft) => {
    setSnapshots((current) => ({ ...current, [line.key]: line }));
    update(line.key, { confirmed: false });
  };
  const cancel = (line: LineDraft) => {
    const before = snapshots[line.key];
    if (before) {
      onChange(lines.map((l) => (l.key === line.key ? before : l)));
      return;
    }
    remove(line);
  };
  const remove = (line: LineDraft) => {
    const rest = lines.filter((l) => l.key !== line.key);
    onChange(rest.length ? rest : [emptyLine()]);
  };
  const itemText = (line: LineDraft) => {
    const row = rowOf(line);
    if (!row) return null;
    const details = [row.itemCode, row.variantName].filter(Boolean).join(' \u00b7 ');
    return (
      <>
        <span className="block">{row.itemName}</span>
        <span className="block text-xs text-[var(--color-text-muted)]">
          {[
            details,
            showStock
              ? copy('Stock {quantity}', {
                  quantity: quantityText(row.quantity, row.baseUnit, locale),
                })
              : '',
          ]
            .filter(Boolean)
            .join(' \u00b7 ')}
        </span>
      </>
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex justify-end p-3">
        <DButton
          size="sm"
          leftIcon={<Plus className="size-4" aria-hidden="true" />}
          onClick={() => onChange([...lines, emptyLine()])}
        >
          {copy('Add item')}
        </DButton>
      </div>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead className="bg-[var(--color-surface-muted)] text-xs font-medium text-[var(--color-text-muted)]">
          <tr>
            <th scope="col" className="w-[34%] px-4 py-3 font-medium">
              {copy('Item')}
            </th>
            <th scope="col" className="px-2 py-3 font-medium">
              {copy('Quantity')}
            </th>
            <th scope="col" className="px-2 py-3 font-medium">
              {copy('Unit of measure')}
            </th>
            {priced ? (
              <>
                <th scope="col" className="px-2 py-3 font-medium">
                  {copy('Price per unit')}
                </th>
                <th scope="col" className="px-2 py-3 font-medium">
                  {copy('Total')}
                </th>
              </>
            ) : null}
            <th scope="col" className="w-24 px-2 py-3">
              <span className="sr-only">{copy('Actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {lines.flatMap((line) => {
            const { options, option, baseUnit } = unitOptionOf(line, profiles);
            const done = isConfirmed(line, priced);
            const total = priced && lineComplete(line, true) ? money(orderTotal([line])) : '\u2014';
            if (done) {
              return [
                <tr key={line.key} className="align-top">
                  <td className="px-4 py-3">{itemText(line)}</td>
                  <td className="px-2 py-3 tabular-nums">{line.quantity}</td>
                  <td className="px-2 py-3">{option?.label ?? baseUnit}</td>
                  {priced ? (
                    <>
                      <td className="px-2 py-3 tabular-nums">
                        {isPositiveStockDecimal(line.price) ? money(line.price) : '\u2014'}
                      </td>
                      <td className="px-2 py-3 tabular-nums">{total}</td>
                    </>
                  ) : null}
                  <td className="px-2 py-2">
                    <div className="flex justify-end gap-1">
                      <DButton
                        variant="ghost"
                        size="sm"
                        aria-label={copy('Edit item')}
                        leftIcon={<Pencil className="size-4" aria-hidden="true" />}
                        onClick={() => edit(line)}
                      />
                      <DButton
                        variant="ghost"
                        size="sm"
                        aria-label={copy('Remove item')}
                        leftIcon={
                          <Trash2
                            className="size-4 text-[var(--color-danger)]"
                            aria-hidden="true"
                          />
                        }
                        onClick={() => remove(line)}
                      />
                    </div>
                  </td>
                </tr>,
              ];
            }
            const variants = variantsOf(line.catalogItemId);
            const base = baseQuantityPreview(line.quantity, option);
            const perBase = costPerBaseUnitPreview(line.price, line.quantity, base);
            const showMeasured = measured && option?.approximate;
            const rows = [
              <tr key={line.key} className="bg-[var(--color-brand)]/5 align-top">
                <td className="space-y-2 px-4 py-3">
                  <div {...keepEscapeInField}>
                    <DAutocomplete
                      ariaLabel={copy('Item')}
                      placeholder={copy('Search item')}
                      value={line.catalogItemId}
                      options={catalogItems
                        .filter(
                          (row) =>
                            row.catalogItemId === line.catalogItemId ||
                            variantsOf(row.catalogItemId).some(
                              (v) => !used.has(v.stockProfileId),
                            ) ||
                            (!row.catalogVariantId && !used.has(row.stockProfileId)),
                        )
                        .map((row) => ({ value: row.catalogItemId, label: row.itemName }))}
                      {...itemCreateProps(
                        copy,
                        onCreate &&
                          ((name) =>
                            onCreate(name, (rows) =>
                              update(line.key, {
                                catalogItemId: rows[0]!.catalogItemId,
                                stockProfileId: createdRow(rows)?.stockProfileId ?? null,
                                unit: '',
                                measured: '',
                              }),
                            )),
                      )}
                      onChange={(value) => chooseItem(line, value === null ? null : String(value))}
                    />
                  </div>
                  {variants.length ? (
                    <DSelect
                      aria-label={copy('Variant')}
                      placeholder={copy('Variant')}
                      value={line.stockProfileId}
                      options={variants
                        .filter(
                          (v) =>
                            v.stockProfileId === line.stockProfileId || !used.has(v.stockProfileId),
                        )
                        .map((v) => ({ value: v.stockProfileId, label: v.variantName ?? '' }))}
                      onValueChange={(value) =>
                        update(line.key, {
                          stockProfileId: value === null ? null : String(value),
                          unit: '',
                          measured: '',
                        })
                      }
                    />
                  ) : null}
                </td>
                <td className="px-2 py-3">
                  <DDecimalInput
                    aria-label={copy('Quantity')}
                    value={line.quantity}
                    scale={4}
                    error={line.error}
                    onValueChange={(quantity) => update(line.key, { quantity })}
                  />
                </td>
                <td className="px-2 py-3">
                  <DSelect
                    aria-label={copy('Unit of measure')}
                    clearable={false}
                    value={option?.value ?? null}
                    disabled={!options.length}
                    options={options.map((o: LineUnitOption) => ({
                      value: o.value,
                      label: o.label,
                    }))}
                    hint={
                      base && option && option.factorToBase !== '1'
                        ? `${option.approximate ? '' : '= '}${quantityText(base, baseUnit, locale, option.approximate)}`
                        : undefined
                    }
                    onValueChange={(value) =>
                      value === null ? undefined : update(line.key, { unit: String(value) })
                    }
                  />
                </td>
                {priced ? (
                  <>
                    <td className="px-2 py-3">
                      <DCurrencyInput
                        aria-label={copy('Price per unit')}
                        value={line.price}
                        onValueChange={(price) => update(line.key, { price })}
                        hint={perBase ? `= ${money(perBase)} / ${baseUnit}` : undefined}
                      />
                    </td>
                    <td className="px-2 py-3 tabular-nums">{total}</td>
                  </>
                ) : null}
                <td className="px-2 py-3">
                  <div className="flex justify-end gap-1">
                    <DButton
                      variant="ghost"
                      size="sm"
                      aria-label={copy('Confirm item')}
                      disabled={!lineComplete(line, priced)}
                      leftIcon={
                        <Check className="size-4 text-[var(--color-success)]" aria-hidden="true" />
                      }
                      onClick={() => update(line.key, { confirmed: true })}
                    />
                    <DButton
                      variant="ghost"
                      size="sm"
                      aria-label={copy('Cancel')}
                      leftIcon={<X className="size-4" aria-hidden="true" />}
                      onClick={() => cancel(line)}
                    />
                  </div>
                </td>
              </tr>,
            ];
            if (showMeasured)
              rows.push(
                <tr key={`${line.key}-measured`} className="bg-[var(--color-brand)]/5">
                  <td colSpan={columns} className="px-4 pb-3">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
                      <DDecimalInput
                        label={copy('Measured amount (optional)')}
                        value={line.measured}
                        scale={4}
                        suffix={baseUnit}
                        onValueChange={(value) => update(line.key, { measured: value })}
                      />
                      <p className="pb-2 text-xs leading-5 text-[var(--color-text-muted)]">
                        {copy(
                          '{unit} is an approximate unit. Enter the weighed amount to replace the estimate.',
                          { unit: option.label },
                        )}
                      </p>
                    </div>
                  </td>
                </tr>,
              );
            return rows;
          })}
        </tbody>
      </table>
      {pending > 0 ? (
        <p role="status" className="px-4 py-2 text-sm text-[var(--color-text-muted)]">
          {copy('{count} unconfirmed rows', { count: String(pending) })}
        </p>
      ) : null}
      {priced ? (
        <p className="border-t border-[var(--color-border)] px-4 py-3 text-right text-sm font-semibold">
          {copy('Total of filled rows {total}', { total: money(orderTotal(confirmed)) })}
        </p>
      ) : null}
    </div>
  );
}
