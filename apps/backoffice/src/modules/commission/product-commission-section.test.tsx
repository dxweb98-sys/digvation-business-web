import { DToastProvider } from '@digvation/ui';
import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ProductCommissionApi, ProductCommissionRule } from './product-commission-api';
import { ProductCommissionSection } from './product-commission-section';
import { BackofficeLocalizationProvider } from '../../app/localization/backoffice-localization-base';

vi.mock('../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ status: 'authenticated', session: null }),
  isSessionExpiredError: () => false,
}));

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'test' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

afterEach(cleanup);

const rule = (overrides: Partial<ProductCommissionRule> = {}): ProductCommissionRule => ({
  catalogItemId: 'shampoo',
  type: 'FIXED_PER_UNIT',
  commissionPerUnit: '5000.0000',
  currency: 'IDR',
  itemCode: 'SHAMPOO',
  itemName: 'Shampoo Premium',
  version: 1,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const catalog = [
  { id: 'shampoo', code: 'SHAMPOO', name: 'Shampoo Premium', type: 'PRODUCT' },
  { id: 'serum', code: 'SERUM', name: 'Hair Serum', type: 'PRODUCT' },
  { id: 'cut', code: 'CUT', name: 'Hair Cut', type: 'SERVICE' },
];

function renderSection(
  options: { rules?: ProductCommissionRule[]; canConfigure?: boolean; total?: number } = {},
) {
  const rules = options.rules ?? [rule()];
  const api = {
    listRules: vi.fn().mockResolvedValue({
      items: rules,
      total: options.total ?? rules.length,
      limit: 20,
      offset: 0,
    }),
    setRule: vi.fn().mockResolvedValue(rule()),
    removeRule: vi.fn().mockResolvedValue(rule()),
  };
  const loadProducts = vi.fn().mockResolvedValue({ items: catalog });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DeploymentBootstrapProvider config={bootstrap}>
        <BackofficeLocalizationProvider>
          <DToastProvider>
            <ProductCommissionSection
              api={api as unknown as ProductCommissionApi}
              loadProducts={loadProducts}
              canConfigure={options.canConfigure ?? true}
            />
          </DToastProvider>
        </BackofficeLocalizationProvider>
      </DeploymentBootstrapProvider>
    </QueryClientProvider>,
  );
  return { api, loadProducts };
}

function openProducts(dialog: ReturnType<typeof within>) {
  const input = dialog.getByRole('combobox', { name: 'Produk komisi' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: 'Ha' } });
}

