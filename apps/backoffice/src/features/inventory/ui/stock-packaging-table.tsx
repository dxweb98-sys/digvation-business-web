import { DBadge, DButton, DDecimalInput, DInput, DSelect } from '@digvation/ui';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { useInventoryLocalization } from '../localization/use-inventory-localization';
import {
  STANDARD_PREFIX,
  addUnitDraft,
  removeUnitDraft,
  unitIssue,
  draftBaseUnit,
  type StockProfileDraft,
  type StockUnitDraft,
} from '../model/stock-profile-draft';
import { STANDARD_UNITS, formatQuantity } from '../model/stock-units';
import { unitFactorToBase, unitLoops } from '../model/unit-chain';

/** Packaging units of one profile: a table with inline add and edit (Runtime validates every rule). */
export function StockPackagingTable({
  draft,
  readOnly,
  showIssues,
  onChange,
}: {
  draft: StockProfileDraft;
  readOnly: boolean;
  showIssues: boolean;
  onChange: (draft: StockProfileDraft) => void;
}) {
  const { copy, locale } = useInventoryLocalization();
  const base = draftBaseUnit(draft);
  const factors = new Map(
    STANDARD_UNITS[draft.measureType].map(({ unit, factor }) => [unit, factor]),
  );
  const [editing, setEditing] = useState<{ key: string; before: StockUnitDraft | null } | null>(
    null,
  );
  const [confirmed, setConfirmed] = useState(false);

  const labelOf = (key: string) =>
    key.startsWith(STANDARD_PREFIX)
      ? key.slice(STANDARD_PREFIX.length)
      : (draft.units.find((unit) => unit.key === key)?.name.trim() ?? '');
  const update = (key: string, change: Partial<StockUnitDraft>) =>
    onChange({
      ...draft,
      units: draft.units.map((unit) => (unit.key === key ? { ...unit, ...change } : unit)),
    });
  const startAdd = () => {
    const next = addUnitDraft(draft);
    onChange(next);
    setConfirmed(false);
    setEditing({ key: next.units[next.units.length - 1]!.key, before: null });
  };
  const cancel = () => {
    if (!editing) return;
    onChange(
      editing.before
        ? {
            ...draft,
            units: draft.units.map((unit) => (unit.key === editing.key ? editing.before! : unit)),
          }
        : removeUnitDraft(draft, editing.key),
    );
    setEditing(null);
  };
  const confirm = () => {
    setConfirmed(true);
    const unit = draft.units.find((candidate) => candidate.key === editing?.key);
    if (!unit || unitIssue(unit) || problemOf(unit)) return;
    setEditing(null);
  };
  const problemOf = (unit: StockUnitDraft) => {
    if (unitLoops(unit, draft.units)) {
      return copy(
        'Packaging is counted from {unit}. Pick another unit so they do not depend on each other.',
        { unit: labelOf(unit.of) },
      );
    }
    const name = unit.name.trim().toLowerCase();
    return name &&
      draft.units.some(
        (other) => other.key !== unit.key && other.name.trim().toLowerCase() === name,
      )
      ? copy('Another packaging already has this name.')
      : null;
  };

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          {copy('Packaging')}{' '}
          <span className="font-normal text-[var(--color-text-muted)]">{copy('Optional')}</span>
        </h3>
        {readOnly || editing ? null : (
          <DButton
            variant="outline"
            size="sm"
            leftIcon={<Plus className="size-4" />}
            onClick={startAdd}
          >
            {copy('Add packaging')}
          </DButton>
        )}
      </div>
      {draft.units.length ? (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
          <div className="grid grid-cols-[1.2fr_1.2fr_1fr_0.9fr_5.5rem] gap-2 bg-[var(--color-surface-muted)]/60 px-3 py-2 text-xs font-medium text-[var(--color-text-muted)]">
            <span>{copy('Packaging')}</span>
            <span>{copy('Contains')}</span>
            <span>{copy('Equals')}</span>
            <span>{copy('Status')}</span>
            <span />
          </div>
          {draft.units.map((unit) => {
            const factor = unitFactorToBase(unit, draft.units, factors);
            const equals = factor ? `${formatQuantity(factor, locale)} ${base}` : '–';
            const isEditing = editing?.key === unit.key;
            const issue = (showIssues || confirmed) && isEditing ? unitIssue(unit) : null;
            const problem = isEditing && confirmed ? problemOf(unit) : null;
            if (isEditing) {
              const ofOptions = [
                ...STANDARD_UNITS[draft.measureType].map(({ unit: standard }) => ({
                  value: `${STANDARD_PREFIX}${standard}`,
                  label: standard,
                })),
                ...draft.units
                  .filter((other) => other.key !== unit.key && other.name.trim())
                  .map((other) => ({ value: other.key, label: other.name.trim() })),
              ];
              return (
                <div
                  key={unit.key}
                  className="border-t border-[var(--color-border)] bg-[var(--color-surface-muted)]/30 px-3 py-3"
                >
                  <div className="grid grid-cols-[1.2fr_0.8fr_1fr_1fr_5.5rem] items-start gap-2">
                    <DInput
                      aria-label={copy('Unit name')}
                      value={unit.name}
                      maxLength={32}
                      error={
                        issue === 'UNIT_NAME'
                          ? copy('Enter a unit name of up to 32 characters.')
                          : undefined
                      }
                      onChange={(name) => update(unit.key, { name })}
                    />
                    <DDecimalInput
                      aria-label={copy('Contains')}
                      value={unit.quantity}
                      scale={4}
                      error={
                        issue === 'UNIT_QUANTITY'
                          ? copy(
                              'Contains must be greater than zero, with up to 4 decimals. Example: 60',
                            )
                          : undefined
                      }
                      onValueChange={(quantity) => update(unit.key, { quantity })}
                    />
                    <DSelect
                      aria-label={copy('Of unit')}
                      value={unit.of}
                      options={ofOptions}
                      onValueChange={(of) =>
                        of === null ? undefined : update(unit.key, { of: String(of) })
                      }
                    />
                    <span className="pt-2 text-sm text-[var(--color-text-muted)]">{equals}</span>
                    <span className="flex justify-end gap-1.5 pt-0.5">
                      <DButton
                        variant="soft"
                        size="icon"
                        aria-label={copy('Confirm packaging')}
                        leftIcon={<Check className="size-4" />}
                        onClick={confirm}
                      />
                      <DButton
                        variant="soft"
                        size="icon"
                        aria-label={copy('Cancel packaging')}
                        leftIcon={<X className="size-4" />}
                        onClick={cancel}
                      />
                    </span>
                  </div>
                  {problem ? (
                    <p role="alert" className="mt-2 text-xs text-[var(--color-danger)]">
                      {problem}
                    </p>
                  ) : null}
                </div>
              );
            }
            const persisted = draft.profile?.units.find((candidate) => candidate.id === unit.id);
            const saved =
              persisted !== undefined &&
              persisted.name === unit.name.trim() &&
              persisted.quantity === unit.quantity &&
              (persisted.ofUnitId ?? `${STANDARD_PREFIX}${persisted.ofStandardUnit ?? ''}`) ===
                unit.of;
            return (
              <div
                key={unit.key}
                className="grid grid-cols-[1.2fr_1.2fr_1fr_0.9fr_5.5rem] items-center gap-2 border-t border-[var(--color-border)] px-3 py-2.5 text-sm"
              >
                <span className="font-medium">{unit.name}</span>
                <span>{`${formatQuantity(unit.quantity, locale)} ${labelOf(unit.of)}`}</span>
                <span className="text-[var(--color-text-muted)]">{equals}</span>
                <span>
                  {saved ? (
                    <DBadge variant="success" tone="soft">
                      {copy('Unit saved')}
                    </DBadge>
                  ) : (
                    <DBadge variant="warning" tone="soft">
                      {copy('Not saved yet')}
                    </DBadge>
                  )}
                </span>
                {readOnly || editing ? (
                  <span />
                ) : (
                  <span className="flex justify-end gap-1.5">
                    <DButton
                      variant="soft"
                      size="icon"
                      aria-label={copy('Edit packaging')}
                      leftIcon={<Pencil className="size-4" />}
                      onClick={() => {
                        setConfirmed(false);
                        setEditing({ key: unit.key, before: { ...unit } });
                      }}
                    />
                    <DButton
                      variant="soft"
                      size="icon"
                      aria-label={copy('Remove packaging')}
                      leftIcon={<Trash2 className="size-4" />}
                      onClick={() => onChange(removeUnitDraft(draft, unit.key))}
                    />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
