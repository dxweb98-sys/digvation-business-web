import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../features/financial-accounts/ui/financial-accounts-test-harness';
import type { LoyaltyApi, LoyaltyConfiguration } from './loyalty-api';
import { LoyaltyConfigurationSection } from './loyalty-configuration-section';

vi.mock('../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ status: 'authenticated', session: null }),
  isSessionExpiredError: () => false,
}));

afterEach(cleanup);

const perItem: LoyaltyConfiguration = {
  configured: true,
  earningMode: 'PER_ITEM',
  defaultEarningBehavior: 'FIXED',
  defaultFixedPointsPerUnit: 2,
  transactionAmountPerStep: null,
  transactionPointsPerStep: null,
  earnWhileRedeemingPolicy: 'NO_EARN_WHEN_REDEEMING',
  pointValue: '1000.0000',
  currency: 'IDR',
  version: 4,
};

function renderSection(configuration: LoyaltyConfiguration = perItem, canConfigure = true) {
  const api = {
    getConfiguration: vi.fn().mockResolvedValue(configuration),
    updateConfiguration: vi.fn().mockResolvedValue(configuration),
  };
  renderWithProviders(
    <LoyaltyConfigurationSection api={api as unknown as LoyaltyApi} canConfigure={canConfigure} />,
  );
  return api;
}

const openDialog = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Ubah pengaturan' }));
  return within(await screen.findByRole('dialog', { name: 'Pengaturan poin' }));
};
const chooseMode = (dialog: ReturnType<typeof within>, name: string) => {
  fireEvent.click(dialog.getByLabelText('Cara poin didapat'));
  fireEvent.click(screen.getByRole('option', { name }));
};
const save = (dialog: ReturnType<typeof within>) =>
  dialog.getByRole('button', { name: 'Simpan' }) as HTMLButtonElement;

describe('Loyalty configuration: summary', () => {
  it('shows an existing tenant as Per Item, not earning while redeeming', async () => {
    renderSection();

    expect(await screen.findByText('Per item')).toBeTruthy();
    expect(screen.getByText('Perolehan poin standar')).toBeTruthy();
    expect(screen.getByText('2 poin / unit')).toBeTruthy();
    expect(screen.getByText('Saat transaksi memakai poin')).toBeTruthy();
    expect(screen.getByText('Tidak mendapat poin baru')).toBeTruthy();
    expect(screen.getByText('Nilai penukaran poin')).toBeTruthy();
    expect(screen.getByText('1 poin = Rp 1.000')).toBeTruthy();
    expect(screen.queryByText(/\.0000|IDR/)).toBeNull();
  });

  it('keeps a meaningful fraction of the point value instead of rounding it away', async () => {
    renderSection({ ...perItem, pointValue: '0.5000' });

    expect(await screen.findByText('1 poin = Rp 0,5')).toBeTruthy();
  });

  it('marks an unset point value quietly instead of showing a fake amount', async () => {
    renderSection({ ...perItem, pointValue: null });

    expect(await screen.findByText('Nilai penukaran poin')).toBeTruthy();
    expect(screen.queryByText(/1 poin =/)).toBeNull();
  });

  it('shows the transaction step and the earn-while-redeeming policy', async () => {
    renderSection({
      ...perItem,
      earningMode: 'TRANSACTION_TOTAL',
      transactionAmountPerStep: '200000.0000',
      transactionPointsPerStep: 1,
      earnWhileRedeemingPolicy: 'EARN_WHEN_REDEEMING',
    });

    expect(await screen.findByText('Dari nilai transaksi')).toBeTruthy();
    expect(screen.getByText('Rp 200.000 = 1 poin')).toBeTruthy();
    expect(screen.getByText('Tetap mendapat poin')).toBeTruthy();
  });

  it('offers no edit action without the configure permission', async () => {
    renderSection(perItem, false);
    await screen.findByText('Per item');

    expect(screen.queryByRole('button', { name: 'Ubah pengaturan' })).toBeNull();
  });
});

