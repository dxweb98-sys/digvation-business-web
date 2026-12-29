import type {
  MinimumStock,
  StockMeasureType,
  StockProfile,
  StockTrackingMethod,
  StockUnitType,
} from '../api/inventory-api';
import { STANDARD_UNITS, baseUnitOf, isPositiveStockDecimal, isStockDecimal } from './stock-units';

/** `of` points to another draft unit by key, or to a standard unit as `std:<unit>`. */
export interface StockUnitDraft {
  key: string;
  /** Persisted unit id; null until the unit is saved. */
  id: string | null;
  name: string;
  quantity: string;
  of: string;
  unitType: StockUnitType;
}

export interface MinimumStockDraft {
  key: string;
  sellingLocationId: string;
  quantity: string;
}

/** Editor state of one stock profile (the item's own, or one variant's). */
export interface StockProfileDraft {
  /** null: not saved yet (started with Track stock). */
  profile: StockProfile | null;
  measureType: StockMeasureType;
  trackingMethod: StockTrackingMethod;
  units: StockUnitDraft[];
  minimumStocks: MinimumStockDraft[];
}

export const STANDARD_PREFIX = 'std:';

let sequence = 0;
export function draftKey(prefix: string): string {
  sequence += 1;
  return `${prefix}-${sequence}`;
}

export function draftFromProfile(profile: StockProfile): StockProfileDraft {
  return {
    profile,
    measureType: profile.measureType,
    trackingMethod: profile.trackingMethod,
    units: [...profile.units]
      .sort((left, right) => left.position - right.position)
      .map((unit) => ({
        key: unit.id,
        id: unit.id,
        name: unit.name,
        quantity: unit.quantity,
        of: unit.ofUnitId ?? `${STANDARD_PREFIX}${unit.ofStandardUnit ?? ''}`,
        unitType: unit.unitType,
      })),
    minimumStocks: profile.minimumStocks.map((entry) => ({
      key: entry.sellingLocationId,
      sellingLocationId: entry.sellingLocationId,
      quantity: entry.quantity,
    })),
  };
}

/** A draft started with Track stock: counted in pieces until the user chooses a measure. */
export function newStockProfileDraft(): StockProfileDraft {
  return {
    profile: null,
    measureType: 'COUNT',
    trackingMethod: 'PER_TRANSACTION',
    units: [],
    minimumStocks: [],
  };
}

export function draftBaseUnit(draft: StockProfileDraft): string {
  return draft.profile && draft.profile.measureType === draft.measureType
    ? draft.profile.baseUnit
    : baseUnitOf(draft.measureType);
}

/** A changed measure moves every unit that pointed to the old base unit to the new one. */
export function changeMeasure(
  draft: StockProfileDraft,
  measureType: StockMeasureType,
): StockProfileDraft {
  const own = new Set(STANDARD_UNITS[measureType].map(({ unit }) => `${STANDARD_PREFIX}${unit}`));
  const base = `${STANDARD_PREFIX}${baseUnitOf(measureType)}`;
  return {
    ...draft,
    measureType,
    units: draft.units.map((unit) =>
      unit.of.startsWith(STANDARD_PREFIX) && !own.has(unit.of) ? { ...unit, of: base } : unit,
    ),
  };
}

export function addUnitDraft(draft: StockProfileDraft): StockProfileDraft {
  const last = draft.units[draft.units.length - 1];
  return {
    ...draft,
    units: [
      ...draft.units,
      {
        key: draftKey('unit'),
        id: null,
        name: '',
        quantity: '',
        of: last ? last.key : `${STANDARD_PREFIX}${draftBaseUnit(draft)}`,
        unitType: 'FIXED',
      },
    ],
  };
}

/** Units that referred to a removed unit fall back to the base unit so none is left dangling. */
export function removeUnitDraft(draft: StockProfileDraft, key: string): StockProfileDraft {
  const base = `${STANDARD_PREFIX}${draftBaseUnit(draft)}`;
  return {
    ...draft,
    units: draft.units
      .filter((unit) => unit.key !== key)
      .map((unit) => (unit.of === key ? { ...unit, of: base } : unit)),
  };
}

