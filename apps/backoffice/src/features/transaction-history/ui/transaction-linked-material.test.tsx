import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { testLine, testSale } from '../model/transaction-test-fixtures';
import { TransactionDetailDialog } from './transaction-detail-dialog';
import { renderWithProviders } from './transaction-history-test-harness';

const openAdjustment = vi.hoisted(() => vi.fn());
vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: null }),
  isSessionExpiredError: () => false,
}));
vi.mock('../../inventory/ui/stock-document-dialogs', () => ({
  AdjustmentDialog: (props: unknown) => {
    openAdjustment(props);
    return null;
  },
}));

afterEach(() => {
  cleanup();
  openAdjustment.mockClear();
});

it('opens an Inventory adjustment linked to the finalized service line and location', async () => {
  const sale = testSale({ status: 'FINALIZED', lines: [testLine()] });
  renderWithProviders(
    <TransactionDetailDialog
      open
      inventoryEnabled
      saleId={sale.id}
      api={{ get: async () => sale, refundPayment: async () => sale, reverse: async () => sale }}
      permissions={{ refund: false, reverse: false, adjustStock: true }}
      onClose={() => undefined}
      onChanged={() => undefined}
    />,
  );
  fireEvent.click(
    await screen.findByRole('button', { name: /Catat bahan tambahan: Hair Coloring/ }),
  );
  await waitFor(() =>
    expect(openAdjustment).toHaveBeenCalledWith(
      expect.objectContaining({
        linkedSale: expect.objectContaining({
          saleId: sale.id,
          saleLineId: sale.lines[0]!.id,
          sellingLocationId: sale.sellingLocationId,
        }),
      }),
    ),
  );
});

it('does not offer a material adjustment for an open sale', async () => {
  const sale = testSale({ status: 'OPEN', lines: [testLine()] });
  renderWithProviders(
    <TransactionDetailDialog
      open
      inventoryEnabled
      saleId={sale.id}
      api={{ get: async () => sale, refundPayment: async () => sale, reverse: async () => sale }}
      permissions={{ refund: false, reverse: false, adjustStock: true }}
      onClose={() => undefined}
      onChanged={() => undefined}
    />,
  );
  await screen.findByText(sale.saleNumber);
  expect(screen.queryByRole('button', { name: /Catat bahan tambahan/ })).toBeNull();
});

it.each([
  { inventoryEnabled: false, adjustStock: true },
  { inventoryEnabled: true, adjustStock: false },
])('requires Inventory entitlement and adjustment permission: %o', async (access) => {
  const sale = testSale({ status: 'FINALIZED', lines: [testLine()] });
  renderWithProviders(
    <TransactionDetailDialog
      open
      inventoryEnabled={access.inventoryEnabled}
      saleId={sale.id}
      api={{ get: async () => sale, refundPayment: async () => sale, reverse: async () => sale }}
      permissions={{ refund: false, reverse: false, adjustStock: access.adjustStock }}
      onClose={() => undefined}
      onChanged={() => undefined}
    />,
  );
  await screen.findByText(sale.saleNumber);
  expect(screen.queryByRole('button', { name: /Catat bahan tambahan/ })).toBeNull();
});
