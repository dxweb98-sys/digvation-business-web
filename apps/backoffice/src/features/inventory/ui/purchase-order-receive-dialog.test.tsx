import { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PurchaseOrderReceiveDialog } from './purchase-order-receive-dialog';

const fixture = vi.hoisted(() => ({ api: { receive: vi.fn() } }));

vi.mock('./purchase-order-shared', () => ({
  usePurchaseOrderScreen: () => ({
    copy: (key: string) => key,
    locale: 'en',
    api: fixture.api,
    businessTimezone: 'Asia/Jakarta',
    queryClient: new QueryClient(),
    showToast: vi.fn(),
    refresh: vi.fn(),
    fail: () => false,
  }),
}));
vi.mock('./stock-document-dialogs', () => ({
  businessToday: () => '2026-12-22',
  documentKeys: { all: ['docs'] },
}));
vi.mock('./stock-page', () => ({ stockKeys: { all: ['stock'] } }));
vi.mock('./stock-ui', () => ({ Stacked: ({ main }: { main: string }) => <span>{main}</span> }));
vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));

const line = (id: string, name: string, received: string) => ({
  id,
  itemName: name,
  variantName: null,
  quantity: '10',
  unitName: 'tube',
  factorToBase: '1',
  baseQuantity: '10',
  receivedBaseQuantity: received,
});
const order = {
  id: 'o1',
  number: 'PO-221226-0001',
  version: 4,
  supplier: { id: 's1', name: 'Toko Maju' },
  sellingLocationName: 'Cabang utama',
  lines: [line('l1', 'Hair Color', '10'), line('l2', 'Developer', '2')],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Receive goods against an order', () => {
  it('lists a complete line as fully received and sends only the lines that arrived', async () => {
    fixture.api.receive.mockResolvedValue({});
    const onReceived = vi.fn();
    render(
      <PurchaseOrderReceiveDialog
        order={order as never}
        onClose={vi.fn()}
        onReceived={onReceived}
      />,
    );
    expect(screen.getByText('Fully received')).toBeTruthy();
    const save = screen.getAllByRole('button', { name: 'Receive goods' }).at(-1)!;
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Receive now'), { target: { value: '3' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Receive goods' }).at(-1)!);
    await waitFor(() =>
      expect(fixture.api.receive).toHaveBeenCalledWith(expect.objectContaining({ version: 4 }), {
        documentDate: '2026-12-22',
        lines: [{ purchaseOrderLineId: 'l2', quantity: '3' }],
      }),
    );
    await waitFor(() => expect(onReceived).toHaveBeenCalled());
  });
});
