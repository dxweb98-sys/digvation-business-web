import { describe, expect, it } from 'vitest';

import type { StockProfile } from '../api/inventory-api';
import {
  addUnitDraft,
  copyDraft,
  draftFromProfile,
  newStockProfileDraft,
  reconcileDraft,
} from './stock-profile-draft';

const persisted: StockProfile = {
  id: 'p-1',
  catalogItemId: 'item-1',
  catalogVariantId: null,
  measureType: 'COUNT',
  baseUnit: 'pcs',
  trackingMethod: 'PER_TRANSACTION',
  version: 2,
  locked: false,
  pendingTrackingMethod: null,
  minimumStocks: [],
  openingBalances: [],
  units: [
    {
      id: 'u-pack',
      name: 'pack',
      quantity: '20.0000',
      ofUnitId: null,
      ofStandardUnit: 'pcs',
      unitType: 'FIXED',
      position: 0,
      factorToBase: '20',
    },
  ],
};

/** A new profile with pack (20 pcs) and karton (12 pack), none of it saved yet. */
const draft = () => {
  const next = addUnitDraft(addUnitDraft(newStockProfileDraft()));
  const [pack, karton] = next.units;
  return {
    ...next,
    units: [
      { ...pack!, name: 'pack', quantity: '20' },
      { ...karton!, name: 'karton', quantity: '12', of: pack!.key },
    ],
  };
};

describe('reconcileDraft', () => {
  it('keeps the draft when nothing was written', () => {
    const before = draft();
    expect(reconcileDraft(before, undefined)).toBe(before);
  });

  it('claims the packaging that was already added and keeps the rest to add', () => {
    const result = reconcileDraft(draft(), persisted)!;
    expect(result.profile).toBe(persisted);
    expect(result.units.map((unit) => unit.id)).toEqual(['u-pack', null]);
    expect(result.units[1]!.of).toBe('u-pack');
  });

  it('refuses settings this draft did not write', () => {
    const foreign = { ...persisted, units: [{ ...persisted.units[0]!, quantity: '24' }] };
    expect(reconcileDraft(draft(), foreign)).toBeNull();
    expect(reconcileDraft(draft(), { ...persisted, trackingMethod: 'PERIODIC' })).toBeNull();
    const edited = draftFromProfile(persisted);
    expect(reconcileDraft(edited, undefined)).toBeNull();
  });
});

describe('unit classification', () => {
  const types = ['FIXED', 'APPROXIMATE', 'BULK'] as const;
  const saved = (unitType: (typeof types)[number]): StockProfile => ({
    ...persisted,
    units: [{ ...persisted.units[0]!, unitType }],
  });
  const added = (unitType: (typeof types)[number]) => {
    const next = draft();
    return { ...next, units: next.units.map((unit) => ({ ...unit, unitType })) };
  };

  it.each(types)('keeps %s on edit, on copy and on recovery of a lost response', (unitType) => {
    const edited = draftFromProfile(saved(unitType));
    expect(edited.units[0]!.unitType).toBe(unitType);
    expect(copyDraft(edited, null).units[0]!.unitType).toBe(unitType);
    const recovered = reconcileDraft(added(unitType), saved(unitType))!;
    // The written unit is claimed, so a retry does not add it a second time.
    expect(recovered.units.map((unit) => unit.id)).toEqual(['u-pack', null]);
    expect(recovered.units[0]!.unitType).toBe(unitType);
  });

  it.each([
    ['FIXED', 'APPROXIMATE'],
    ['APPROXIMATE', 'BULK'],
    ['BULK', 'FIXED'],
  ] as const)('does not claim a %s draft unit that was saved as %s', (mine, theirs) => {
    expect(reconcileDraft(added(mine), saved(theirs))).toBeNull();
  });

  it('refuses a saved unit that was reclassified elsewhere', () => {
    const edited = draftFromProfile(saved('BULK'));
    expect(reconcileDraft(edited, saved('FIXED'))).toBeNull();
    expect(reconcileDraft(edited, saved('BULK'))).not.toBeNull();
  });
});
