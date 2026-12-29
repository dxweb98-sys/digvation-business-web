import { DButton, DConfirmDialog } from '@digvation/ui';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useInventoryLocalization } from '../localization/use-inventory-localization';
import {
  STANDARD_PREFIX,
  addUnitDraft,
  draftBaseUnit,
  removeUnitDraft,
  unitDependents,
  type StockProfileDraft,
  type StockUnitDraft,
} from '../model/stock-profile-draft';
import { STANDARD_UNITS, formatQuantity } from '../model/stock-units';
import { unitFactorToBase } from '../model/unit-chain';
import { PackagingDialog } from './packaging-dialog';
import './stock-packaging-table.css';

/** Packaging units of one profile. Add, edit and delete each happen in their own dialog. */
export function StockPackagingTable({
  draft,
  variantName,
  suggestions = [],
  readOnly,
  disabled = false,
  showIssues,
  onChange,
  onDialogOpenChange,
}: {
  draft: StockProfileDraft;
  variantName?: string | undefined;
  /** Packaging names already used on this item, offered when a unit is added. */
  suggestions?: readonly string[];
  readOnly: boolean;
  /** Actions stay in place but cannot be used while a save runs. */
  disabled?: boolean;
  showIssues: boolean;
  onChange: (draft: StockProfileDraft) => void;
  onDialogOpenChange?: ((open: boolean) => void) | undefined;
}) {
  const { copy, locale } = useInventoryLocalization();
  const base = draftBaseUnit(draft);
  const factors = new Map(
    STANDARD_UNITS[draft.measureType].map(({ unit, factor }) => [unit, factor]),
  );
  // The unit being added or edited is kept outside the draft until it is confirmed.
  const [editing, setEditing] = useState<{ unit: StockUnitDraft; fresh: boolean } | null>(null);
  const [removing, setRemoving] = useState<StockUnitDraft | null>(null);

  const dialogOpen = Boolean(editing || removing);
  useEffect(() => {
    onDialogOpenChange?.(dialogOpen);
    return () => onDialogOpenChange?.(false);
  }, [dialogOpen, onDialogOpenChange]);

  const labelOf = (key: string) =>
    key.startsWith(STANDARD_PREFIX)
      ? key.slice(STANDARD_PREFIX.length)
      : (draft.units.find((unit) => unit.key === key)?.name.trim() ?? '');
  const equals = (unit: StockUnitDraft) => {
    const factor = unitFactorToBase(unit, draft.units, factors);
    return factor ? `${formatQuantity(factor, locale)} ${base}` : '';
  };
  const contains = (unit: StockUnitDraft) =>
    `${formatQuantity(unit.quantity, locale)} ${labelOf(unit.of)}`;
  const dependents = removing ? unitDependents(draft, removing.key) : [];
  const others = removing
    ? draft.units.filter((unit) => unit.key !== removing.key).map((unit) => unit.name)
    : [];

  const actions = (unit: StockUnitDraft) =>
    readOnly ? null : (
      <span className="flex justify-end gap-1">
        <DButton
          variant="ghost"
          size="icon"
          className="text-[var(--color-brand)]!"
          aria-label={`${copy('Edit packaging')} ${unit.name}`}
          leftIcon={<Pencil className="size-4" />}
          disabled={disabled}
          onClick={() => setEditing({ unit, fresh: false })}
        />
        <DButton
          variant="ghost"
          size="icon"
          className="text-[var(--color-danger)]!"
          aria-label={`${copy('Remove packaging')} ${unit.name}`}
          leftIcon={<Trash2 className="size-4" />}
          disabled={disabled}
          onClick={() => setRemoving(unit)}
        />
      </span>
    );

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          {copy('Packaging')}{' '}
          <span className="stock-packaging-optional font-normal text-[var(--color-text-muted)]">
            {copy('Optional')}
          </span>
        </h3>
        {readOnly ? null : (
          <DButton
            variant="outline"
            size="sm"
            className="shrink-0 whitespace-nowrap"
            disabled={disabled}
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              const next = addUnitDraft(draft);
              setEditing({ unit: next.units[next.units.length - 1]!, fresh: true });
            }}
          >
            {copy('Add packaging')}
          </DButton>
        )}
      </div>
      {draft.units.length ? (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
          <div className="stock-packaging-head bg-[var(--color-surface-muted)]/60 px-3 py-2 text-xs font-medium text-[var(--color-text-muted)]">
            <span>{copy('Packaging')}</span>
            <span>{copy('Contains')}</span>
            <span>{copy('Equals')}</span>
            <span>{copy('Status')}</span>
            <span />
          </div>
          {draft.units.map((unit) => (
            <div
              key={unit.key}
              className="border-t border-[var(--color-border)] px-3 py-1.5 text-sm first:border-t-0"
            >
              <div className="stock-packaging-wide">
                <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{unit.name}</span>
                <span>{contains(unit)}</span>
                <span className="text-[var(--color-text-muted)]">{equals(unit)}</span>
                {/* Runtime does not say which single unit is used, so a locked profile shows nothing. */}
                <span className="text-[var(--color-text-muted)]">
                  {draft.profile?.locked ? '' : copy('Free to change')}
                </span>
                {actions(unit)}
              </div>
              <div className="stock-packaging-narrow">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-medium">1 {unit.name}</span>
                  <span className="block text-[var(--color-text-muted)]">
                    {unit.of.startsWith(STANDARD_PREFIX)
                      ? contains(unit)
                      : `${contains(unit)} = ${equals(unit)}`}
                  </span>
                </span>
                {actions(unit)}
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {showIssues && draft.units.some((unit) => !unit.name.trim()) ? (
        <p role="alert" className="text-xs text-[var(--color-danger)]">
          {copy('Enter a unit name of up to 32 characters.')}
        </p>
      ) : null}
      {editing ? (
        <PackagingDialog
          draft={draft}
          initial={editing.unit}
          fresh={editing.fresh}
          variantName={variantName}
          suggestions={suggestions}
          onClose={() => setEditing(null)}
          onConfirm={(unit) => {
            onChange({
              ...draft,
              units: editing.fresh
                ? [...draft.units, unit]
                : draft.units.map((existing) => (existing.key === unit.key ? unit : existing)),
            });
            setEditing(null);
          }}
        />
      ) : null}
      {removing ? (
        <DConfirmDialog
          open
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            if (!dependents.length) onChange(removeUnitDraft(draft, removing.key));
            setRemoving(null);
          }}
          variant={dependents.length ? 'primary' : 'danger'}
          title={copy('Delete packaging {name}?', { name: removing.name })}
          message={
            dependents.length
              ? copy('{names} is counted from {name}. Change or delete {names} first.', {
                  names: dependents.map((unit) => unit.name).join(', '),
                  name: removing.name,
                })
              : [
                  variantName
                    ? copy('Packaging {name} will be removed from variant {variant}.', {
                        name: removing.name,
                        variant: variantName,
                      })
                    : copy('Packaging {name} will be removed from this item.', {
                        name: removing.name,
                      }),
                  others.length
                    ? copy('Packaging {names} stays available.', { names: others.join(', ') })
                    : '',
                ].join(' ')
          }
          confirmLabel={copy(dependents.length ? 'Understood' : 'Delete packaging')}
          cancelLabel={copy('Cancel')}
        />
      ) : null}
    </section>
  );
}
