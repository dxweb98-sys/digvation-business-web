import type * as BusinessRuntime from '@digvation/business-runtime';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../transaction-history/ui/transaction-history-test-harness';
import { CustomersPage } from './customers-page';

const state = vi.hoisted(() => ({
  permissions: [] as string[],
  capabilities: [] as string[],
  detail: 'ok' as 'ok' | 'error' | 'empty',
}));

const member = {
  id: 'm1',
  memberNumber: 'MBR-001',
  status: 'ACTIVE',
  joinedAt: '2026-01-01T00:00:00.000Z',
};
const ari = {
  id: 'c1',
  name: 'Ari Pratama',
  phoneE164: '+6281234567801',
  status: 'ACTIVE',
  version: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const client = vi.hoisted(() => ({
  get: vi.fn(async (url: string) => {
    if (url.includes('/detail')) {
      if (state.detail === 'error') throw new Error('offline');
      return {
        customer: ari,
        membership: member,
        recentTransactions:
          state.detail === 'empty'
            ? []
            : [
                {
                  saleId: 's1',
                  saleNumber: 'TRX-0142',
                  currency: 'IDR',
                  totalAmount: '185000',
                  finalizedAt: '2026-12-05T07:20:00.000Z',
                },
              ],
        transactionTotal: state.detail === 'empty' ? 0 : 12,
      };
    }
    return {
      items: [
        { ...ari, membership: member },
        { ...ari, id: 'c2', name: 'Maya Lestari', membership: null },
      ],
      total: 2,
      limit: 10,
      offset: 0,
    };
  }),
  patch: vi.fn(),
}));

vi.mock('@digvation/business-runtime', async (importOriginal) => ({
  ...(await importOriginal<typeof BusinessRuntime>()),
  useRuntime: () => ({ apiBaseUrl: 'http://runtime.test', currency: 'IDR' }),
}));

vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({
    session: {
      identity: { userId: 'u1' },
      business: { tenantId: 't1', currency: 'IDR' },
      access: {
        products: [],
        capabilities: state.capabilities,
        foundations: ['CUSTOMER_IDENTITY'],
        permissions: ['backoffice:access', ...state.permissions],
      },
      contextVersion: 'v1',
    },
    createApiClient: () => client,
  }),
  isSessionExpiredError: () => false,
}));

function renderPage() {
  return renderWithProviders(
    <MemoryRouter>
      <CustomersPage />
    </MemoryRouter>,
  );
}

async function openDetail() {
  renderPage();
  fireEvent.click((await screen.findAllByText('Ari Pratama'))[0]!);
  return screen.findByRole('dialog');
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  state.detail = 'ok';
});

describe('CustomersPage', () => {
  it('shows the Member badge only to users who can read Membership', async () => {
    state.permissions = ['customers:manage', 'membership:read'];
    state.capabilities = ['MEMBERSHIP'];
    renderPage();
    expect((await screen.findAllByText('Maya Lestari')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Member').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pelanggan umum').length).toBeGreaterThan(0);
  });

  it('lists recent transactions with the member number and the Membership shortcut', async () => {
    state.permissions = ['customers:manage', 'membership:read'];
    state.capabilities = ['MEMBERSHIP'];
    const dialog = within(await openDetail());
    expect((await dialog.findAllByText('TRX-0142')).length).toBeGreaterThan(0);
    expect(dialog.getByText('MBR-001')).toBeTruthy();
    expect(dialog.getByText('12')).toBeTruthy();
    expect(dialog.getByText('Buka Membership')).toBeTruthy();
    expect(dialog.getByText('Ubah profil')).toBeTruthy();
  });

  it('offers neither Membership nor edit actions without those grants', async () => {
    state.permissions = [];
    state.capabilities = [];
    const dialog = within(await openDetail());
    expect((await dialog.findAllByText('TRX-0142')).length).toBeGreaterThan(0);
    expect(dialog.queryByText('MBR-001')).toBeNull();
    expect(dialog.queryByText('Buka Membership')).toBeNull();
    expect(dialog.queryByText('Ubah profil')).toBeNull();
  });

  it('says so when there are no finalized transactions', async () => {
    state.detail = 'empty';
    state.permissions = [];
    state.capabilities = [];
    const dialog = within(await openDetail());
    expect(
      (await dialog.findAllByText('Belum ada transaksi selesai untuk pelanggan ini.')).length,
    ).toBeGreaterThan(0);
  });

  it('keeps the identity and offers a retry when the history cannot load', async () => {
    state.detail = 'error';
    state.permissions = [];
    state.capabilities = [];
    const dialog = within(await openDetail());
    expect(await dialog.findByText('Coba lagi')).toBeTruthy();
    expect(dialog.getByText('Ari Pratama')).toBeTruthy();
  });

  it('blocks saving a profile with an empty name', async () => {
    state.permissions = ['customers:manage'];
    state.capabilities = [];
    const dialog = within(await openDetail());
    fireEvent.click(await dialog.findByText('Ubah profil'));
    const edit = within(await screen.findByRole('dialog'));
    fireEvent.change(edit.getByLabelText('Nama'), { target: { value: '' } });
    fireEvent.click(edit.getByText('Simpan'));
    expect(await edit.findByText('Isi nama dan nomor telepon nasional yang valid.')).toBeTruthy();
    await waitFor(() => expect(client.patch).not.toHaveBeenCalled());
  });
});