export type StockDraftIssue = 'UNIT_NAME' | 'UNIT_QUANTITY' | 'MINIMUM_QUANTITY';

/** Field checks the Web can do before saving; every other rule is Runtime's. */
export function unitIssue(unit: StockUnitDraft): StockDraftIssue | null {
  const name = unit.name.trim();
  if (!name || name.length > 32) return 'UNIT_NAME';
  if (!isPositiveStockDecimal(unit.quantity)) return 'UNIT_QUANTITY';
  return null;
}

export function minimumIssue(entry: MinimumStockDraft): StockDraftIssue | null {
  return isStockDecimal(entry.quantity) ? null : 'MINIMUM_QUANTITY';
}

export function draftHasIssues(draft: StockProfileDraft): boolean {
  return (
    draft.units.some((unit) => unitIssue(unit) !== null) ||
    draft.minimumStocks.some((entry) => minimumIssue(entry) !== null)
  );
}

export function minimumStocksOf(draft: StockProfileDraft): MinimumStock[] {
  return draft.minimumStocks
    .filter((entry) => entry.sellingLocationId && entry.quantity.trim() !== '')
    .map((entry) => ({
      sellingLocationId: entry.sellingLocationId,
      quantity: entry.quantity.trim(),
    }));
}

function sameMinimums(left: readonly MinimumStock[], right: readonly MinimumStock[]): boolean {
  if (left.length !== right.length) return false;
  const byLocation = new Map(right.map((entry) => [entry.sellingLocationId, entry.quantity]));
  return left.every(
    (entry) =>
      byLocation.has(entry.sellingLocationId) &&
      sameDecimal(byLocation.get(entry.sellingLocationId)!, entry.quantity),
  );
}

function sameDecimal(left: string, right: string): boolean {
  const normal = (value: string) =>
    value
      .trim()
      .replace(/(\.\d*?)0+$/, '$1')
      .replace(/\.$/, '');
  return normal(left) === normal(right);
}

function unitChanged(unit: StockUnitDraft, profile: StockProfile): boolean {
  const saved = profile.units.find((candidate) => candidate.id === unit.id);
  if (!saved) return true;
  const savedOf = saved.ofUnitId ?? `${STANDARD_PREFIX}${saved.ofStandardUnit ?? ''}`;
  return (
    saved.name !== unit.name.trim() ||
    !sameDecimal(saved.quantity, unit.quantity) ||
    savedOf !== unit.of ||
    saved.unitType !== unit.unitType
  );
}

export function isDraftDirty(draft: StockProfileDraft): boolean {
  const profile = draft.profile;
  if (!profile) return true;
  return (
    profile.measureType !== draft.measureType ||
    profile.trackingMethod !== draft.trackingMethod ||
    !sameMinimums(minimumStocksOf(draft), profile.minimumStocks) ||
    profile.units.length !== draft.units.length ||
    draft.units.some((unit) => unit.id === null || unitChanged(unit, profile))
  );
}

/** The commands needed to save one draft; executed in order by `saveStockProfileDraft`. */
export interface StockProfileSavePort {
  createProfile(input: {
    catalogItemId: string;
    catalogVariantId: string | null;
    measureType: StockMeasureType;
    trackingMethod: StockTrackingMethod;
    minimumStocks: MinimumStock[];
  }): Promise<StockProfile>;
  updateProfile(
    profile: Pick<StockProfile, 'id' | 'version'>,
    input: {
      measureType?: StockMeasureType;
      trackingMethod?: StockTrackingMethod;
      minimumStocks?: MinimumStock[];
    },
  ): Promise<StockProfile>;
  addUnit(
    profile: Pick<StockProfile, 'id' | 'version'>,
    unit: {
      name: string;
      quantity: string;
      ofUnitId: string | null;
      ofStandardUnit: string | null;
      unitType: StockUnitType;
    },
  ): Promise<StockProfile>;
  updateUnit(
    profile: Pick<StockProfile, 'id' | 'version'>,
    unitId: string,
    unit: {
      name: string;
      quantity: string;
      ofUnitId: string | null;
      ofStandardUnit: string | null;
      unitType: StockUnitType;
    },
  ): Promise<StockProfile>;
  removeUnit(profile: Pick<StockProfile, 'id' | 'version'>, unitId: string): Promise<StockProfile>;
}

