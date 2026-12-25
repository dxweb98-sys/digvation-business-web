import { describe, expect, it, vi } from 'vitest';

import type { StockProfile, StockUnit } from '../api/inventory-api';
import { inventoryCopy } from '../localization/inventory-copy';
import { inventoryFailure } from './inventory-errors';
import {
  addUnitDraft,
  copyDraftOnto,
  draftFromProfile,
  isDraftDirty,
  newStockProfileDraft,
  saveStockProfileDraft,
  type StockProfileDraft,
  type StockProfileSavePort,
  type StockUnitDraft,
} from './stock-profile-draft';
import { STANDARD_UNITS, formatQuantity } from './stock-units';
import { unitFactorToBase, unitLoops } from './unit-chain';

vi.mock('../../../app/api/backoffice-api-error', () => ({
  normalizeBackofficeApiError: (error: { code?: string }, fallback: string) => ({
    status: 400,
    code: error.code ?? 'UNKNOWN_API_ERROR',
    safeMessage: error.code === 'VERSION_CONFLICT' ? 'conflict' : fallback,
  }),
}));

const unit = (
  id: string,
  name: string,
  quantity: string,
  of: { unit?: string; standard?: string },
  unitType: StockUnit['unitType'] = 'FIXED',
): StockUnit => ({
  id,
  name,
  quantity,
  ofUnitId: of.unit ?? null,
  ofStandardUnit: of.standard ?? null,
  unitType,
  position: 0,
  factorToBase: '1',
});

const profile = (overrides: Partial<StockProfile> = {}): StockProfile => ({
  openingBalances: [],
  id: 'p-1',
  catalogItemId: 'item-1',
  catalogVariantId: null,
  measureType: 'COUNT',
  baseUnit: 'pcs',
  trackingMethod: 'PERIODIC',
  version: 3,
  locked: false,
  pendingTrackingMethod: null,
  units: [
    unit('u-pack', 'pack', '20', { standard: 'pcs' }),
    unit('u-karton', 'karton', '12', { unit: 'u-pack' }),
  ],
  minimumStocks: [{ sellingLocationId: 'loc-1', quantity: '240' }],
  ...overrides,
});

const factors = (measure: keyof typeof STANDARD_UNITS) =>
  new Map(STANDARD_UNITS[measure].map(({ unit: name, factor }) => [name, factor]));

describe('packaging unit chain', () => {
  it('resolves karton = 12 pack = 240 pcs', () => {
    const draft = draftFromProfile(profile());
    const karton = draft.units[1]!;
    expect(unitFactorToBase(karton, draft.units, factors('COUNT'))).toBe('240');
  });

  it('detects a unit that is counted from itself through another unit', () => {
    const draft = draftFromProfile(profile());
    const [pack, karton] = draft.units as [StockUnitDraft, StockUnitDraft];
    const looping = { ...pack, of: karton.key };
    expect(unitLoops(looping, [looping, karton])).toBe(true);
    expect(unitFactorToBase(looping, [looping, karton], factors('COUNT'))).toBeNull();
    expect(unitLoops(karton, draft.units)).toBe(false);
  });

  it('formats quantities without a JavaScript number', () => {
    expect(formatQuantity('1250.5000', 'id')).toBe('1.250,5');
    expect(formatQuantity('1250.12345', 'en')).toBe('1,250.1234');
    expect(formatQuantity('600', 'id')).toBe('600');
  });
});

function fakePort() {
  const calls: string[] = [];
  let current = profile();
  const bump = (next: Partial<StockProfile>) => {
    current = { ...current, ...next, version: current.version + 1 };
    return current;
  };
  const port: StockProfileSavePort = {
    createProfile: vi.fn(async (input) => {
      calls.push(`create:${input.measureType}:${input.trackingMethod}`);
      current = { ...profile(), units: [], version: 1, measureType: input.measureType };
      return current;
    }),
    updateProfile: vi.fn(async (saved, input) => {
      calls.push(`patch@${saved.version}:${Object.keys(input).join(',')}`);
      return bump(input);
    }),
    addUnit: vi.fn(async (saved, body) => {
      calls.push(`add@${saved.version}:${body.name}->${body.ofUnitId ?? body.ofStandardUnit}`);
      return bump({
        units: [...current.units, unit(`new-${body.name}`, body.name, body.quantity, {})],
      });
    }),
    updateUnit: vi.fn(async (saved, unitId) => {
      calls.push(`put@${saved.version}:${unitId}`);
      return bump({});
    }),
    removeUnit: vi.fn(async (saved, unitId) => {
      calls.push(`remove@${saved.version}:${unitId}`);
      return bump({ units: current.units.filter((candidate) => candidate.id !== unitId) });
    }),
  };
  return { port, calls };
}

