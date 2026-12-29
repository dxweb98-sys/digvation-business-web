import { DAutocomplete, DButton, DDecimalInput, DDialog, DSelect } from '@digvation/ui';
import { Package } from 'lucide-react';
import { useState } from 'react';

import { useInventoryLocalization } from '../localization/use-inventory-localization';
import {
  STANDARD_PREFIX,
  draftBaseUnit,
  type StockProfileDraft,
  type StockUnitDraft,
} from '../model/stock-profile-draft';
import { STANDARD_UNITS, formatQuantity, isPositiveStockDecimal } from '../model/stock-units';
import { unitFactorToBase, unitLoops } from '../model/unit-chain';

/** Add or edit one packaging unit; nothing reaches the draft until it is confirmed. */
export function PackagingDialog({
  draft,
  initial,
  fresh,
  variantName,
  suggestions,
  onClose,
  onConfirm,
}: {
  draft: StockProfileDraft;
  initial: StockUnitDraft;
  fresh: boolean;
  variantName?: string | undefined;
  suggestions: readonly string[];
  onClose: () => void;
  onConfirm: (unit: StockUnitDraft) => void;
}) {
  const { copy, locale } = useInventoryLocalization();
  const [unit, setUnit] = useState(initial);
  const base = draftBaseUnit(draft);
  const name = unit.name.trim();
  const factors = new Map(
    STANDARD_UNITS[draft.measureType].map((standard) => [standard.unit, standard.factor]),
  );
  const units = fresh
    ? [...draft.units, unit]
    : draft.units.map((existing) => (existing.key === unit.key ? unit : existing));
  const others = draft.units.filter((other) => other.key !== unit.key);
  const reference = unit.of.startsWith(STANDARD_PREFIX)
    ? null
    : others.find((other) => other.key === unit.of);
  const referenceName = reference?.name.trim() ?? unit.of.slice(STANDARD_PREFIX.length);
  const labelOf = (key: string) =>
    key.startsWith(STANDARD_PREFIX)
      ? key.slice(STANDARD_PREFIX.length)
      : (units.find((candidate) => candidate.key === key)?.name.trim() ?? '');

  const loops = unitLoops(unit, units);
  const duplicate = others.some((other) => other.name.trim().toLowerCase() === name.toLowerCase());
  const quantityInvalid = unit.quantity !== '' && !isPositiveStockDecimal(unit.quantity);
  const issue = loops
    ? copy('1 {name} already holds {quantity} {unit}. Choose a unit other than {name}.', {
        name: referenceName,
        quantity: formatQuantity(reference!.quantity, locale),
        unit: labelOf(reference!.of),
      })
    : quantityInvalid
      ? copy('The amount per packaging must be more than 0.')
      : duplicate
        ? copy('Another packaging already has this name.')
        : name.length > 32
          ? copy('Enter a unit name of up to 32 characters.')
          : null;
  const factor = issue ? null : unitFactorToBase(unit, units, factors);
  const referenceFactor = reference ? unitFactorToBase(reference, units, factors) : null;
  const ready = Boolean(name && factor && !issue);

  return (
    <DDialog
      open
      onClose={onClose}
      size="md"
      title={copy(fresh ? 'Add packaging' : 'Edit packaging')}
      description={
        variantName
          ? copy('Variant {variant} · Base unit {unit}', { variant: variantName, unit: base })
          : copy('Base unit {unit}', { unit: base })
      }
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Cancel')}
          </DButton>
          <DButton disabled={!ready} onClick={() => onConfirm({ ...unit, name })}>
            {copy(fresh ? 'Add this packaging' : 'Save changes')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <DAutocomplete
          label={copy('Packaging')}
          value={unit.name || null}
          options={[...new Set([...(unit.name ? [unit.name] : []), ...suggestions])].map(
            (option) => ({ value: option, label: option }),
          )}
          allowCreate
          onCreateOption={(created) => setUnit({ ...unit, name: created.trim() })}
          onChange={(value) => setUnit({ ...unit, name: value === null ? '' : String(value) })}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DDecimalInput
            label={copy('Amount per packaging')}
            value={unit.quantity}
            scale={4}
            error={quantityInvalid ? ' ' : undefined}
            onValueChange={(quantity) => setUnit({ ...unit, quantity })}
          />
          <DSelect
            label={copy('Amount unit')}
            value={unit.of}
            options={[
              ...STANDARD_UNITS[draft.measureType].map((standard) => ({
                value: `${STANDARD_PREFIX}${standard.unit}`,
                label: standard.unit,
              })),
              ...others
                .filter((other) => other.name.trim())
                .map((other) => ({ value: other.key, label: other.name.trim() })),
            ]}
            onValueChange={(of) => (of === null ? undefined : setUnit({ ...unit, of: String(of) }))}
          />
        </div>
        {issue ? (
          <p
            role="alert"
            className="rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_7%,transparent)] p-4 text-sm text-[var(--color-danger)]"
          >
            {issue}
          </p>
        ) : factor ? (
          <div className="flex items-center gap-3 rounded-xl bg-[var(--color-surface-muted)] p-4">
            <Package className="size-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {copy('Equals per {name}', { name: name || copy('Packaging') })}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {formatQuantity(unit.quantity, locale)} {referenceName}
                {referenceFactor ? ` × ${formatQuantity(referenceFactor, locale)} ${base}` : ''}
              </p>
            </div>
            <strong className="text-base whitespace-nowrap text-[var(--color-brand)] tabular-nums">
              {formatQuantity(factor, locale)} {base}
            </strong>
          </div>
        ) : null}
      </div>
    </DDialog>
  );
}
