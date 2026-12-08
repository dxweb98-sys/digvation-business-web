import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation-labs/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Sale, SaleAdjustment } from '../../transaction/model/cashier-transaction.types';
import type { useCashierTransactionWorkspace } from '../../workspace/model/use-cashier-transaction-workspace';
import { SaleAdjustmentControls } from './sale-adjustment-controls';

const adapter = vi.hoisted(() => ({
  clearPromotionCode: vi.fn(),
  getSale: vi.fn(),
}));
vi.mock('../../transaction/api/cashier-transaction-adapter-factory', () => ({
  createCashierTransactionAdapter: () => adapter,
}));
vi.mock('@digvation/pos-auth', () => ({
  useAuth: () => ({ authPort: {}, session: { access: { capabilities: ['PROMOTIONS'] } } }),
}));
vi.mock('@digvation/pos-runtime', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRuntime: () => ({ apiBaseUrl: '', locale: 'id-ID', currency: 'IDR' }),
}));

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'staging' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

const base = {
  type: 'PERCENTAGE',
  configuredValue: '0.2',
  requestedValue: null,
  actorId: null,
  actorKind: null,
  reason: null,
  createdAt: '2026-12-08T00:00:00.000Z',
} as const;

const promo = (id: string, saleLineId: string, actualAmount: string): SaleAdjustment => ({
  ...base,
  id,
  source: 'PROMOTION',
  scope: 'ITEM',
  actualAmount,
  promotionId: 'promo-smooth',
  promotionMode: 'CODE',
  label: 'Smoothing 20%',
  saleLineId,
});
const automatic: SaleAdjustment = {
  ...base,
  id: 'adj-auto',
  source: 'PROMOTION',
  scope: 'TRANSACTION',
  actualAmount: '10000.0000',
  promotionId: 'promo-auto',
  promotionMode: 'AUTOMATIC',
  label: 'Promo Desember',
  saleLineId: null,
};
const manual: SaleAdjustment = {
  ...base,
  id: 'adj-manual',
  source: 'MANUAL_DISCOUNT',
  scope: 'TRANSACTION',
  type: 'FIXED_AMOUNT',
  configuredValue: '7500.0000',
  actualAmount: '7500.0000',
  promotionId: null,
  promotionMode: null,
  label: '',
  saleLineId: null,
  reason: 'Kompensasi layanan',
};

function sale(adjustments: SaleAdjustment[], promotionCode: string | null = null): Sale {
  return {
    id: 'sale-1',
    status: 'OPEN',
    version: 1,
    currency: 'IDR',
    totalAmount: '80000.0000',
    promotionCode,
    adjustments,
    orderDiscountType: adjustments.includes(manual) ? 'FIXED_AMOUNT' : null,
    lines: [
      { id: 'line-1', itemNameSnapshot: 'Smoothing Curly' },
      { id: 'line-2', itemNameSnapshot: 'Smoothing Lurus' },
    ],
  } as unknown as Sale;
}