describe('saving a stock profile draft', () => {
  it('creates a new profile, then adds units in chain order with the returned versions', async () => {
    const { port, calls } = fakePort();
    let draft: StockProfileDraft = { ...newStockProfileDraft(), trackingMethod: 'PERIODIC' };
    draft = addUnitDraft(draft);
    draft = addUnitDraft(draft);
    const [pack, karton] = draft.units;
    draft.units = [
      { ...karton!, name: 'karton', quantity: '12' },
      { ...pack!, name: 'pack', quantity: '20' },
    ];
    await saveStockProfileDraft(port, { catalogItemId: 'item-1', catalogVariantId: null }, draft);
    expect(calls).toEqual(['create:COUNT:PERIODIC', 'add@1:pack->pcs', 'add@2:karton->new-pack']);
  });

  it('removes a unit no other unit refers to first and sends only changed fields', async () => {
    const { port, calls } = fakePort();
    const draft = draftFromProfile(profile());
    draft.units = [];
    draft.trackingMethod = 'PER_TRANSACTION';
    expect(isDraftDirty(draft)).toBe(true);
    await saveStockProfileDraft(port, { catalogItemId: 'item-1', catalogVariantId: null }, draft);
    expect(calls).toEqual(['remove@3:u-karton', 'remove@4:u-pack', 'patch@5:trackingMethod']);
  });

  it('is clean when nothing changed', () => {
    expect(isDraftDirty(draftFromProfile(profile()))).toBe(false);
  });
});

describe('copying settings to another variant', () => {
  it('replaces tracking, units and minimum stock of an unlocked variant', () => {
    const target = draftFromProfile(
      profile({
        id: 'p-2',
        catalogVariantId: 'v-2',
        measureType: 'WEIGHT',
        baseUnit: 'g',
        units: [],
      }),
    );
    const copied = copyDraftOnto(profile(), target);
    expect(copied.profile?.id).toBe('p-2');
    expect(copied.measureType).toBe('COUNT');
    expect(copied.units.map((entry) => [entry.name, entry.id])).toEqual([
      ['pack', null],
      ['karton', null],
    ]);
    expect(copied.units[1]!.of).toBe(copied.units[0]!.key);
    expect(copied.minimumStocks.map((entry) => entry.quantity)).toEqual(['240']);
  });

  it('keeps the measure and units of a locked variant with another measure', () => {
    const lockedTarget = draftFromProfile(
      profile({
        id: 'p-2',
        measureType: 'WEIGHT',
        baseUnit: 'g',
        locked: true,
        units: [unit('u-tube', 'tube', '60', { standard: 'g' })],
      }),
    );
    const copied = copyDraftOnto(profile(), lockedTarget);
    expect(copied.measureType).toBe('WEIGHT');
    expect(copied.units.map((entry) => entry.name)).toEqual(['tube']);
    expect(copied.trackingMethod).toBe('PERIODIC');
  });
});

describe('Inventory error codes', () => {
  const copy = (key: string, params?: Record<string, string | number>) =>
    (inventoryCopy[key]?.id ?? key).replace(/\{(\w+)\}/g, (_, name: string) =>
      String(params?.[name] ?? ''),
    );
  const fail = (code: string, message = '') =>
    inventoryFailure({ code, message }, copy, 'pcs').message;

  it('shows the Indonesian copy-table text for each code', () => {
    expect(fail('STOCK_PROFILE_VARIANT_REQUIRED')).toBe(
      'Item ini punya varian. Atur stok untuk setiap varian.',
    );
    expect(fail('UNIT_LIMIT_REACHED')).toBe('Satu item paling banyak punya 20 satuan kemasan.');
    expect(fail('MINIMUM_STOCK_LOCATION_INVALID')).toBe('Pilih lokasi aktif milik bisnis ini.');
    expect(fail('UNIT_NAME_DUPLICATE', 'A unit named "pack" already exists for this item.')).toBe(
      'Satuan "pack" sudah ada untuk item ini.',
    );
    expect(
      fail('UNIT_CROSS_MEASURE', 'Choose pcs, dozen or another packaging unit of this item.'),
    ).toBe('Pilih pcs, dozen atau satuan kemasan lain dari item ini.');
  });

  it('tells the two UNIT_CHAIN_NOT_ANCHORED cases apart', () => {
    expect(fail('UNIT_CHAIN_NOT_ANCHORED', 'Choose one unit that this unit contains.')).toBe(
      'Pilih satu satuan yang menjadi isi satuan ini.',
    );
    expect(fail('UNIT_CHAIN_NOT_ANCHORED', 'The smallest packaging unit must point to pcs.')).toBe(
      'Satuan kemasan terkecil harus merujuk ke pcs.',
    );
  });

  it('marks a version conflict for reload', () => {
    expect(inventoryFailure({ code: 'VERSION_CONFLICT' }, copy, 'pcs').conflict).toBe(true);
  });
});
