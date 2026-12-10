import { DAutocomplete, DButton, DCurrencyInput, DDecimalInput, DSelect } from '@digvation/ui';
import { useQueries } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';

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
import { isPositiveStockDecimal } from '../model/stock-units';
import { useStockScreen } from './stock-ui';

export interface LineDraft {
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
  return profiles;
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

/** Complete when every line has an item and a positive quantity (and a price when priced). */
export function linesComplete(lines: readonly LineDraft[], priced: boolean) {
  return (
    lines.length > 0 &&
    lines.every(
      (l) =>
        l.stockProfileId &&
        isPositiveStockDecimal(l.quantity) &&
        (!priced || isPositiveStockDecimal(l.price)),
    )
  );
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

/**
 * Stock document lines in the two-row layout (decision 21): item and variant, then quantity,
 * unit, and (with cost access, when priced) the price. The unit shows its base equivalent and the
 * price its cost per base unit (decision 7); an approximate unit reads "≈" and offers the measured
 * amount on receipts (D3).
 */
export function DocumentLines({
  lines,
  items,
  profiles,
  priced,
  measured = false,
  onChange,
}: {
  lines: LineDraft[];
  /** Tracked stock rows the user may choose from. */
  items: readonly StockRow[];
  profiles: ReadonlyMap<string, StockProfile>;
  priced: boolean;
  measured?: boolean;
  onChange: (lines: LineDraft[]) => void;
}) {
  const { copy, locale, money } = useStockScreen();
  const catalogItems = [...new Map(items.map((row) => [row.catalogItemId, row])).values()];
  const variantsOf = (catalogItemId: string | null) =>
    items.filter((row) => row.catalogItemId === catalogItemId && row.catalogVariantId);
  const hasVariants = lines.some((line) => variantsOf(line.catalogItemId).length > 0);
  const update = (key: string, change: Partial<LineDraft>) =>
    onChange(
      lines.map((line) => (line.key === key ? { ...line, ...change, error: undefined } : line)),
    );
  const chooseItem = (line: LineDraft, catalogItemId: string | null) => {
    const own = items.find((row) => row.catalogItemId === catalogItemId && !row.catalogVariantId);
    update(line.key, {
      catalogItemId,
      stockProfileId: own?.stockProfileId ?? null,
      unit: '',
      measured: '',
    });
  };
  const used = new Set(lines.map((line) => line.stockProfileId));

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {lines.map((line) => {
          const variants = variantsOf(line.catalogItemId);
          const { options, option, baseUnit } = unitOptionOf(line, profiles);
          const base = baseQuantityPreview(line.quantity, option);
          const perBase = costPerBaseUnitPreview(line.price, line.quantity, base);
          const showMeasured = measured && option?.approximate;
          return (
            <li
              key={line.key}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
            >
              <div
                className={`grid items-start gap-3 ${hasVariants ? 'grid-cols-1 sm:grid-cols-[minmax(0,1fr)_8rem_auto]' : 'grid-cols-[minmax(0,1fr)_auto]'}`}
              >
                <DAutocomplete
                  label={copy('Item')}
                  value={line.catalogItemId}
                  options={catalogItems
                    .filter(
                      (row) =>
                        row.catalogItemId === line.catalogItemId ||
                        variantsOf(row.catalogItemId).some((v) => !used.has(v.stockProfileId)) ||
                        (!row.catalogVariantId && !used.has(row.stockProfileId)),
                    )
                    .map((row) => ({ value: row.catalogItemId, label: row.itemName }))}
                  onChange={(value) => chooseItem(line, value === null ? null : String(value))}
                />
                {hasVariants ? (
                  variants.length ? (
                    <DSelect
                      label={copy('Variant')}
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
                  ) : (
                    <div aria-hidden="true" className="hidden sm:block" />
                  )
                ) : null}
                <DButton
                  variant="ghost"
                  size="sm"
                  aria-label={copy('Remove item')}
                  className="mt-6 justify-self-end"
                  disabled={lines.length === 1}
                  leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
                  onClick={() => onChange(lines.filter((l) => l.key !== line.key))}
                />
              </div>
              <div
                className={`mt-3 grid items-start gap-3 ${priced ? 'grid-cols-1 sm:grid-cols-[8rem_9rem_14rem]' : 'grid-cols-[8rem_9rem]'}`}
              >
                <DDecimalInput
                  label={copy('Quantity')}
                  value={line.quantity}
                  scale={4}
                  error={line.error}
                  onValueChange={(quantity) => update(line.key, { quantity })}
                />
                <DSelect
                  label={copy('Unit of measure')}
                  clearable={false}
                  value={option?.value ?? null}
                  disabled={!options.length}
                  options={options.map((o: LineUnitOption) => ({ value: o.value, label: o.label }))}
                  hint={
                    base && option && option.factorToBase !== '1'
                      ? `${option.approximate ? '' : '= '}${quantityText(base, baseUnit, locale, option.approximate)}`
                      : undefined
                  }
                  onValueChange={(value) =>
                    value === null ? undefined : update(line.key, { unit: String(value) })
                  }
                />
                {priced ? (
                  <DCurrencyInput
                    label={copy('Price per {unit}', { unit: option?.label ?? baseUnit })}
                    value={line.price}
                    onValueChange={(price) => update(line.key, { price })}
                    hint={perBase ? `= ${money(perBase)} / ${baseUnit}` : undefined}
                  />
                ) : null}
              </div>
              {showMeasured ? (
                <div className="mt-3 grid grid-cols-1 items-end gap-3 border-t border-[var(--color-border)] pt-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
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
              ) : null}
            </li>
          );
        })}
      </ul>
      <DButton
        variant="outline"
        size="sm"
        leftIcon={<Plus className="size-4" aria-hidden="true" />}
        onClick={() => onChange([...lines, emptyLine()])}
      >
        {copy('Add item')}
      </DButton>
    </div>
  );
}
