import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../app/localization/backoffice-localization-base';
import type {
  BusinessPreferences,
  BusinessProfile,
  BusinessTaxConfiguration,
  NumberingPreference,
  SellingLocation,
} from '../api/business-settings-api';
import { BusinessPage, type BusinessView } from './business-page';

const profile: BusinessProfile = {
  name: 'Salon Maju',
  version: 3,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-02T03:00:00.000Z',
};
const preferences: BusinessPreferences = {
  defaultLocale: 'id-ID',
  timezone: 'Asia/Jakarta',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: 'HH:mm',
  version: 5,
  createdAt: null,
  updatedAt: null,
};
const tax: BusinessTaxConfiguration = {
  enabled: true,
  rate: '0.11',
  version: 2,
  createdAt: null,
  updatedAt: null,
} as BusinessTaxConfiguration;
const numbering: NumberingPreference[] = [
  {
    namespace: 'PRODUCT',
    prefix: 'PRD',
    padding: 6,
    currentSequence: 124,
    version: 1,
    createdAt: null,
    updatedAt: null,
  },
  {
    namespace: 'INVOICE',
    prefix: 'INV',
    padding: 6,
    currentSequence: 9,
    version: 1,
    createdAt: null,
    updatedAt: null,
  },
];
const mainLocation: SellingLocation = {
  id: 'loc-1',
  code: 'PUSAT',
  name: 'Toko Pusat',
  status: 'ACTIVE',
  version: 1,
  isMain: true,
  address: 'Jl. Sudirman No. 1',
};

const commissionApi = { listRules: vi.fn() };
const api = {
  getConfiguration: vi.fn(),
  listLocations: vi.fn(),
  getNumbering: vi.fn(),
  updateProfile: vi.fn(),
  updatePreferences: vi.fn(),
  updateTax: vi.fn(),
  updateNumbering: vi.fn(),
  createLocation: vi.fn(),
  updateLocation: vi.fn(),
};

const ALL_PERMISSIONS = [
  'backoffice:access',
  'business-profile:read',
  'business-profile:update',
  'locations:read',
  'locations:create',
  'locations:update',
  'loyalty:read',
  'loyalty:configure',
  'commission:read',
  'commission:configure',
];
let session: unknown;
function makeSession({
  permissions = ALL_PERMISSIONS,
  capabilities = ['TAX_FISCAL', 'LOYALTY_POINTS'],
}: { permissions?: string[]; capabilities?: string[] } = {}) {
  return {
    access: {
      permissions,
      products: ['POS'],
      capabilities,
      foundations: [],
      // Present but without MULTI_BRANCH: this business is limited to one location.
      entitlements: { modules: { ORGANIZATION: {} }, products: { POS: { enabled: true } } },
    },
    effectiveEntitlements: { products: ['POS'], capabilities },
  };
}

vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ status: 'authenticated', session, createApiClient: () => ({}) }),
  isSessionExpiredError: () => false,
}));
vi.mock('@digvation/business-runtime', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useRuntime: () => ({ apiBaseUrl: '' }),
}));
vi.mock('../api/business-settings-api', () => ({
  BusinessSettingsApi: vi.fn(function BusinessSettingsApi() {
    return api;
  }),
}));
vi.mock('../../../modules/loyalty/loyalty-configuration-section', () => ({
  LoyaltyConfigurationSection: () => <p>Loyalty section</p>,
}));
vi.mock('../../../modules/commission/product-commission-api', () => ({
  ProductCommissionApi: vi.fn(function ProductCommissionApi() {
    return commissionApi;
  }),
}));
vi.mock('../../../modules/commission/product-commission-section', () => ({
  ProductCommissionSection: () => <p>Commission section</p>,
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

function renderPage(view: BusinessView = 'overview') {
  render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <BackofficeLocalizationProvider>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <DToastProvider>
            <MemoryRouter>
              <BusinessPage view={view} />
            </MemoryRouter>
          </DToastProvider>
        </QueryClientProvider>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
}

const panel = (name: string) => within(screen.getByRole('region', { name }));

beforeEach(() => {
  session = makeSession();
  for (const fn of Object.values(api)) fn.mockReset();
  api.getConfiguration.mockResolvedValue({
    profile: { ...profile, configured: true },
    preferences,
    tax,
  });
  api.listLocations.mockResolvedValue({ items: [mainLocation], total: 1, limit: 100, offset: 0 });
  api.getNumbering.mockResolvedValue(numbering);
  api.updateProfile.mockResolvedValue(profile);
  api.updatePreferences.mockResolvedValue(preferences);
  api.updateTax.mockResolvedValue(tax);
  api.updateNumbering.mockResolvedValue(numbering[0]);
  commissionApi.listRules.mockReset();
  commissionApi.listRules.mockResolvedValue({
    items: [
      {
        catalogItemId: 'item-1',
        itemName: 'Serum Rambut',
        itemCode: 'PRD-1',
        type: 'FIXED_PER_UNIT',
        commissionPerUnit: '5000.0000',
        currency: 'IDR',
        version: 1,
      },
    ],
    total: 1,
    limit: 3,
    offset: 0,
  });
});
afterEach(cleanup);

describe('Business overview', () => {
  it('shows the profile, tax, loyalty and previews of the list pages', async () => {
    renderPage();

    expect(await screen.findByText('Salon Maju')).toBeTruthy();
    expect(screen.getByText('Bahasa Indonesia')).toBeTruthy();
    expect(screen.getByText('Asia/Jakarta')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByText('Loyalty section')).toBeTruthy();
    expect(await panel('Pajak bisnis').findByText('11%')).toBeTruthy();
    expect(await panel('Lokasi').findByText('Toko Pusat')).toBeTruthy();
    expect(panel('Penomoran').getByText('Produk')).toBeTruthy();
    expect(await panel('Komisi produk').findByText('Serum Rambut')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Lihat semua: Komisi produk' }).getAttribute('href'),
    ).toBe('/business/commission');
  });

  it('leaves out tax, loyalty and commission when the capability or permission is missing', async () => {
    session = makeSession({
      capabilities: [],
      permissions: ['backoffice:access', 'business-profile:read', 'locations:read'],
    });
    renderPage();

    expect(await screen.findByText('Salon Maju')).toBeTruthy();
    expect(screen.queryByText('Loyalty section')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Pajak bisnis' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Komisi produk' })).toBeNull();
    expect(commissionApi.listRules).not.toHaveBeenCalled();
  });

  it('does not query profile-owned configuration without profile read access', async () => {
    session = makeSession({ permissions: ['backoffice:access', 'locations:read'] });
    renderPage();

    await waitFor(() => expect(api.listLocations).toHaveBeenCalled());
    expect(api.getConfiguration).not.toHaveBeenCalled();
    expect(api.getNumbering).not.toHaveBeenCalled();
  });

  it('saves the name through the Business Profile command only', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Ubah informasi bisnis')).toBeTruthy();
    fireEvent.change(dialog.getByLabelText('Nama bisnis'), { target: { value: ' Salon Baru ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Salon Maju', version: 3 }),
        'Salon Baru',
      ),
    );
    expect(api.updatePreferences).not.toHaveBeenCalled();
  });

  it('saves language & time through the Business Preferences command only', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByLabelText('Zona waktu'));
    fireEvent.click(screen.getByRole('option', { name: 'Asia/Makassar (WITA)' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(api.updatePreferences).toHaveBeenCalledWith(preferences, {
        defaultLocale: 'id-ID',
        timezone: 'Asia/Makassar',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: 'HH:mm',
      }),
    );
    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  it('shows values without edit actions to read-only users', async () => {
    session = makeSession({
      permissions: ['backoffice:access', 'business-profile:read', 'locations:read'],
    });
    renderPage();

    expect(await screen.findByText('Salon Maju')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ubah informasi' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ubah pajak' })).toBeNull();
  });
});

describe('Locations page', () => {
  it('keeps a single-location business from adding another branch', async () => {
    renderPage('locations');

    expect((await screen.findAllByText('Toko Pusat')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('PUSAT').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lokasi utama').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Tambah lokasi' })).toBeNull();
  });
});

