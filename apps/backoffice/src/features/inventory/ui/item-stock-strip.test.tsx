import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { StockProfile } from '../api/inventory-api';
import { ItemStockStrip } from './item-stock-strip';

const fixture = vi.hoisted(() => ({
  canReadCost: false,
  fail: false,
  pending: false,
  row: {
    stockProfileId: 'p1',
    quantity: '0',
    baseUnit: 'pcs',
    variantName: null,
    packaging: [],
    openingBalanceStatus: 'NONE' as string,
    averageCost: '1500',
  },
}));
vi.mock('./stock-ui', () => ({
  TRACKING_LABEL: {},
  useStockScreen: () => ({
    copy: (key: string) => key,
    locale: 'en',
    locationId: 'loc1',
    locationName: () => 'Main',
    ledger: {
      listStock: async () => {
        if (fixture.pending) return new Promise(() => {});
        if (fixture.fail) throw new Error('unavailable');
        return { items: [fixture.row] };
      },
    },
    can: (action: string) => action === 'receiveStock',
    canReadCost: fixture.canReadCost,
    money: (value: string) => value,
  }),
}));
vi.mock('./stock-document-dialogs', () => ({
  ReceiptDialog: () => <div>Opening confirmation</div>,
}));

const profile = { id: 'p1', trackingMethod: 'PER_TRANSACTION', locked: false } as StockProfile;
function show(locked = false) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <ItemStockStrip profile={{ ...profile, locked }} quantity="3" onQuantityChange={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  fixture.canReadCost = false;
  fixture.row.openingBalanceStatus = 'NONE';
  fixture.fail = false;
  fixture.pending = false;
});

describe('opening stock setup', () => {
  it('offers a separate confirmation and hides cost without permission', async () => {
    show();
    expect(await screen.findByText('Opening stock is not set up for this location.')).toBeTruthy();
    expect(screen.queryByText('Average cost')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Set up opening stock' }));
    expect(screen.getByText('Opening confirmation')).toBeTruthy();
  });
  it('does not offer opening stock after movements and shows permitted cost', async () => {
    fixture.canReadCost = true;
    show(true);
    expect(
      await screen.findByText(
        'This item has movements. Use Stock count to correct the current quantity.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Average cost')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set up opening stock' })).toBeNull();
  });
  it('shows loading without guessing the opening status', () => {
    fixture.pending = true;
    show();
    expect(screen.queryByText('Waiting for price')).toBeNull();
    expect(screen.queryByText('Opening stock is not set up for this location.')).toBeNull();
  });
  it('shows an error and retry without guessing the opening status', async () => {
    fixture.fail = true;
    show();
    expect(await screen.findByText('Could not load stock.')).toBeTruthy();
    expect(screen.queryByText('Waiting for price')).toBeNull();
    expect(screen.queryByText('Opening stock is not set up for this location.')).toBeNull();
  });
  it('an opening balance waiting for its price is not offered again and says so', async () => {
    fixture.row.openingBalanceStatus = 'WAITING_FOR_PRICE';
    show();
    expect(await screen.findByText('Current stock')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set up opening stock' })).toBeNull();
    expect(screen.getByText('Waiting for price')).toBeTruthy();
    expect(screen.getByText('Check its status in History.')).toBeTruthy();
  });
  it('a posted opening balance shows no reminder', async () => {
    fixture.row.openingBalanceStatus = 'POSTED';
    show();
    expect(await screen.findByText('Current stock')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set up opening stock' })).toBeNull();
    expect(screen.queryByText('Waiting for price')).toBeNull();
    expect(screen.queryByText('Opening stock is not set up for this location.')).toBeNull();
  });
});