describe('Product commission configuration', () => {
  it('lists configured Products with the exact per-item amount and no enabled toggle', async () => {
    renderSection({
      rules: [
        rule(),
        rule({ catalogItemId: 'serum', itemName: 'Hair Serum', commissionPerUnit: '7500.0000' }),
      ],
    });
    expect(await screen.findAllByText('Shampoo Premium')).toBeTruthy();
    expect(screen.getAllByText('Rp 5.000').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rp 7.500').length).toBeGreaterThan(0);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('requests one bounded page of rules', async () => {
    const { api } = renderSection({ total: 45 });
    await screen.findAllByText('Shampoo Premium');
    expect(api.listRules).toHaveBeenCalledWith({ limit: 20, offset: 0 });
  });

  it('hides configuration actions without commission:configure', async () => {
    renderSection({ canConfigure: false });
    await screen.findAllByText('Shampoo Premium');
    expect(screen.queryByRole('button', { name: /Tambah produk/ })).toBeNull();
  });

  it('adds a Product with a valid amount and offers no Service or duplicate', async () => {
    const { api } = renderSection();
    await screen.findAllByText('Shampoo Premium');
    fireEvent.click(screen.getAllByRole('button', { name: /Tambah produk/ })[0]!);
    const dialog = within(await screen.findByRole('dialog'));

    openProducts(dialog);
    expect(await screen.findByRole('option', { name: /Hair Serum/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Hair Cut/ })).toBeNull();
    expect(screen.queryByRole('option', { name: /Shampoo Premium/ })).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /Hair Serum/ }));

    fireEvent.change(dialog.getByLabelText(/Komisi per item/), { target: { value: '7500' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(api.setRule).toHaveBeenCalledWith('serum', {
        expectedVersion: 0,
        commissionPerUnit: '7500',
      }),
    );
  });

  it('saves the replacement product while retaining the entered commission', async () => {
    const { api } = renderSection({ rules: [] });
    fireEvent.click((await screen.findAllByRole('button', { name: /Tambah produk/ }))[0]!);
    const dialog = within(await screen.findByRole('dialog'));
    const input = dialog.getByRole('combobox', { name: 'Produk komisi' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Shampoo' } });
    fireEvent.click(await screen.findByRole('option', { name: /Shampoo Premium/ }));
    fireEvent.change(dialog.getByLabelText(/Komisi per item/), { target: { value: '7500' } });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Serum' } });
    fireEvent.click(await screen.findByRole('option', { name: /Hair Serum/ }));
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(api.setRule).toHaveBeenCalledWith('serum', {
        expectedVersion: 0,
        commissionPerUnit: '7500',
      }),
    );
    expect(api.setRule).toHaveBeenCalledTimes(1);
  });

  it('selects a product by keyboard and clears it before saving', async () => {
    const { api } = renderSection({ rules: [] });
    fireEvent.click((await screen.findAllByRole('button', { name: /Tambah produk/ }))[0]!);
    const dialog = within(await screen.findByRole('dialog'));
    const input = dialog.getByRole('combobox', { name: 'Produk komisi' }) as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Serum' } });
    await screen.findByRole('option', { name: /Hair Serum/ });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(input.value).toContain('Hair Serum'));
    fireEvent.change(dialog.getByLabelText(/Komisi per item/), { target: { value: '7500' } });

    fireEvent.click(dialog.getByRole('button', { name: 'Hapus pilihan' }));
    await waitFor(() => expect(input.value).toBe(''));
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    expect(api.setRule).not.toHaveBeenCalled();

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Shampoo' } });
    await screen.findByRole('option', { name: /Shampoo Premium/ });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(api.setRule).toHaveBeenCalledWith('shampoo', {
        expectedVersion: 0,
        commissionPerUnit: '7500',
      }),
    );
    expect(api.setRule).toHaveBeenCalledTimes(1);
  });

  it.each(['0', 'abc'])(
    'does not save the invalid amount %p (negative is covered by the model)',
    async (value) => {
      const { api } = renderSection();
      await screen.findAllByText('Shampoo Premium');
      fireEvent.click(screen.getAllByRole('button', { name: /Tambah produk/ })[0]!);
      const dialog = within(await screen.findByRole('dialog'));
      openProducts(dialog);
      fireEvent.click(await screen.findByRole('option', { name: /Hair Serum/ }));
      fireEvent.change(dialog.getByLabelText(/Komisi per item/), { target: { value } });
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
      expect(api.setRule).not.toHaveBeenCalled();
    },
  );

  it('stops a commission for future sales only, using the existing remove operation', async () => {
    const { api } = renderSection();
    const row = (await screen.findAllByText('Shampoo Premium'))
      .map((node) => node.closest('tr'))
      .find((node): node is HTMLTableRowElement => Boolean(node))!;
    fireEvent.click(row.querySelector('[data-ds-component="dropdown-trigger"] > *')!);
    fireEvent.click((await screen.findAllByText('Hentikan komisi')).at(-1)!);

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Hentikan komisi?')).toBeTruthy();
    expect(dialog.getByText('Hentikan komisi Shampoo Premium?')).toBeTruthy();
    expect(
      dialog.getByText(
        'Produk ini tidak memberi komisi pada transaksi berikutnya. Komisi dari transaksi sebelumnya tetap tercatat.',
      ),
    ).toBeTruthy();
    expect(dialog.queryByText(/Hapus|dihapus/)).toBeNull();

    fireEvent.click(dialog.getByRole('button', { name: 'Hentikan komisi' }));
    await waitFor(() => expect(api.removeRule).toHaveBeenCalledWith(rule()));
    expect(api.setRule).not.toHaveBeenCalled();
  });

  it('edits an existing amount with the product shown as read-only identity', async () => {
    const { api } = renderSection();
    const row = (await screen.findAllByText('Shampoo Premium'))
      .map((node) => node.closest('tr'))
      .find((node): node is HTMLTableRowElement => Boolean(node))!;
    fireEvent.click(row.querySelector('[data-ds-component="dropdown-trigger"] > *')!);
    fireEvent.click((await screen.findAllByText('Ubah nominal')).at(-1)!);

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Ubah nominal komisi')).toBeTruthy();
    expect(dialog.getByText(/Shampoo Premium/)).toBeTruthy();
    expect(dialog.queryByRole('combobox')).toBeNull();
    fireEvent.change(dialog.getByLabelText(/Komisi per item/), { target: { value: '6000' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    await waitFor(() =>
      expect(api.setRule).toHaveBeenCalledWith('shampoo', {
        expectedVersion: 1,
        commissionPerUnit: '6000',
      }),
    );
  });
});