describe('Loyalty configuration: dialog', () => {
  it('opens on the accepted per-item configuration with only the per-item fields', async () => {
    renderSection();
    const dialog = await openDialog();

    expect(dialog.getByLabelText('Cara poin didapat').textContent).toContain('Per item');
    expect((dialog.getByLabelText('Poin per unit') as HTMLInputElement).value).toBe('2');
    expect(dialog.getByText('Perolehan standar')).toBeTruthy();
    expect(dialog.queryByLabelText(/Nilai per kelipatan/)).toBeNull();
    expect(dialog.queryByLabelText('Poin per kelipatan')).toBeNull();
  });

  it('shows only the transaction fields and a readable example when Total Transaksi is chosen', async () => {
    renderSection();
    const dialog = await openDialog();

    chooseMode(dialog, 'Dari total transaksi');
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '200000' },
    });
    fireEvent.change(dialog.getByLabelText('Poin per kelipatan'), { target: { value: '1' } });

    expect(dialog.queryByLabelText('Poin per unit')).toBeNull();
    expect(dialog.queryByText('Perolehan standar')).toBeNull();
    expect(dialog.getByText('Setiap Rp 200.000 → 1 poin')).toBeTruthy();
    expect(dialog.getByText('Contoh: transaksi Rp 700.000 mendapat 3 poin')).toBeTruthy();
  });

  it('blocks saving a non-positive amount or a non-integer points step', async () => {
    renderSection();
    const dialog = await openDialog();
    chooseMode(dialog, 'Dari total transaksi');

    expect(save(dialog).disabled).toBe(true);
    fireEvent.change(dialog.getByLabelText('Poin per kelipatan'), { target: { value: '1.5' } });
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '0' },
    });
    expect(save(dialog).disabled).toBe(true);
    expect(dialog.getByText('Isi angka bulat lebih dari 0.')).toBeTruthy();

    fireEvent.change(dialog.getByLabelText('Poin per kelipatan'), { target: { value: '1' } });
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '200000' },
    });
    expect(save(dialog).disabled).toBe(false);
  });

  it('keeps what was typed for the other mode when switching back and forth', async () => {
    renderSection();
    const dialog = await openDialog();

    fireEvent.change(dialog.getByLabelText('Poin per unit'), { target: { value: '5' } });
    chooseMode(dialog, 'Dari total transaksi');
    fireEvent.change(dialog.getByLabelText('Poin per kelipatan'), { target: { value: '2' } });
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '50000' },
    });
    chooseMode(dialog, 'Per item');
    expect((dialog.getByLabelText('Poin per unit') as HTMLInputElement).value).toBe('5');

    chooseMode(dialog, 'Dari total transaksi');
    expect((dialog.getByLabelText('Poin per kelipatan') as HTMLInputElement).value).toBe('2');
    expect(dialog.getByText('Setiap Rp 50.000 → 2 poin')).toBeTruthy();
  });

  it('toggles earning while redeeming independently of the mode, with clear copy for both states', async () => {
    renderSection();
    const dialog = await openDialog();
    const toggle = () => dialog.getByRole('switch', { name: 'Tetap dapat poin saat memakai poin' });

    expect(
      dialog.getByText(/Nonaktif: transaksi yang memakai poin tidak mendapat poin baru/),
    ).toBeTruthy();
    fireEvent.click(toggle());
    expect(dialog.getByText(/Aktif: memakai poin tidak menghentikan/)).toBeTruthy();

    chooseMode(dialog, 'Dari total transaksi');
    expect(dialog.getByText(/Aktif: memakai poin tidak menghentikan/)).toBeTruthy();
    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });

  it('keeps the point value separate from the transaction step', async () => {
    renderSection();
    const dialog = await openDialog();

    chooseMode(dialog, 'Dari total transaksi');
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '200000' },
    });

    expect(
      (dialog.getByLabelText(/Nilai penukaran poin \(Rp\)/) as HTMLInputElement).value,
    ).toMatch(/^1[.,]?000$/);
  });

  it('saves the complete configuration with the Runtime version', async () => {
    const api = renderSection();
    const dialog = await openDialog();

    chooseMode(dialog, 'Dari total transaksi');
    fireEvent.change(dialog.getByLabelText(/Nilai per kelipatan/), {
      target: { value: '200000' },
    });
    fireEvent.change(dialog.getByLabelText('Poin per kelipatan'), { target: { value: '1' } });
    fireEvent.click(dialog.getByRole('switch', { name: 'Tetap dapat poin saat memakai poin' }));
    fireEvent.click(save(dialog));

    await waitFor(() =>
      expect(api.updateConfiguration).toHaveBeenCalledWith({
        expectedVersion: 4,
        pointValue: '1000',
        earningMode: 'TRANSACTION_TOTAL',
        defaultEarningBehavior: 'FIXED',
        defaultFixedPointsPerUnit: 2,
        earnWhileRedeemingPolicy: 'EARN_WHEN_REDEEMING',
        transactionAmountPerStep: '200000',
        transactionPointsPerStep: 1,
      }),
    );
  });

  it('closes on success and stays open with feedback when Runtime rejects the save', async () => {
    const api = renderSection();
    api.updateConfiguration.mockRejectedValueOnce(new Error('409'));
    const dialog = await openDialog();

    fireEvent.click(save(dialog));

    await waitFor(() => expect(api.updateConfiguration).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('dialog', { name: 'Pengaturan poin' })).toBeTruthy();

    fireEvent.click(save(dialog));
    await waitFor(() => expect(api.updateConfiguration).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Pengaturan poin' })).toBeNull(),
    );
  });
});