function renderCard(current: Sale, monetary: 'AVAILABLE' | 'DISABLED' = 'AVAILABLE') {
  const clearOrderDiscount = vi.fn();
  const workspace = {
    viewModel: {
      sale: current,
      monetaryMutation:
        monetary === 'AVAILABLE' ? { state: 'AVAILABLE' } : { state: 'DISABLED', reason: 'SYNC' },
    },
    isCoreMutating: false,
    cart: { lines: [], isLocalDraft: false },
    commitDraft: vi.fn(),
    setOrderDiscount: vi.fn(),
    clearOrderDiscount,
  } as unknown as ReturnType<typeof useCashierTransactionWorkspace>;
  render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <QueryClientProvider client={new QueryClient()}>
        <DToastProvider>
          <SaleAdjustmentControls workspace={workspace} placement="payment" />
        </DToastProvider>
      </QueryClientProvider>
    </DeploymentBootstrapProvider>,
  );
  const card = screen.getByText('Promo & diskon').closest('section') as HTMLElement;
  return { card, clearOrderDiscount };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('checkout Promo & diskon card', () => {
  it('shows the empty state and "Tambah promo" when nothing applies', () => {
    const { card } = renderCard(sale([]));
    expect(within(card).getByText('Belum ada promo atau diskon.')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Tambah promo' })).toBeTruthy();
    expect(within(card).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('shows a code promotion on one line as one entry, without a separate code chip', () => {
    const { card } = renderCard(sale([promo('adj-1', 'line-1', '30000.0000')], 'SMOOTH20'));
    expect(within(card).getAllByRole('listitem')).toHaveLength(1);
    expect(within(card).getByText('Smoothing 20%')).toBeTruthy();
    expect(within(card).getByText('Kode SMOOTH20 · Per item · Smoothing Curly')).toBeTruthy();
    expect(within(card).getByText(/30\.000/)).toBeTruthy();
    expect(within(card).queryByText('Kode diterapkan ke transaksi ini')).toBeNull();
    expect(within(card).getAllByText(/SMOOTH20/)).toHaveLength(1);
    expect(within(card).getByRole('button', { name: 'Atur' })).toBeTruthy();
  });

  it('keeps a code promotion on two lines as one entry with each Runtime line amount', () => {
    const { card } = renderCard(
      sale(
        [promo('adj-1', 'line-1', '30000.0000'), promo('adj-2', 'line-2', '25000.0000')],
        'SMOOTH20',
      ),
    );
    const entry = within(card).getByText('Smoothing 20%').closest('li') as HTMLElement;
    expect(within(card).getAllByText('Smoothing 20%')).toHaveLength(1);
    expect(
      within(entry).getByText('Kode SMOOTH20 · Per item · Smoothing Curly, Smoothing Lurus'),
    ).toBeTruthy();
    expect(within(entry).getByText(/30\.000/)).toBeTruthy();
    expect(within(entry).getByText(/25\.000/)).toBeTruthy();
    // No Web sum of the two Runtime amounts.
    expect(within(entry).queryByText(/55\.000/)).toBeNull();
  });

  it('shows an applied code with no qualifying line as one entry with a note', () => {
    const { card } = renderCard(sale([], 'SMOOTH20'));
    expect(within(card).getAllByRole('listitem')).toHaveLength(1);
    expect(within(card).getByText('SMOOTH20')).toBeTruthy();
    expect(within(card).getByText('Kode SMOOTH20')).toBeTruthy();
    expect(within(card).getByText('Belum ada item yang memenuhi syarat kode ini.')).toBeTruthy();
    expect(within(card).queryByText('Belum ada promo atau diskon.')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Hapus kode promo SMOOTH20' })).toBeTruthy();
  });

  it('marks an automatic promotion and offers no remove action', () => {
    const { card } = renderCard(sale([automatic]));
    expect(within(card).getByText('Promo Desember')).toBeTruthy();
    expect(within(card).getByText('Otomatis · Seluruh transaksi')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: /Hapus/ })).toBeNull();
  });

  it('keeps a code item promotion and an automatic transaction promotion apart', () => {
    const { card } = renderCard(
      sale([promo('adj-1', 'line-1', '30000.0000'), automatic, manual], 'SMOOTH20'),
    );
    expect(within(card).getAllByRole('listitem')).toHaveLength(3);
    const code = within(card).getByText('Smoothing 20%').closest('li') as HTMLElement;
    expect(within(code).getByText('Kode SMOOTH20 · Per item · Smoothing Curly')).toBeTruthy();
    expect(within(code).getByRole('button', { name: 'Hapus kode promo SMOOTH20' })).toBeTruthy();
    const auto = within(card).getByText('Promo Desember').closest('li') as HTMLElement;
    expect(within(auto).getByText('Otomatis · Seluruh transaksi')).toBeTruthy();
    expect(within(auto).getByText(/10\.000/)).toBeTruthy();
    expect(within(auto).queryByRole('button')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Hapus diskon transaksi' })).toBeTruthy();
  });

  it('without promotionMode, does not attribute the code across several promotions', () => {
    const legacy = (adjustment: SaleAdjustment): SaleAdjustment => {
      const rest = { ...adjustment };
      delete rest.promotionMode;
      return rest;
    };
    const { card } = renderCard(
      sale([legacy(promo('adj-1', 'line-1', '30000.0000')), legacy(automatic)], 'SMOOTH20'),
    );
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(within(card).queryByRole('button', { name: /Hapus kode promo/ })).toBeNull();
    expect(within(card).queryByText(/Otomatis/)).toBeNull();
  });

  it('keeps the manual transaction discount with its remove action', () => {
    const { card } = renderCard(sale([manual]));
    expect(within(card).getByText('Diskon manual')).toBeTruthy();
    expect(within(card).getByText('Diskon manual · Kompensasi layanan')).toBeTruthy();
    expect(within(card).getByText(/7\.500/)).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Hapus diskon transaksi' })).toBeTruthy();
  });

  it('lists a code promotion and a manual discount as two entries', () => {
    const { card } = renderCard(sale([promo('adj-1', 'line-1', '30000.0000'), manual], 'SMOOTH20'));
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(within(card).getByRole('button', { name: 'Hapus kode promo SMOOTH20' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Hapus diskon transaksi' })).toBeTruthy();
  });

  it('removes the code with the clear promotion code command', async () => {
    const current = sale([promo('adj-1', 'line-1', '30000.0000')], 'SMOOTH20');
    adapter.clearPromotionCode.mockResolvedValue({ ...current, promotionCode: null });
    const { card } = renderCard(current);
    fireEvent.click(within(card).getByRole('button', { name: 'Hapus kode promo SMOOTH20' }));
    await waitFor(() => expect(adapter.clearPromotionCode).toHaveBeenCalledTimes(1));
    expect(adapter.clearPromotionCode.mock.calls[0]?.slice(0, 2)).toEqual(['sale-1', 1]);
  });

  it('removes the transaction discount with the clear order discount command', () => {
    const { card, clearOrderDiscount } = renderCard(sale([manual]));
    fireEvent.click(within(card).getByRole('button', { name: 'Hapus diskon transaksi' }));
    expect(clearOrderDiscount).toHaveBeenCalledTimes(1);
    expect(adapter.clearPromotionCode).not.toHaveBeenCalled();
  });

  it('hides every remove action when a monetary change is not available', () => {
    const { card } = renderCard(
      sale([promo('adj-1', 'line-1', '30000.0000'), manual], 'SMOOTH20'),
      'DISABLED',
    );
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(within(card).queryByRole('button', { name: /Hapus/ })).toBeNull();
  });
});