/**
 * Saves a draft with the existing endpoints, each write carrying the version the previous
 * write returned. Order keeps the chain valid at every step: removed units first (a unit no
 * other saved unit refers to goes first), then the profile, then changed and new units, each
 * only after the unit it refers to exists.
 */
export async function saveStockProfileDraft(
  port: StockProfileSavePort,
  target: { catalogItemId: string; catalogVariantId: string | null },
  draft: StockProfileDraft,
): Promise<StockProfile> {
  const minimumStocks = minimumStocksOf(draft);
  let profile: StockProfile;
  if (!draft.profile) {
    profile = await port.createProfile({
      ...target,
      measureType: draft.measureType,
      trackingMethod: draft.trackingMethod,
      minimumStocks,
    });
  } else {
    profile = draft.profile;
    const kept = new Set(draft.units.map((unit) => unit.id).filter(Boolean));
    let removals = profile.units.filter((unit) => !kept.has(unit.id)).map((unit) => unit.id);
    while (removals.length) {
      const current = profile;
      const free =
        removals.find((id) => !current.units.some((unit) => unit.ofUnitId === id)) ?? removals[0]!;
      profile = await port.removeUnit(profile, free);
      removals = removals.filter((id) => id !== free);
    }
    const change: Parameters<StockProfileSavePort['updateProfile']>[1] = {};
    if (profile.measureType !== draft.measureType && !profile.locked)
      change.measureType = draft.measureType;
    if (profile.trackingMethod !== draft.trackingMethod)
      change.trackingMethod = draft.trackingMethod;
    if (!sameMinimums(minimumStocks, profile.minimumStocks)) change.minimumStocks = minimumStocks;
    if (Object.keys(change).length) profile = await port.updateProfile(profile, change);
  }

  const idByKey = new Map<string, string>();
  for (const unit of draft.units) if (unit.id) idByKey.set(unit.key, unit.id);
  let pending = draft.units.filter((unit) => unit.id === null || unitChanged(unit, profile));
  while (pending.length) {
    const ready =
      pending.find((unit) => unit.of.startsWith(STANDARD_PREFIX) || idByKey.has(unit.of)) ??
      pending[0]!;
    const body = {
      name: ready.name.trim(),
      quantity: ready.quantity.trim(),
      ofUnitId: ready.of.startsWith(STANDARD_PREFIX) ? null : (idByKey.get(ready.of) ?? ready.of),
      ofStandardUnit: ready.of.startsWith(STANDARD_PREFIX)
        ? ready.of.slice(STANDARD_PREFIX.length)
        : null,
      unitType: ready.unitType,
    };
    if (ready.id) {
      profile = await port.updateUnit(profile, ready.id, body);
    } else {
      const before = new Set(profile.units.map((unit) => unit.id));
      profile = await port.addUnit(profile, body);
      const created = profile.units.find((unit) => !before.has(unit.id));
      if (created) idByKey.set(ready.key, created.id);
    }
    pending = pending.filter((unit) => unit.key !== ready.key);
  }
  return profile;
}

/**
 * Copy one variant's saved settings onto another variant's draft. A locked target keeps its
 * measure; its units are then kept as they are, because units of another measure cannot apply.
 */
export function copyDraftOnto(
  source: StockProfile,
  target: StockProfileDraft | null,
): StockProfileDraft {
  return copyDraft(draftFromProfile(source), target);
}

