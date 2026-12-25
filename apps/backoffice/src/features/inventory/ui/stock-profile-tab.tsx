import {
  DButton,
  DConnectionError,
  DDecimalInput,
  DPillGroup,
  DSelect,
  DSkeleton,
  DToggle,
} from '@digvation/ui';
import { ChevronRight, Package } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { StockMeasureType, StockTrackingMethod } from '../api/inventory-api';
import type { ItemStockProfiles, StockTarget } from '../api/use-item-stock-profiles';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import {
  changeMeasure,
  draftBaseUnit,
  isDraftDirty,
  minimumIssue,
  type StockProfileDraft,
} from '../model/stock-profile-draft';
import { MEASURE_TYPES } from '../model/stock-units';
import { CopyStockSettingsDialog } from './copy-stock-settings-dialog';
import { PendingTrackingNote } from './pending-tracking-note';
import { StockPackagingTable } from './stock-packaging-table';

export interface StockLocation {
  id: string;
  name: string;
}

const MEASURE_LABEL: Record<StockMeasureType, string> = {
  WEIGHT: 'Weight (g)',
  VOLUME: 'Volume (ml)',
  LENGTH: 'Length (cm)',
  COUNT: 'Count (pcs)',
};

const TRACKING_CHOICE: Array<{ value: StockTrackingMethod; label: string }> = [
  { value: 'PER_TRANSACTION', label: 'Automatically when used' },
  { value: 'PERIODIC', label: 'From stock count' },
];

const CARD = 'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]';

function TrackingCard({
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
    <div className={`${CARD} flex items-center gap-3 p-3.5`}>
      <span className="flex size-9 items-center justify-center rounded-lg bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
        <Package className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--color-text)]">{copy('Track stock')}</p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {copy('Watch how much of this item is left.')}
        </p>
      </div>
      <DToggle
        checked={checked}
        disabled={readOnly}
        ariaLabel={copy('Track stock for this item')}
        onChange={onChange}
      />
    </div>
  );
}

