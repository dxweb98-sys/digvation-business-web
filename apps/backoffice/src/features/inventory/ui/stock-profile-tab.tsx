import {
  DButton,
  DConnectionError,
  DDecimalInput,
  DInfoNote,
  DInput,
  DRadio,
  DSelect,
  DSkeleton,
  DToggle,
} from '@digvation/ui';
import { ArrowRightLeft, Lock, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { RecordInfoTile } from '../../../shared/ui/record-dialog';
import type { StockMeasureType, StockTrackingMethod, StockUnitType } from '../api/inventory-api';
import type { ItemStockProfiles, StockTarget } from '../api/use-item-stock-profiles';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import {
  STANDARD_PREFIX,
  addUnitDraft,
  changeMeasure,
  draftBaseUnit,
  isDraftDirty,
  minimumIssue,
  removeUnitDraft,
  unitIssue,
  type StockProfileDraft,
  type StockUnitDraft,
} from '../model/stock-profile-draft';
import { MEASURE_TYPES, STANDARD_UNITS } from '../model/stock-units';
import { unitChainLines } from '../model/unit-chain';
import { CopyStockSettingsDialog } from './copy-stock-settings-dialog';
import { ItemStockStrip, PendingTrackingNote } from './item-stock-strip';

export interface StockLocation {
  id: string;
  name: string;
}

const MEASURE_LABEL: Record<StockMeasureType, string> = {
  WEIGHT: 'Weight',
  VOLUME: 'Volume',
  LENGTH: 'Length',
  COUNT: 'Count',
};

const UNIT_TYPE_LABEL: Record<StockUnitType, string> = {
  FIXED: 'Fixed',
  APPROXIMATE: 'Approximate (≈)',
  BULK: 'Bulk',
};

function PanelHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--color-text)]">{title}</h3>
      {description ? (
        <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      ) : null}
    </div>
  );
}

