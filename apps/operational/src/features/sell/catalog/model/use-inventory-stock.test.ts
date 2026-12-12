import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  stockForSelection,
  stockQuantity,
  stockStatusLabel,
  useInventoryStock,
  type StockRow,
} from './use-inventory-stock';

const mock = vi.hoisted(() => ({ enabled: false, permissions: [] as string[], get: vi.fn() }));
vi.mock('@digvation/pos-auth', () => ({
  useAuth: () => ({
    session: {
      access: { products: mock.enabled ? ['INVENTORY'] : [], permissions: mock.permissions },
    },
    authPort: {},
  }),
}));
vi.mock('@digvation/pos-runtime', () => ({ useRuntime: () => ({ apiBaseUrl: '' }) }));
vi.mock('@digvation/business-api', () => ({
  ApiClient: class {
    get = mock.get;
  },
}));

const row = (
  variant: string | null,
  quantity: string,
  status: StockRow['openingBalanceStatus'] = 'POSTED',
): StockRow => ({
  stockProfileId: variant ?? 'base',
  catalogItemId: 'item',
  catalogVariantId: variant,
  itemName: 'Colour',
  variantName: variant,
  baseUnit: 'g',
  quantity,
  state: quantity.startsWith('-') || /^0(?:\.0+)?$/.test(quantity) ? 'OUT' : 'LOW',
  openingBalanceStatus: status,
});

it('only reads inventory for entitled users with stock read permission', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  mock.get.mockResolvedValue({ items: [] });
  mock.enabled = false;
  mock.permissions = ['inventory:read'];
  const { result, rerender } = renderHook(() => useInventoryStock('location'), { wrapper });
  expect(mock.get).not.toHaveBeenCalled();
  mock.enabled = true;
  mock.permissions = [];
  rerender();
  expect(mock.get).not.toHaveBeenCalled();
  mock.permissions = ['inventory:read'];
  rerender();
  await waitFor(() => expect(mock.get).toHaveBeenCalledOnce());
  await waitFor(() => expect(result.current.data).toEqual({ items: [] }));
  mock.enabled = false;
  rerender();
  expect(result.current.data).toBeUndefined();
});

describe('stock warning selection', () => {
  it('uses only the selected variant and a posted opening balance', () => {
    const rows = [row('red', '2.0000'), row('blue', '-1.2500'), row(null, '0.0000', 'NONE')];
    expect(stockForSelection(rows, 'item', 'red')?.quantity).toBe('2.0000');
    expect(stockForSelection(rows, 'item', 'blue')?.state).toBe('OUT');
    expect(stockForSelection(rows, 'item', null)).toBeUndefined();
    expect(stockForSelection(rows, 'another', 'red')).toBeUndefined();
    expect(stockQuantity(rows[1]!)).toBe('-1.25 g');
    expect(stockStatusLabel(rows[1]!)).toBe('Below zero');
    expect(stockStatusLabel(row(null, '0.0000'))).toBe('Out of stock');
    expect(stockStatusLabel(row('red', '2.0000'))).toBe('Left');
  });
});