/** How stock goes down and what it is measured by; collapsed unless the profile is not plain pieces. */
function AdvancedSettings({
  draft,
  readOnly,
  onChange,
}: {
  draft: StockProfileDraft;
  readOnly: boolean;
  onChange: (draft: StockProfileDraft) => void;
}) {
  const { copy } = useInventoryLocalization();
  const locked = Boolean(draft.profile?.locked);
  const [open, setOpen] = useState(locked || draft.measureType !== 'COUNT');
  const tracking = TRACKING_CHOICE.find((choice) => choice.value === draft.trackingMethod);
  const summary = `${copy(tracking?.label ?? TRACKING_CHOICE[0]!.label)}. ${copy('Measured by')} ${copy(MEASURE_LABEL[draft.measureType])}.`;
  return (
    <div className={CARD}>
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3.5 text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[var(--color-text)]">
            {copy('Advanced settings')}
          </span>
          {open ? null : (
            <span className="block text-xs text-[var(--color-text-muted)]">{summary}</span>
          )}
        </span>
        <ChevronRight
          className={`size-4 text-[var(--color-text-muted)] transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}
          aria-hidden="true"
        />
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="grid gap-3 border-t border-[var(--color-border)] p-3.5 sm:grid-cols-2">
            <DSelect
              label={copy('Stock goes down')}
              value={draft.trackingMethod === 'PERIODIC' ? 'PERIODIC' : 'PER_TRANSACTION'}
              options={TRACKING_CHOICE.map(({ value, label }) => ({ value, label: copy(label) }))}
              disabled={readOnly}
              onValueChange={(value) =>
                value === null
                  ? undefined
                  : onChange({ ...draft, trackingMethod: value as StockTrackingMethod })
              }
            />
            <DSelect
              label={copy('Measured by')}
              value={draft.measureType}
              options={MEASURE_TYPES.map((value) => ({ value, label: copy(MEASURE_LABEL[value]) }))}
              disabled={locked || readOnly}
              hint={
                locked
                  ? copy('Locked because stock has moved in or out.')
                  : copy('Stored in {unit}', { unit: draftBaseUnit(draft) })
              }
              onValueChange={(value) =>
                value === null
                  ? undefined
                  : onChange(changeMeasure(draft, value as StockMeasureType))
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** One field for a single location, a Location | Minimum table for several. */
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
  const field = (location: StockLocation, label?: string) => {
    const entry = valueAt(location.id);
    return (
      <DDecimalInput
        label={label}
        value={entry?.quantity ?? ''}
        scale={4}
        suffix={base}
        placeholder={label ? undefined : copy('Empty')}
        disabled={readOnly}
        aria-label={`${copy('Minimum stock')} ${location.name}`}
        error={
          showIssues && entry && minimumIssue(entry)
            ? copy('Minimum stock must be 0 or more, with up to 4 decimal places.')
            : undefined
        }
        onValueChange={(quantity) => setValue(location.id, quantity)}
      />
    );
  };
  const [single] = locations;
  if (!single) return null;
  return (
    <section className={`${CARD} space-y-3 p-4`}>
      {locations.length === 1 ? (
        <>
          {field(single, copy('Minimum stock'))}
          <p className="text-xs text-[var(--color-text-muted)]">
            {copy('Shows Low stock below this amount.')}
          </p>
        </>
      ) : (
        <>
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            {copy('Minimum stock per location')}
          </h3>
          <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-xs font-medium text-[var(--color-text-muted)]">
              <span>{copy('Location')}</span>
              <span>{copy('Minimum stock')}</span>
            </div>
            {locations.map((location) => (
              <div
                key={location.id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)] items-center gap-2 border-t border-[var(--color-border)] px-3 py-2"
              >
                <span className="min-w-0 truncate text-sm font-medium">{location.name}</span>
                {field(location)}
              </div>
            ))}
          </div>
        </>
      )}
      <p className="text-xs text-[var(--color-text-muted)]">
        {copy('Opening stock is filled in on the Stock page.')}
      </p>
    </section>
  );
}

/**
 * Catalog item "Stok" tab. Catalog stays the item authority; this tab reads and writes
 * Inventory stock profiles only. Saving happens with the dialog's Save button. Opening stock
 * is not entered here: it is confirmed on the Stock page.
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
  const hasVariants = targets.some((target) => target.variantId !== null);
  const target = targets.find((candidate) => candidate.key === activeTarget) ?? targets[0];
  const activeDraft = target ? stock.draftOf(target.key) : null;
  const canCopy = Boolean(
    target &&
    stock.saved.has(target.key) &&
    activeDraft &&
    !isDraftDirty(activeDraft) &&
    targets.length > 1,
  );

  let body: ReactNode;
  if (stock.loading || !targets.length) {
    body = <DSkeleton height={160} count={3} />;
  } else if (stock.failed) {
    body = <DConnectionError onRetry={stock.retry} />;
  } else if (!target) {
    body = null;
  } else {
    const draft = activeDraft;
    const tracked = Boolean(draft && draft.trackingMethod !== 'NOT_TRACKED');
    const toggle = (
      <TrackingCard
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
    const update = (next: StockProfileDraft) => stock.setDraft(target.key, next);
    const variantRow = hasVariants ? (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--color-text-muted)]">{copy('Variant')}</span>
          <DPillGroup
            aria-label={copy('Variant')}
            options={targets.map((candidate) => ({
              value: candidate.key,
              label: candidate.name,
            }))}
            value={target.key}
            onChange={onActiveTargetChange}
          />
        </div>
        {readOnly ? null : (
          <DButton variant="ghost" size="sm" disabled={!canCopy} onClick={() => setCopyOpen(true)}>
            {copy('Copy to other variants')}
          </DButton>
        )}
      </div>
    ) : null;
    body =
      draft && tracked ? (
        <>
          {toggle}
          <PendingTrackingNote profile={draft.profile} />
          <AdvancedSettings key={target.key} draft={draft} readOnly={readOnly} onChange={update} />
          {variantRow}
          <MinimumStockSection
            draft={draft}
            locations={locations}
            readOnly={readOnly}
            showIssues={showIssues}
            onChange={update}
          />
          <StockPackagingTable
            key={target.key}
            draft={draft}
            readOnly={readOnly}
            showIssues={showIssues}
            onChange={update}
          />
        </>
      ) : (
        <>
          {toggle}
          {variantRow}
        </>
      );
  }

  return (
    <section className="space-y-4 p-5">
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
