import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../app/localization/backoffice-localization-base';
import type { CatalogApi, Item, Variant } from '../../catalog/api/catalog-api';
import { CatalogItemDialog } from '../../catalog/item-editor/ui/catalog-item-dialog';
import type { LoyaltyApi } from '../../../modules/loyalty/loyalty-api';
import type { InventoryApi, StockProfile } from '../api/inventory-api';
import type * as ItemStockStripModule from './item-stock-strip';

// The stock strip reads balances through the Runtime providers; the Stok tab rules are tested here.
vi.mock('./item-stock-strip', async (original) => ({
  ...(await original<typeof ItemStockStripModule>()),
  ItemStockStrip: () => null,
}));

vi.mock('../../../auth/backoffice-auth-context', () => ({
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

const product: Item = {
  id: 'item-1',
  code: 'SHP-10',
  name: 'Shampoo Sachet 10 ml',
  type: 'PRODUCT',
  categoryId: null,
  description: null,
  lifecycle: 'ACTIVE',
  fulfillmentBehavior: 'INSTANT',
  variantSelectionMode: 'OPTIONAL',
  productUsage: 'STANDALONE_AND_COMPONENT',
  version: 1,
  serviceDefinition: null,
};

const variant = (id: string, name: string): Variant => ({
  id,
  code: id.toUpperCase(),
  name,
  status: 'ACTIVE',
  version: 1,
  catalogItemId: 'item-1',
});

const savedProfile = (overrides: Partial<StockProfile> = {}): StockProfile => ({
  openingBalances: [],
  id: 'p-5n',
  catalogItemId: 'item-1',
  catalogVariantId: 'v-5n',
  measureType: 'COUNT',
  baseUnit: 'pcs',
  trackingMethod: 'PERIODIC',
  version: 2,
  locked: false,
  pendingTrackingMethod: null,
  units: [
    {
      id: 'u-pack',
      name: 'pack',
      quantity: '20',
      ofUnitId: null,
      ofStandardUnit: 'pcs',
      unitType: 'FIXED',
      position: 0,
      factorToBase: '20',
    },
    {
      id: 'u-karton',
      name: 'karton',
      quantity: '12',
      ofUnitId: 'u-pack',
      ofStandardUnit: null,
      unitType: 'FIXED',
      position: 1,
      factorToBase: '240',
    },
  ],
  minimumStocks: [{ sellingLocationId: 'loc-1', quantity: '240' }],
  ...overrides,
});

function catalogApi(variants: Variant[] = []) {
  return {
    updateItem: vi.fn(async () => product),
    listVariants: vi.fn(async () => ({ items: variants, limit: 50, offset: 0 })),
    listDefaultPrices: vi.fn(async () => ({ items: [] })),
    getItemImage: vi.fn(async () => null),
  } as unknown as CatalogApi;
}

function inventoryApi(profiles: StockProfile[] = []) {
  let created: StockProfile | null = null;
  return {
    listItemProfiles: vi.fn(async () => profiles),
    createProfile: vi.fn(async (input: { catalogVariantId: string | null }) => {
      created = savedProfile({
        id: 'p-new',
        catalogVariantId: input.catalogVariantId,
        units: [],
        version: 1,
      });
      return created;
    }),
    updateProfile: vi.fn(async () => created),
    addUnit: vi.fn(async () => created),
    updateUnit: vi.fn(),
    removeUnit: vi.fn(),
  };
}

function renderDialog({
  item = product,
  variants = [],
  inventory,
}: {
  item?: Item;
  variants?: Variant[];
  inventory?: { api: ReturnType<typeof inventoryApi>; canConfigure: boolean } | undefined;
}) {
  render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <BackofficeLocalizationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <DToastProvider>
            <CatalogItemDialog
              item={item}
              categories={[]}
              currency="IDR"
              api={catalogApi(variants)}
              loyaltyApi={{} as LoyaltyApi}
              canViewLoyalty={false}
              canConfigureLoyalty={false}
              canViewPricing={false}
              canCreatePricing={false}
              canCreateVariants={false}
              canUpdateVariants={false}
              canManageImage={false}
              canEditComposition={false}
              inventory={
                inventory
                  ? {
                      api: inventory.api as unknown as InventoryApi,
                      canConfigure: inventory.canConfigure,
                      locations: [{ id: 'loc-1', name: 'Nova Kemang' }],
                    }
                  : undefined
              }
              onClose={vi.fn()}
              onSaved={vi.fn()}
            />
          </DToastProvider>
        </QueryClientProvider>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
  return within(screen.getByRole('dialog'));
}

const openStockTab = async (dialog: ReturnType<typeof within>) => {
  const tab = await dialog.findByRole('tab', { name: 'Stok' });
  act(() => {
    fireEvent.click(tab);
  });
};

afterEach(cleanup);

describe('Catalog item Stok tab', () => {
  it('is absent without the INVENTORY grant and for Services', () => {
    const dialog = renderDialog({});
    expect(dialog.queryByRole('tab', { name: 'Stok' })).toBeNull();
    cleanup();
    const service = renderDialog({
      item: { ...product, type: 'SERVICE' },
      inventory: { api: inventoryApi(), canConfigure: true },
    });
    expect(service.queryByRole('tab', { name: 'Stok' })).toBeNull();
  });

  it('starts tracking and saves a new profile with the dialog Save (configure)', async () => {
    const api = inventoryApi();
    const dialog = renderDialog({ inventory: { api, canConfigure: true } });
    await openStockTab(dialog);
    expect(await dialog.findByText('Stok item ini belum dilacak')).toBeTruthy();
    act(() => {
      fireEvent.click(dialog.getByRole('button', { name: 'Lacak stok' }));
    });
    expect(dialog.getByText(/belum punya pergerakan stok/)).toBeTruthy();
    expect(dialog.getByLabelText('Stok saat ini')).toBeTruthy();
    expect(dialog.getByRole('button', { name: 'Simpan pengaturan stok' })).toBeTruthy();
    act(() => {
      fireEvent.click(dialog.getByText('Periodik'));
    });
    act(() => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    });
    await waitFor(() =>
      expect(api.createProfile).toHaveBeenCalledWith({
        catalogItemId: 'item-1',
        catalogVariantId: null,
        measureType: 'COUNT',
        trackingMethod: 'PERIODIC',
        minimumStocks: [],
      }),
    );
    expect(await screen.findByText('Profil stok disimpan.')).toBeTruthy();
  });

  it('is read-only with inventory:read alone', async () => {
    const dialog = renderDialog({
      inventory: {
        api: inventoryApi([savedProfile({ catalogVariantId: null })]),
        canConfigure: false,
      },
    });
    await openStockTab(dialog);
    expect(await dialog.findByText('1 karton = 12 pack = 240 pcs')).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Tambah satuan kemasan' })).toBeNull();
    expect(dialog.queryByRole('button', { name: 'Hapus satuan' })).toBeNull();
    expect((dialog.getAllByLabelText('Nama satuan')[0] as HTMLInputElement).disabled).toBe(true);
  });

  it('shows the pending tracking method note until the next posted count', async () => {
    const dialog = renderDialog({
      inventory: {
        api: inventoryApi([
          savedProfile({ catalogVariantId: null, pendingTrackingMethod: 'PER_TRANSACTION' }),
        ]),
        canConfigure: true,
      },
    });
    await openStockTab(dialog);
    expect(await dialog.findByText('Menunggu: Per transaksi')).toBeTruthy();
    expect(
      dialog.getByText(
        'Metode pelacakan baru berlaku setelah hitung stok berikutnya yang memuat item ini diselesaikan.',
      ),
    ).toBeTruthy();
  });

  it('picks a variant and copies its settings to another variant', async () => {
    const api = inventoryApi([savedProfile()]);
    const dialog = renderDialog({
      variants: [variant('v-5n', '5N'), variant('v-8n', '8N')],
      inventory: { api, canConfigure: true },
    });
    await openStockTab(dialog);
    const picker = await dialog.findByRole('tablist', { name: 'Varian' });
    expect(within(picker).getByRole('tab', { name: /5N\s*Dilacak/ })).toBeTruthy();
    expect(within(picker).getByRole('tab', { name: /8N\s*Tidak dilacak/ })).toBeTruthy();
    await dialog.findByText('1 karton = 12 pack = 240 pcs');
    act(() => {
      fireEvent.click(dialog.getByRole('button', { name: 'Salin ke varian lain' }));
    });
    const copyDialog = within(
      await screen.findByRole('dialog', { name: 'Salin pengaturan stok 5N ke varian lain?' }),
    );
    act(() => {
      fireEvent.click(copyDialog.getByText('8N'));
    });
    act(() => {
      fireEvent.click(copyDialog.getByRole('button', { name: 'Salin pengaturan' }));
    });
    await waitFor(() =>
      expect(api.createProfile).toHaveBeenCalledWith(
        expect.objectContaining({ catalogVariantId: 'v-8n', trackingMethod: 'PERIODIC' }),
      ),
    );
    await waitFor(() => expect(api.addUnit).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Pengaturan stok disalin ke 1 varian.')).toBeTruthy();
  });

  it('shows the copy-table text for a Runtime error code', async () => {
    const api = inventoryApi();
    api.createProfile.mockRejectedValueOnce({
      status: 400,
      code: 'STOCK_PROFILE_VARIANT_REQUIRED',
      message: 'This item has variants. Set up stock for each variant.',
    });
    const dialog = renderDialog({ inventory: { api, canConfigure: true } });
    await openStockTab(dialog);
    act(() => {
      fireEvent.click(dialog.getByRole('button', { name: 'Lacak stok' }));
    });
    act(() => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    });
    expect(
      await screen.findByText('Item ini punya varian. Atur stok untuk setiap varian.'),
    ).toBeTruthy();
  });
});
