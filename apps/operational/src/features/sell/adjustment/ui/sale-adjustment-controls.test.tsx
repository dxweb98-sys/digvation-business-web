import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation-labs/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Sale, SaleAdjustment } from '../../transaction/model/cashier-transaction.types';
import type { useCashierTransactionWorkspace } from '../../workspace/model/use-cashier-transaction-workspace';
import { SaleAdjustmentControls } from './sale-adjustment-controls';

vi.mock('../../transaction/api/cashier-transaction-adapter-factory', () => ({
  createCashierTransactionAdapter: () => ({}),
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
  type: 'FIXED_AMOUNT',
  configuredValue: '5000.0000',
  requestedValue: null,
  actorId: null,
  actorKind: null,
  reason: null,
  createdAt: '2026-12-08T00:00:00.000Z',
} as const;

const itemPromotion: SaleAdjustment = {
  ...base,
  id: 'adj-item',
  source: 'PROMOTION',
  scope: 'ITEM',
  actualAmount: '5000.0000',
  promotionId: 'promo-item',
  label: 'Promo Haircut',
  saleLineId: 'line-1',
};
const transactionPromotion: SaleAdjustment = {
  ...base,
  id: 'adj-transaction',
  source: 'PROMOTION',
  scope: 'TRANSACTION',
  actualAmount: '10000.0000',
  promotionId: 'promo-transaction',
  label: 'Promo Desember',
  saleLineId: null,
};
const manualDiscount: SaleAdjustment = {
  ...base,
  id: 'adj-manual',
  source: 'MANUAL_DISCOUNT',
  scope: 'TRANSACTION',
  actualAmount: '7500.0000',
  promotionId: null,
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
    orderDiscountType: adjustments.includes(manualDiscount) ? 'FIXED_AMOUNT' : null,
    lines: [{ id: 'line-1', itemNameSnapshot: 'Haircut Pria' }],
  } as unknown as Sale;
}

function renderCard(current: Sale) {
  const workspace = {
    viewModel: { sale: current, monetaryMutation: { state: 'AVAILABLE' } },
    isCoreMutating: false,
    cart: { lines: [], isLocalDraft: false },
    commitDraft: vi.fn(),
    setOrderDiscount: vi.fn(),
    clearOrderDiscount: vi.fn(),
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
  return screen.getByText('Promo & diskon').closest('section') as HTMLElement;
}

afterEach(cleanup);

describe('checkout Promo & diskon card', () => {
  it('shows the empty state and "Tambah promo" when nothing applies', () => {
    const card = renderCard(sale([]));
    expect(within(card).getByText('Belum ada promo atau diskon.')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Tambah promo' })).toBeTruthy();
  });

  it('lists an item-scoped code promotion per item, with the applied code and "Atur"', () => {
    const card = renderCard(sale([itemPromotion], 'HAIRCUT5'));
    expect(within(card).queryByText('Belum ada promo atau diskon.')).toBeNull();
    expect(within(card).getByText('HAIRCUT5')).toBeTruthy();
    expect(within(card).getByText('Kode diterapkan ke transaksi ini')).toBeTruthy();
    expect(within(card).getByText('Promo Haircut')).toBeTruthy();
    expect(within(card).getByText('Promo · HAIRCUT5 · Per item · Haircut Pria')).toBeTruthy();
    expect(within(card).getByText(/5\.000/)).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Atur' })).toBeTruthy();
    expect(within(card).queryByRole('button', { name: 'Tambah promo' })).toBeNull();
  });

  it('shows the applied code even before Runtime returns an adjustment', () => {
    const card = renderCard(sale([], 'HAIRCUT5'));
    expect(within(card).getByText('HAIRCUT5')).toBeTruthy();
    expect(within(card).queryByText('Belum ada promo atau diskon.')).toBeNull();
    expect(within(card).getByRole('button', { name: 'Atur' })).toBeTruthy();
  });

  it('keeps a transaction promotion as before', () => {
    const card = renderCard(sale([transactionPromotion]));
    expect(within(card).getByText('Promo Desember')).toBeTruthy();
    expect(within(card).getByText('Promo')).toBeTruthy();
    expect(within(card).getByText(/10\.000/)).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Atur' })).toBeTruthy();
  });

  it('keeps a manual discount as before', () => {
    const card = renderCard(sale([manualDiscount]));
    expect(within(card).getByText('Diskon manual')).toBeTruthy();
    expect(within(card).getByText('Diskon manual · Kompensasi layanan')).toBeTruthy();
    expect(within(card).getByText(/7\.500/)).toBeTruthy();
  });

  it('lists a promotion and a manual discount together', () => {
    const card = renderCard(sale([itemPromotion, manualDiscount], 'HAIRCUT5'));
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    expect(within(card).getByText('Promo Haircut')).toBeTruthy();
    expect(within(card).getByText('Diskon manual')).toBeTruthy();
  });
});