describe('Tax card', () => {
  it('shows the stored rate as a percentage and saves it back as a rate', async () => {
    renderPage();

    const section = panel('Pajak bisnis');
    expect(await section.findByText('11%')).toBeTruthy();
    expect(section.getByText('Aktif')).toBeTruthy();

    fireEvent.click(section.getByRole('button', { name: 'Ubah pajak' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Persentase pajak'), { target: { value: '12.5' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(api.updateTax).toHaveBeenCalledWith(tax, { enabled: true, rate: '0.125' }),
    );
  });
});

describe('Numbering page', () => {
  it('lists namespaces once and edits only prefix and padding', async () => {
    renderPage('numbering');

    expect((await screen.findAllByText('PRD')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('000124').length).toBeGreaterThan(0);
    // Invoices apply because POS is enabled.
    expect(screen.getAllByText('INV').length).toBeGreaterThan(0);

    const row = screen
      .getAllByText('PRD')
      .map((node) => node.closest('tr'))
      .find((node): node is HTMLTableRowElement => Boolean(node))!;
    fireEvent.click(row.querySelector('[data-ds-component="dropdown-trigger"] > *')!);
    fireEvent.click((await screen.findAllByText('Ubah penomoran')).at(-1)!);

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Penomoran Produk')).toBeTruthy();
    expect(dialog.getByText('PRD-000125')).toBeTruthy();
    expect(dialog.getByText(/Nomor terakhir yang dipakai: PRD-000124/)).toBeTruthy();
    expect(dialog.queryByDisplayValue('124')).toBeNull();
    fireEvent.change(dialog.getByLabelText('Awalan'), { target: { value: 'prod' } });
    fireEvent.change(dialog.getByLabelText('Jumlah digit'), { target: { value: '8' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(api.updateNumbering).toHaveBeenCalledWith(numbering[0], {
        prefix: 'PROD',
        padding: 8,
      }),
    );
  });
});

describe('Business dialogs', () => {
  it('loads the stored values into the information dialog', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.getByLabelText('Zona waktu').textContent).toContain('Asia/Jakarta (WIB)');
  });

  it('keeps the saved values when a dialog is cancelled', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    let dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Nama bisnis'), { target: { value: 'Draft' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Batal' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.updateProfile).not.toHaveBeenCalled();
    expect(screen.getByText('Salon Maju')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ubah informasi' }));
    dialog = within(await screen.findByRole('dialog'));
    expect((dialog.getByLabelText('Nama bisnis') as HTMLInputElement).value).toBe('Salon Maju');
  });

  it('shows the name error next to the field and blocks saving', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    const profileDialog = within(await screen.findByRole('dialog'));
    fireEvent.change(profileDialog.getByLabelText('Nama bisnis'), { target: { value: '  ' } });
    expect(profileDialog.getByText('Masukkan nama bisnis.')).toBeTruthy();
    expect(
      (profileDialog.getByRole('button', { name: 'Simpan' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(profileDialog.getByRole('button', { name: 'Batal' }));
  });

  it('sends one save while a request is in flight and locks Cancel', async () => {
    let finish: (value: unknown) => void = () => undefined;
    api.updateProfile.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah informasi' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByLabelText('Nama bisnis'), { target: { value: 'Salon Baru' } });
    const save = dialog.getByRole('button', { name: 'Simpan' });
    fireEvent.click(save);
    fireEvent.click(save);

    await waitFor(() =>
      expect((dialog.getByRole('button', { name: 'Batal' }) as HTMLButtonElement).disabled).toBe(
        true,
      ),
    );
    expect(api.updateProfile).toHaveBeenCalledTimes(1);
    finish(profile);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('turns tax off without changing the stored rate, and rejects rates above 100%', async () => {
    renderPage();
    fireEvent.click(await panel('Pajak bisnis').findByRole('button', { name: 'Ubah pajak' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(screen.getByRole('dialog').querySelectorAll('section')).toHaveLength(1);
    expect(dialog.getByText('Pajak transaksi')).toBeTruthy();

    fireEvent.change(dialog.getByLabelText('Persentase pajak'), { target: { value: '150' } });
    expect(dialog.getByText('Persentase pajak harus antara 0 dan 100.')).toBeTruthy();
    expect((dialog.getByRole('button', { name: 'Simpan' }) as HTMLButtonElement).disabled).toBe(
      true,
    );

    fireEvent.change(dialog.getByLabelText('Persentase pajak'), { target: { value: '11' } });
    fireEvent.click(dialog.getByLabelText('Pajak transaksi'));
    fireEvent.click(screen.getByRole('option', { name: 'Tidak aktif' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));

    await waitFor(() =>
      expect(api.updateTax).toHaveBeenCalledWith(tax, { enabled: false, rate: '0.11' }),
    );
  });

  it('rejects an invalid numbering prefix and keeps the sequence read-only', async () => {
    renderPage('numbering');
    const row = (await screen.findAllByText('PRD'))
      .map((node) => node.closest('tr'))
      .find((node): node is HTMLTableRowElement => Boolean(node))!;
    fireEvent.click(row.querySelector('[data-ds-component="dropdown-trigger"] > *')!);
    fireEvent.click((await screen.findAllByText('Ubah penomoran')).at(-1)!);
    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.getByText(/PRD-000124/)).toBeTruthy();
    expect(dialog.queryByDisplayValue('124')).toBeNull();
    fireEvent.change(dialog.getByLabelText('Awalan'), { target: { value: '-P' } });
    expect((dialog.getByRole('button', { name: 'Simpan' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(api.updateNumbering).not.toHaveBeenCalled();
  });
});
