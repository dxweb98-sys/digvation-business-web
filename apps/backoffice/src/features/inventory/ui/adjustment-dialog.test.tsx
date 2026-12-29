import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { projectedStock } from '../model/stock-adjustment';
import { AdjustmentDialog } from './adjustment-dialog';

const fixture = vi.hoisted(() => ({
  listStock: vi.fn(),
  createAdjustment: vi.fn(),
  listAdjustmentReasons: vi.fn(),
  createAdjustmentReason: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ locale: 'id', copy: (key: string) => key }),
  readStoredBackofficeLocale: () => 'id',
}));
vi.mock('./stock-ui', () => ({
  REASON_LABEL: { LOST: 'Lost', DAMAGED: 'Damaged', FOUND_AGAIN: 'Found again' },
  useStockScreen: () => ({
    locale: 'id',
    copy: (k: string, v: Record<string, string> = {}) =>
      k.replace(/\{(\w+)\}/g, (_, name: string) => String(v[name] ?? '')),
    ledger: fixture,
    inventory: fixture,
    can: () => true,
    businessTimezone: 'Asia/Jakarta',
    locationId: 'salon',
    locations: [{ id: 'salon' }],
    locationName: () => 'Salon',
  }),
}));

const row = (id: string, extra: object = {}) => ({
  stockProfileId: id,
  catalogItemId: `c-${id}`,
  catalogVariantId: null,
  itemName: `Item ${id}`,
  itemCode: id.toUpperCase(),
  variantName: null,
  quantity: '5',
  baseUnit: 'pcs',
  hasValuation: true,
  ...extra,
});

beforeEach(() => {
  fixture.listStock.mockResolvedValue({ items: [row('a'), row('b', { hasValuation: false })] });
  fixture.getProfile.mockResolvedValue({ measureType: 'COUNT', baseUnit: 'pcs', units: [] });
  fixture.listAdjustmentReasons.mockResolvedValue([]);
  fixture.createAdjustment.mockResolvedValue({ status: 'POSTED' });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const click = (name: string) => fireEvent.click(screen.getAllByRole('button', { name })[0]!);
const pick = (label: string, option: string) => {
  const field = screen.getByLabelText(label);
  fireEvent.focus(field);
  fireEvent.click(field);
  fireEvent.click(screen.getAllByText(option).at(-1)!);
};
const mount = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DToastProvider>
        <AdjustmentDialog open onClose={() => undefined} />
      </DToastProvider>
    </QueryClientProvider>,
  );

async function addLine(item: string, type: 'Add' | 'Reduce', reason: string, quantity: string) {
  click('Add item');
  await waitFor(() => expect(screen.getByLabelText('Item')).toHaveProperty('disabled', false));
  pick('Item', item);
  pick('Adjustment type', type);
  pick('Reason', reason);
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: quantity } });
  await waitFor(() => expect(screen.getAllByText('pcs').length).toBeGreaterThan(0));
}

it('previews stock exactly in both directions', () => {
  expect(projectedStock('0.1', '0.2', 'IN')).toBe('0.3');
  expect(projectedStock('420', '480', 'OUT')).toBe('-60');
  expect(projectedStock('-1.25', '1', 'IN')).toBe('-0.25');
});

it('saves each item with its own type and reason, under one idempotency key', async () => {
  fixture.createAdjustment.mockRejectedValueOnce(new Error('network'));
  mount();
  await addLine('Item a', 'Reduce', 'Lost', '2');
  click('Add this item');
  await addLine('Item b', 'Add', 'Found again', '3');
  click('Add this item');

  click('Save, waiting for cost price');
  await screen.findByText('Could not save the adjustment');
  click('Save, waiting for cost price');
  await waitFor(() => expect(fixture.createAdjustment).toHaveBeenCalledTimes(2));

  const [first, second] = fixture.createAdjustment.mock.calls;
  expect(first![0].lines).toEqual([
    { stockProfileId: 'a', quantity: '2', standardUnit: 'pcs', direction: 'OUT', reason: 'LOST' },
    {
      stockProfileId: 'b',
      quantity: '3',
      standardUnit: 'pcs',
      direction: 'IN',
      reason: 'FOUND_AGAIN',
    },
  ]);
  expect(first![0].direction).toBeUndefined();
  expect(second![1]).toBe(first![1]);
});

it('blocks a reduction larger than the stock', async () => {
  mount();
  await addLine('Item a', 'Reduce', 'Damaged', '8');
  expect(screen.getByText('Short 3 pcs')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Add this item' })).toHaveProperty('disabled', true);
});

it('does not offer an item that is already in the list', async () => {
  mount();
  await addLine('Item a', 'Reduce', 'Lost', '2');
  click('Add and continue');
  const field = screen.getByLabelText('Item');
  fireEvent.focus(field);
  fireEvent.click(field);
  expect(screen.getAllByText('Item b').length).toBeGreaterThan(0);
  expect(screen.queryByRole('option', { name: 'Item a' })).toBeNull();
});