/** The same copy between drafts that are not saved yet: no profile or packaging id travels. */
export function copyDraft(
  copied: StockProfileDraft,
  target: StockProfileDraft | null,
): StockProfileDraft {
  const source = copied;
  const base = target ?? newStockProfileDraft();
  const keepMeasure = Boolean(base.profile?.locked) && base.measureType !== source.measureType;
  const keyMap = new Map(copied.units.map((unit) => [unit.key, draftKey('unit')]));
  return {
    profile: base.profile,
    measureType: keepMeasure ? base.measureType : source.measureType,
    trackingMethod: source.trackingMethod,
    units: keepMeasure
      ? base.units
      : copied.units.map((unit) => ({
          ...unit,
          id: null,
          key: keyMap.get(unit.key)!,
          of: keyMap.get(unit.of) ?? unit.of,
        })),
    minimumStocks: copied.minimumStocks.map((entry) => ({ ...entry, key: draftKey('minimum') })),
  };
}

/**
 * Lines a draft up with what Runtime actually holds after a save whose result is unknown or
 * partial: writes that already happened are recognised and not sent again. Returns null when
 * Runtime holds something this draft did not write, so nothing of another user is overwritten.
 */
export function reconcileDraft(
  draft: StockProfileDraft,
  persisted: StockProfile | undefined,
): StockProfileDraft | null {
  const base = draft.profile;
  if (!persisted) return base ? null : draft;
  if (base && base.id !== persisted.id) return null;

  const minimums = minimumStocksOf(draft);
  const expectedSetting =
    [draft.measureType, base?.measureType].includes(persisted.measureType) &&
    [draft.trackingMethod, base?.trackingMethod].includes(persisted.trackingMethod) &&
    (sameMinimums(minimums, persisted.minimumStocks) ||
      Boolean(base && sameMinimums(base.minimumStocks, persisted.minimumStocks)));
  if (!expectedSetting) return null;

  // Packaging names are unique within a profile, so a name identifies the unit this draft added.
  const known = new Set(base?.units.map((unit) => unit.id));
  // A saved unit reclassified elsewhere must not be written back with the old type.
  const reclassified = persisted.units.some((unit) => {
    if (!known.has(unit.id)) return false;
    const before = base!.units.find((candidate) => candidate.id === unit.id)!.unitType;
    const mine = draft.units.find((candidate) => candidate.id === unit.id)?.unitType;
    return unit.unitType !== before && unit.unitType !== mine;
  });
  if (reclassified) return null;
  const created = new Map<string, string>();
  const added: StockProfile['units'] = [];
  for (const unit of persisted.units) {
    if (known.has(unit.id)) continue;
    const match = draft.units.find(
      (candidate) => candidate.id === null && candidate.name.trim() === unit.name,
    );
    if (!match) return null;
    created.set(match.key, unit.id);
    added.push(unit);
  }
  for (const unit of added) {
    const match = draft.units.find((candidate) => created.get(candidate.key) === unit.id)!;
    const reference = match.of.startsWith(STANDARD_PREFIX)
      ? match.of
      : (created.get(match.of) ?? match.of);
    const saved = unit.ofUnitId ?? `${STANDARD_PREFIX}${unit.ofStandardUnit ?? ''}`;
    if (
      !sameDecimal(match.quantity, unit.quantity) ||
      reference !== saved ||
      match.unitType !== unit.unitType
    )
      return null;
  }

  const present = new Set(persisted.units.map((unit) => unit.id));
  if (draft.units.some((unit) => unit.id !== null && !present.has(unit.id))) return null;

  return {
    ...draft,
    profile: persisted,
    units: draft.units.map((unit) => ({
      ...unit,
      id: created.get(unit.key) ?? unit.id,
      key: created.get(unit.key) ?? unit.key,
      of: created.get(unit.of) ?? unit.of,
    })),
  };
}

/** Packaging counted from the given one: it cannot be removed while they still use it. */
export function unitDependents(draft: StockProfileDraft, key: string): StockUnitDraft[] {
  return draft.units.filter((unit) => unit.of === key);
}
