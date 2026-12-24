import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PurchaseOrderDetailDialog } from './purchase-order-detail-dialog';

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  api: { get: vi.fn(), order: vi.fn(), cancel: vi.fn(), close: vi.fn(), remove: vi.fn() },
}));

vi.mock('./purchase-order-shared', () => ({
  PurchaseOrderStatusBadge: () => null,
  purchaseOrderKeys: { all: ['purchase-orders'] },
  purchaseOrderSummary: () => 'Ordered 2026-12-22.',
  usePurchaseOrderScreen: () => ({
    copy: (key: string, values?: Record<string, string>) =>
      values ? key.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '') : key,
    locale: 'en',
    api: fixture.api,
    can: (action: string) => fixture.permissions.has(action),
    canReadCost: fixture.permissions.has('readStockCost'),
    money: (amount: string) => `Rp ${amount}`,
    formatDateOnly: (value: string) => value,
    formatDateTime: (value: string) => value,
    showToast: vi.fn(),
    refresh: vi.fn(),
    fail: () => false,
  }),
}));
vi.mock('./purchase-order-form-dialog', () => ({ PurchaseOrderFormDialog: () => null }));
vi.mock('./stock-ui', () => ({ Stacked: ({ main }: { main: string }) => <span>{main}</span> }));
vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));

const order = (status: string, extra = {}) => ({
  id: 'o1',
  number: 'PO-221226-0001',
  status,
  supplier: { id: 's1', name: 'Toko Maju' },
  orderDate: '2026-12-22',
  sellingLocationName: 'Cabang utama',
  createdBy: { id: 'u1', display: 'Dewi' },
  closedShortAt: null,
  cancellation: null,
  note: null,
  version: 3,
  total: '1020000',
  lines: [
    {
      id: 'l1',
      itemName: 'Hair Color',
      variantName: null,
      quantity: '12',
      unitName: 'tube',
      factorToBase: '1',
      receivedBaseQuantity: '4',
      unitPrice: '85000',
      total: '1020000',
    },
  ],
  ...extra,
});

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PurchaseOrderDetailDialog orderId="o1" onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  fixture.permissions.clear();
  vi.clearAllMocks();
});

describe('Purchase order detail', () => {
  it('lets a manager send a draft after confirming', async () => {
    fixture.permissions.add('managePurchaseOrders');
    fixture.permissions.add('editPurchaseOrders');
    fixture.api.get.mockResolvedValue(order('DRAFT'));
    fixture.api.order.mockResolvedValue(order('ORDERED'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as ordered' }));
    const confirm = await screen.findAllByRole('button', { name: 'Mark as ordered' });
    fireEvent.click(confirm[confirm.length - 1]!);
    await waitFor(() =>
      expect(fixture.api.order).toHaveBeenCalledWith(expect.objectContaining({ version: 3 })),
    );
  });

  it('offers Close order only for a partly received order, and nothing to a reader', async () => {
    fixture.permissions.add('managePurchaseOrders');
    fixture.api.get.mockResolvedValue(order('PARTIALLY_RECEIVED'));
    show();
    expect(await screen.findByRole('button', { name: 'Close order' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark as ordered' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull();
    cleanup();
    fixture.permissions.clear();
    show();
    await screen.findAllByText('Toko Maju');
    expect(screen.queryByRole('button', { name: 'Close order' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('cancels an ordered order only with a reason, and a note when the reason is Other', async () => {
    fixture.permissions.add('managePurchaseOrders');
    fixture.api.get.mockResolvedValue(order('ORDERED'));
    fixture.api.cancel.mockResolvedValue(order('CANCELLED'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancel this order?' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel order' }));
    expect(await dialog.findByText('Choose a reason.')).toBeTruthy();
    expect(fixture.api.cancel).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByText('Pilih...'));
    fireEvent.click(await screen.findByRole('option', { name: 'Other reason' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel order' }));
    expect(await dialog.findByText('Write why the order is cancelled.')).toBeTruthy();
    expect(fixture.api.cancel).not.toHaveBeenCalled();
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'Supplier closed' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel order' }));
    await waitFor(() =>
      expect(fixture.api.cancel).toHaveBeenCalledWith(expect.objectContaining({ version: 3 }), {
        reason: 'OTHER',
        note: 'Supplier closed',
      }),
    );
  });

  it('shows who cancelled the order and why', async () => {
    fixture.api.get.mockResolvedValue(
      order('CANCELLED', {
        cancellation: {
          reason: 'NOT_BUYING',
          note: 'Stock was enough',
          at: '2026-12-23T03:00:00.000Z',
          by: { id: 'u2', display: 'Rina' },
        },
      }),
    );
    show();
    expect(
      await screen.findByText(/Cancelled .* by Rina\. Reason: Not buying anymore\./),
    ).toBeTruthy();
    expect(screen.getByText(/Stock was enough/)).toBeTruthy();
  });

  it('hides prices without cost access', async () => {
    fixture.api.get.mockResolvedValue(
      order('ORDERED', {
        total: undefined,
        lines: [{ ...order('x').lines[0], unitPrice: undefined, total: undefined }],
      }),
    );
    show();
    await screen.findAllByText('Toko Maju');
    expect(screen.queryByText('Cost price')).toBeNull();
    expect(screen.queryByText(/Total/)).toBeNull();
  });
});
