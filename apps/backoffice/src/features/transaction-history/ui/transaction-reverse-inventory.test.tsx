import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TransactionReverseDialog } from './transaction-reverse-dialog';
import { renderWithProviders } from './transaction-history-test-harness';

vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: null }),
}));

afterEach(cleanup);
describe('Inventory reversal outcome', () => {
  it('requires a deliberate service outcome and sends false without changing the reason', async () => {
    const onReverse = vi.fn(async () => null);
    renderWithProviders(
      <TransactionReverseDialog
        open
        requiresServiceOutcome
        refundAmount={null}
        currency="IDR"
        routes={[]}
        routesLoading={false}
        onClose={() => undefined}
        onReverse={onReverse}
      />,
    );
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Alasan'), { target: { value: 'Input salah' } });
    const submit = dialog.getByRole('button', { name: 'Batalkan transaksi' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(dialog.getByLabelText(/Belum dikerjakan/));
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(onReverse).toHaveBeenCalledWith('Input salah', undefined, false));
  });
  it('does not ask for an outcome without Inventory materials', async () => {
    renderWithProviders(
      <TransactionReverseDialog
        open
        refundAmount={null}
        currency="IDR"
        routes={[]}
        routesLoading={false}
        onClose={() => undefined}
        onReverse={async () => null}
      />,
    );
    expect(screen.queryByText('Apakah jasa di transaksi ini sudah dikerjakan?')).toBeNull();
  });
});