/** A selectable option card built from DRadio (the Design System has no radio card yet). */
function OptionCard({
  name,
  checked,
  title,
  description,
  disabled,
  onSelect,
}: {
  name: string;
  checked: boolean;
  title: string;
  description: string;
  disabled: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
        checked
          ? 'border-[var(--color-brand)] bg-[var(--color-brand)]/5'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]'
      } ${disabled ? '' : 'cursor-pointer'}`}
    >
      <DRadio
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="mt-0.5"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          {title}
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
          {description}
        </span>
      </span>
    </label>
  );
}

function TrackingToggle({
  checked,
  readOnly,
  onChange,
}: {
  checked: boolean;
  readOnly: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { copy } = useInventoryLocalization();
  return (
    <div className="flex items-start gap-3">
      <DToggle
        checked={checked}
        disabled={readOnly}
        ariaLabel={copy('Track stock for this item')}
        onChange={onChange}
        className="mt-0.5"
      />
      <div>
        <p className="text-sm font-semibold text-[var(--color-text)]">
          {copy('Track stock for this item')}
        </p>
        <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(
            'Turn on for items you need to know when they run out, like dye or keratin. Turn off for small items like tissue.',
          )}
        </p>
      </div>
    </div>
  );
}

function TrackingChoice({
  targetKey,
  value,
  readOnly,
  onChange,
}: {
  targetKey: string;
  value: StockTrackingMethod;
  readOnly: boolean;
  onChange: (value: StockTrackingMethod) => void;
}) {
  const { copy } = useInventoryLocalization();
  const options: Array<{ value: StockTrackingMethod; title: string; description: string }> = [
    {
      value: 'PER_TRANSACTION',
      title: 'Reduce automatically when used',
      description: 'Stock goes down each time the item is sold or used in a service.',
    },
    {
      value: 'PERIODIC',
      title: 'Count from stock count',
      description:
        'Usage is worked out from the difference when stock is counted. Good for cotton or sachet shampoo.',
    },
  ];
  return (
    <div className="space-y-3">
      <PanelHeading
        title={copy('How stock goes down')}
        description={copy('Choose how this item reduces stock.')}
      />
      <div
        role="radiogroup"
        aria-label={copy('How stock goes down')}
        className="grid gap-2 md:grid-cols-2"
      >
        {options.map((option) => (
          <OptionCard
            key={option.value}
            name={`stock-tracking-${targetKey}`}
            checked={value === option.value}
            title={copy(option.title)}
            description={copy(option.description)}
            disabled={readOnly}
            onSelect={() => onChange(option.value)}
          />
        ))}
      </div>
      <p className="text-xs leading-5 text-[var(--color-text-muted)]">
        {copy(
          'A switch between Per transaction and Periodic takes effect when the next stock count is posted.',
        )}
      </p>
    </div>
  );
}

function UnitRow({
  unit,
  units,
  draft,
  readOnly,
  showIssues,
  onChange,
  onRemove,
}: {
  unit: StockUnitDraft;
  units: readonly StockUnitDraft[];
  draft: StockProfileDraft;
  readOnly: boolean;
  showIssues: boolean;
  onChange: (change: Partial<StockUnitDraft>) => void;
  onRemove: () => void;
}) {
  const { copy } = useInventoryLocalization();
  const issue = showIssues ? unitIssue(unit) : null;
  const ofOptions = [
    ...STANDARD_UNITS[draft.measureType].map(({ unit: standard }) => ({
      value: `${STANDARD_PREFIX}${standard}`,
      label: standard,
    })),
    ...units
      .filter((other) => other.key !== unit.key && other.name.trim())
      .map((other) => ({ value: other.key, label: other.name.trim() })),
  ];
  return (
    <li className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_7rem_8rem_minmax(0,1fr)_auto] md:items-start">
        <DInput
          label={copy('Unit name')}
          value={unit.name}
          maxLength={32}
          disabled={readOnly}
          error={
            issue === 'UNIT_NAME' ? copy('Enter a unit name of up to 32 characters.') : undefined
          }
          onChange={(name) => onChange({ name })}
        />
        <DDecimalInput
          label={copy('Contains')}
          value={unit.quantity}
          scale={4}
          disabled={readOnly}
          error={
            issue === 'UNIT_QUANTITY'
              ? copy('Contains must be greater than zero, with up to 4 decimals. Example: 60')
              : undefined
          }
          onValueChange={(quantity) => onChange({ quantity })}
        />
        <DSelect
          label={copy('Of unit')}
          value={unit.of}
          options={ofOptions}
          disabled={readOnly}
          onValueChange={(of) => (of === null ? undefined : onChange({ of: String(of) }))}
        />
        <DSelect
          label={copy('Unit type')}
          value={unit.unitType}
          options={(Object.keys(UNIT_TYPE_LABEL) as StockUnitType[]).map((value) => ({
            value,
            label: copy(UNIT_TYPE_LABEL[value]),
          }))}
          disabled={readOnly}
          onValueChange={(value) =>
            value === null ? undefined : onChange({ unitType: value as StockUnitType })
          }
        />
        {readOnly ? null : (
          <DButton
            variant="ghost"
            size="sm"
            aria-label={copy('Remove unit')}
            className="md:mt-6"
            leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
            onClick={onRemove}
          />
        )}
      </div>
    </li>
  );
}

function UnitsSection({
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
  const locked = Boolean(draft.profile?.locked);
  const base = draftBaseUnit(draft);
  const chain = unitChainLines(
    draft.units,
    new Map(STANDARD_UNITS[draft.measureType].map(({ unit, factor }) => [unit, factor])),
    base,
    locale,
  );
  const updateUnit = (key: string, change: Partial<StockUnitDraft>) =>
    onChange({
      ...draft,
      units: draft.units.map((unit) => (unit.key === key ? { ...unit, ...change } : unit)),
    });
  return (
    <div className="space-y-3">
      <PanelHeading
        title={copy('Units')}
        description={copy('Stock is kept in the base unit. Packaging units convert to it.')}
      />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <DSelect
          label={copy('Measured by')}
          value={draft.measureType}
          options={MEASURE_TYPES.map((value) => ({ value, label: copy(MEASURE_LABEL[value]) }))}
          disabled={locked || readOnly}
          hint={
            locked
              ? copy('Locked after the first stock movement.')
              : copy('The base unit follows the measure and cannot be chosen.')
          }
          onValueChange={(value) =>
            value === null ? undefined : onChange(changeMeasure(draft, value as StockMeasureType))
          }
        />
        <RecordInfoTile
          label={copy('Base unit')}
          value={
            <span className="inline-flex items-center gap-1.5">
              {base}
              {locked ? (
                <Lock
                  className="size-3.5 text-[var(--color-text-muted)]"
                  aria-label={copy('Locked')}
                />
              ) : null}
            </span>
          }
        />
      </div>

      {draft.units.length || !readOnly ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            {copy('Packaging units')}
          </p>
          {draft.units.length ? (
            <ul className="space-y-2">
              {draft.units.map((unit) => (
                <UnitRow
                  key={unit.key}
                  unit={unit}
                  units={draft.units}
                  draft={draft}
                  readOnly={readOnly}
                  showIssues={showIssues}
                  onChange={(change) => updateUnit(unit.key, change)}
                  onRemove={() => onChange(removeUnitDraft(draft, unit.key))}
                />
              ))}
            </ul>
          ) : null}
          {readOnly ? null : (
            <DButton
              variant="outline"
              size="sm"
              leftIcon={<Plus className="size-4" />}
              onClick={() => onChange(addUnitDraft(draft))}
            >
              {copy('Add packaging unit')}
            </DButton>
          )}
        </div>
      ) : null}

      {chain.length ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 px-3.5 py-3">
          <ArrowRightLeft
            className="mt-0.5 size-4 shrink-0 text-[var(--color-brand)]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
              {copy('Unit chain')}
            </p>
            {chain.map((line) => (
              <p key={line} className="mt-0.5 text-sm font-semibold tabular-nums">
                {line}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      <dl className="grid gap-2 text-xs leading-5 text-[var(--color-text-muted)] sm:grid-cols-3">
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{copy('Fixed')}</dt>
          <dd>{copy('The content never varies. Conversion is exact.')}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{copy('Approximate (≈)')}</dt>
          <dd>{copy('The content varies. Receipts can record the measured amount.')}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{copy('Bulk')}</dt>
          <dd>{copy('Bought in large units, used or sold in any amount.')}</dd>
        </div>
      </dl>
    </div>
  );
}

function MinimumStockSection({
  draft,
  locations,
  readOnly,
  showIssues,
  onChange,
}: {
  draft: StockProfileDraft;
  locations: readonly StockLocation[];
  readOnly: boolean;
  showIssues: boolean;
  onChange: (draft: StockProfileDraft) => void;
}) {
  const { copy } = useInventoryLocalization();
  const base = draftBaseUnit(draft);
  const valueAt = (locationId: string) =>
    draft.minimumStocks.find((entry) => entry.sellingLocationId === locationId);
  const setValue = (locationId: string, quantity: string) => {
    const others = draft.minimumStocks.filter((entry) => entry.sellingLocationId !== locationId);
    onChange({
      ...draft,
      minimumStocks: quantity
        ? [...others, { key: locationId, sellingLocationId: locationId, quantity }]
        : others,
    });
  };
  if (!locations.length) return null;
  return (
    <div className="space-y-3">
      <PanelHeading
        title={copy('Minimum stock')}
        description={copy('Below this amount the item shows Low stock. Set per location.')}
      />
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
          <span>{copy('Location')}</span>
          <span>{copy('Minimum stock')}</span>
        </div>
        {locations.map((location) => {
          const entry = valueAt(location.id);
          const issue = showIssues && entry ? minimumIssue(entry) : null;
          return (
            <div
              key={location.id}
              className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)] items-center gap-2 border-t border-[var(--color-border)] px-3 py-2"
            >
              <span className="min-w-0 truncate text-sm font-medium">{location.name}</span>
              <DDecimalInput
                value={entry?.quantity ?? ''}
                scale={4}
                suffix={base}
                disabled={readOnly}
                aria-label={`${copy('Minimum stock')} ${location.name}`}
                error={
                  issue
                    ? copy('Minimum stock must be 0 or more, with up to 4 decimal places.')
                    : undefined
                }
                onValueChange={(quantity) => setValue(location.id, quantity)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VariantPicker({
  targets,
  active,
  trackedKeys,
  sameSettings,
  canCopy,
  onSelect,
  onCopy,
  showCopy,
}: {
  targets: readonly StockTarget[];
  active: string;
  trackedKeys: ReadonlySet<string>;
  sameSettings: boolean;
  canCopy: boolean;
  showCopy: boolean;
  onSelect: (key: string) => void;
  onCopy: () => void;
}) {
  const { copy } = useInventoryLocalization();
  return (
    <div className="space-y-2">
      <DSelect
        label={copy('Set for variant')}
        value={active}
        options={targets.map((target) => ({
          value: target.key,
          label: `${target.name} · ${trackedKeys.has(target.key) ? copy('Tracked') : copy('Not tracked')}`,
        }))}
        hint={
          sameSettings
            ? copy('All {count} variants use the same settings.', { count: targets.length })
            : undefined
        }
        onValueChange={(key) => (key === null ? undefined : onSelect(String(key)))}
      />
      {showCopy ? (
        <DButton variant="outline" size="sm" disabled={!canCopy} onClick={onCopy}>
          {copy('Copy to other variants')}
        </DButton>
      ) : null}
    </div>
  );
}

/**
 * Catalog item "Stok" tab (P1 to P4). Catalog stays the item authority; this tab reads and
 * writes Inventory stock profiles only. Saving happens with the dialog's Save button.
 */
export function StockProfileTab({
  stock,
  targets,
  locations,
  readOnly,
  showIssues,
  activeTarget,
  onActiveTargetChange,
  onCopied,
  onCopyFailed,
}: {
  stock: ItemStockProfiles;
  targets: readonly StockTarget[];
  locations: readonly StockLocation[];
  readOnly: boolean;
  showIssues: boolean;
  activeTarget: string;
  onActiveTargetChange: (key: string) => void;
  onCopied: (count: number) => void;
  onCopyFailed: (error: unknown, baseUnit: string) => void;
}) {
  const { copy } = useInventoryLocalization();
  const [copyOpen, setCopyOpen] = useState(false);
  const [openingQuantities, setOpeningQuantities] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const hasVariants = targets.some((target) => target.variantId !== null);
  const target = targets.find((candidate) => candidate.key === activeTarget) ?? targets[0];

  let body: ReactNode;
  if (stock.loading || !targets.length) {
    body = <DSkeleton height={160} count={3} />;
  } else if (stock.failed) {
    body = <DConnectionError onRetry={stock.retry} />;
  } else if (!target) {
    body = null;
  } else {
    const draft = stock.draftOf(target.key);
    const tracked = Boolean(draft && draft.trackingMethod !== 'NOT_TRACKED');
    const toggle = (
      <TrackingToggle
        checked={tracked}
        readOnly={readOnly}
        onChange={(on) => {
          if (!draft) {
            if (on) stock.startTracking(target.key);
          } else {
            stock.setDraft(target.key, {
              ...draft,
              trackingMethod: on ? 'PER_TRANSACTION' : 'NOT_TRACKED',
            });
          }
        }}
      />
    );
    body =
      draft && tracked ? (
        <>
          {toggle}
          <DInfoNote variant="info" title={copy('Stock is only right once filled in')}>
            {copy(
              'Fill in opening stock and record goods received so the numbers match what is on the shelf.',
            )}
          </DInfoNote>
          {draft.profile ? (
            <ItemStockStrip
              profile={draft.profile}
              quantity={openingQuantities[target.key] ?? ''}
              onQuantityChange={(value) =>
                setOpeningQuantities((current) => ({ ...current, [target.key]: value }))
              }
            />
          ) : (
            <div className="space-y-3">
              <DDecimalInput
                label={copy('Current stock')}
                value={openingQuantities[target.key] ?? ''}
                scale={4}
                onValueChange={(value) =>
                  setOpeningQuantities((current) => ({ ...current, [target.key]: value }))
                }
              />
              <p className="text-sm text-[var(--color-text-muted)]">
                {copy('Save stock settings first, then confirm opening stock separately.')}
              </p>
              {!readOnly ? (
                <DButton
                  variant="outline"
                  loading={savingProfile}
                  disabled={stock.hasIssues}
                  onClick={() => {
                    setSavingProfile(true);
                    void stock
                      .saveAll()
                      .catch((error) => onCopyFailed(error, draftBaseUnit(draft)))
                      .finally(() => setSavingProfile(false));
                  }}
                >
                  {copy('Save stock settings')}
                </DButton>
              ) : null}
            </div>
          )}
          <TrackingChoice
            targetKey={target.key}
            value={draft.trackingMethod}
            readOnly={readOnly}
            onChange={(trackingMethod) => stock.setDraft(target.key, { ...draft, trackingMethod })}
          />
          <PendingTrackingNote profile={draft.profile} />
          <UnitsSection
            draft={draft}
            readOnly={readOnly}
            showIssues={showIssues}
            onChange={(next) => stock.setDraft(target.key, next)}
          />
          <MinimumStockSection
            draft={draft}
            locations={locations}
            readOnly={readOnly}
            showIssues={showIssues}
            onChange={(next) => stock.setDraft(target.key, next)}
          />
        </>
      ) : (
        toggle
      );
  }

  const trackedKeys = new Set(
    targets
      .filter((candidate) => {
        const saved = stock.saved.get(candidate.key);
        return saved && saved.trackingMethod !== 'NOT_TRACKED';
      })
      .map((candidate) => candidate.key),
  );
  const activeDraft = target ? stock.draftOf(target.key) : null;
  const settingsKey = (key: string) => {
    const draft = stock.draftOf(key);
    return draft
      ? JSON.stringify([
          draft.trackingMethod,
          draft.measureType,
          draft.units.map(({ name, quantity, of, unitType }) => [name, quantity, of, unitType]),
        ])
      : null;
  };
  const sameSettings =
    targets.length > 1 &&
    settingsKey(targets[0]?.key ?? '') !== null &&
    targets.every((candidate) => settingsKey(candidate.key) === settingsKey(targets[0]?.key ?? ''));
  const canCopy = Boolean(
    target &&
    stock.saved.has(target.key) &&
    activeDraft &&
    !isDraftDirty(activeDraft) &&
    targets.length > 1,
  );

  return (
    <section className="space-y-6 p-5">
      {hasVariants && target ? (
        <VariantPicker
          targets={targets}
          active={target.key}
          trackedKeys={trackedKeys}
          sameSettings={sameSettings}
          canCopy={canCopy}
          showCopy={!readOnly}
          onSelect={onActiveTargetChange}
          onCopy={() => setCopyOpen(true)}
        />
      ) : null}
      {body}
      {target && copyOpen ? (
        <CopyStockSettingsDialog
          source={target}
          targets={targets.filter((candidate) => candidate.key !== target.key)}
          onClose={() => setCopyOpen(false)}
          onCopy={async (keys) => {
            try {
              const count = await stock.copyTo(target.key, keys);
              setCopyOpen(false);
              onCopied(count);
            } catch (error) {
              onCopyFailed(error, stock.saved.get(target.key)?.baseUnit ?? '');
            }
          }}
        />
      ) : null}
    </section>
  );
}
