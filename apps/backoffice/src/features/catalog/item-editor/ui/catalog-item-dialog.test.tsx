import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../../app/localization/backoffice-localization-base';
import type { CatalogApi, Item, Variant } from '../../api/catalog-api';
import { CatalogItemDialog } from './catalog-item-dialog';
import type { LoyaltyApi } from '../../../../modules/loyalty/loyalty-api';

vi.mock('../../../../auth/backoffice-auth-context', () => ({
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

const existingItem: Item = {
  id: 'item-1',
  code: 'PRD-1',
  name: 'Kopi',
  type: 'PRODUCT',
  categoryId: null,
  description: null,
  lifecycle: 'ACTIVE',
  fulfillmentBehavior: 'INSTANT',
  variantSelectionMode: 'REQUIRED',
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

function fakeApi(overrides: Record<string, ReturnType<typeof vi.fn>> = {}) {
  let created = 0;
  return {
    createItem: vi.fn(async () => existingItem),
    updateItem: vi.fn(async () => existingItem),
    createVariant: vi.fn(async (itemId: string, input: { name: string }) =>
      variant(`v-${++created}`, input.name),
    ),
    updateVariant: vi.fn(
      async (itemId: string, record: Variant, input: { code?: string; name?: string }) => ({
        ...record,
        catalogItemId: itemId,
        ...input,
        version: record.version + 1,
      }),
    ),
    createPrice: vi.fn(async () => ({})),
    changePrice: vi.fn(async () => ({})),
    changeVariantPrices: vi.fn(
      async (input: { amount: string; catalogVariantIds?: string[]; effectiveFrom: string }) => ({
        items: input.catalogVariantIds ?? [],
      }),
    ),
    listDefaultPrices: vi.fn(async () => ({ items: [] })),
    listVariants: vi.fn(async () => ({ items: [], limit: 50, offset: 0 })),
    resolvePrice: vi.fn(),
    getItemImage: vi.fn(async () => null),
    replaceItemImage: vi.fn(),
    removeItemImage: vi.fn(),
    ...overrides,
  };
}

function fakeLoyaltyApi() {
  return {
    getConfiguration: vi.fn(async () => ({
      configured: true,
      defaultEarningBehavior: 'FIXED' as const,
      defaultFixedPointsPerUnit: 1,
      pointValue: '100.0000',
      currency: 'IDR',
      version: 1,
    })),
    listEarningRules: vi.fn(async () => []),
    updateEarningRule: vi.fn(),
  } as unknown as LoyaltyApi;
}

function renderDialog(
  mocks: ReturnType<typeof fakeApi>,
  item: Item | null,
  loyalty: {
    api?: LoyaltyApi;
    canView?: boolean;
    canConfigure?: boolean;
    pricingOnly?: boolean;
    canSellProducts?: boolean;
    canManageProducts?: boolean;
    canSellServices?: boolean;
    createRetry?: boolean;
  } = {},
) {
  const api = mocks as unknown as CatalogApi;
  const onClose = vi.fn();
  render(
    <DeploymentBootstrapProvider
      config={{ ...bootstrap, catalogCreateRetry: loyalty.createRetry === true }}
    >
      <BackofficeLocalizationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <DToastProvider>
            <CatalogItemDialog
              item={item}
              initialTab={loyalty.pricingOnly ? 'pricing' : 'additional'}
              pricingOnly={loyalty.pricingOnly ?? false}
              categories={[]}
              currency="IDR"
              api={api}
              loyaltyApi={loyalty.api ?? ({} as LoyaltyApi)}
              canViewLoyalty={loyalty.canView ?? false}
              canConfigureLoyalty={loyalty.canConfigure ?? false}
              canViewPricing
              canCreatePricing
              canCreateVariants
              canUpdateVariants={!loyalty.pricingOnly}
              canManageImage={false}
              canEditComposition={false}
              canSellProducts={loyalty.canSellProducts ?? true}
              canManageProducts={loyalty.canManageProducts ?? loyalty.canSellProducts ?? true}
              canSellServices={loyalty.canSellServices ?? true}
              onClose={onClose}
              onSaved={vi.fn()}
            />
          </DToastProvider>
        </QueryClientProvider>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
  return { onClose, dialog: () => screen.getByRole('dialog') };
}

const type = (element: HTMLElement, value: string) =>
  act(() => {
    fireEvent.change(element, { target: { value } });
  });

const openPricingTab = (scope: ReturnType<typeof within>) =>
  act(() => {
    fireEvent.click(scope.getByRole('tab', { name: /Harga & varian/ }));
  });

afterEach(cleanup);

async function chooseSellingMode(scope: ReturnType<typeof within>, label: string | RegExp) {
  await act(async () => fireEvent.click(scope.getByRole('button', { name: /Cara menjual/ })));
  await act(async () => fireEvent.click(await screen.findByRole('option', { name: label })));
}

describe('CatalogItemDialog variant pricing', () => {
  it.each([false, true])(
    'allows Inventory to create Products without checkout sales (services: %s)',
    async (canSellServices) => {
      const api = fakeApi();
      const { dialog } = renderDialog(api, null, {
        canSellProducts: false,
        canManageProducts: true,
        canSellServices,
      });
      const scope = within(dialog());
      await type(scope.getByLabelText('Nama item'), 'Barang stok');
      const sellAtCheckout = scope.getByRole('switch', { name: /Dijual di kasir/ });
      expect(sellAtCheckout.getAttribute('aria-checked')).toBe('false');
      expect(sellAtCheckout.hasAttribute('disabled')).toBe(true);
      await act(async () => fireEvent.click(scope.getByRole('button', { name: 'Simpan' })));
      await waitFor(() =>
        expect(api.createItem).toHaveBeenCalledWith(
          expect.objectContaining({
            type: 'PRODUCT',
            productUsage: 'COMPONENT_ONLY',
          }),
        ),
      );
    },
  );
  it('shows the inherited loyalty rule in Edit Item without mutation controls for a read-only user', async () => {
    const { dialog } = renderDialog(fakeApi(), existingItem, {
      api: fakeLoyaltyApi(),
      canView: true,
      canConfigure: false,
    });

    const scope = () => within(dialog());
    expect(await scope().findByText(/Mengikuti pengaturan bisnis: 1 poin per unit/)).toBeTruthy();
    expect(scope().queryByLabelText('Poin per unit')).toBeNull();
  });

  it('shows business loyalty defaults during Add Item and saves an override after item creation', async () => {
    const api = fakeApi();
    const loyaltyApi = fakeLoyaltyApi();
    const { dialog } = renderDialog(api, null, {
      api: loyaltyApi,
      canView: true,
      canConfigure: true,
    });
    const scope = () => within(dialog());

    await type(scope().getByLabelText('Nama item'), 'Teh Member');

    expect(await scope().findByText(/Mengikuti pengaturan bisnis: 1 poin per unit/)).toBeTruthy();

    await type(scope().getByLabelText('Poin per unit'), '5');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() =>
      expect(loyaltyApi.updateEarningRule).toHaveBeenCalledWith('item-1', {
        expectedVersion: 0,
        behavior: 'FIXED',
        fixedPointsPerUnit: 5,
      }),
    );
    expect(api.createItem).toHaveBeenCalledTimes(1);
  });

  it('creates an item without variants as the default sellable option', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, null);
    const scope = within(dialog());
    await type(scope.getByLabelText('Nama item'), 'Teh');
    await openPricingTab(scope);
    await type(scope.getByLabelText('Harga tanpa varian (IDR)'), '10000');
    await act(async () => fireEvent.click(scope.getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.createPrice).toHaveBeenCalledTimes(1));
    expect(api.createPrice).toHaveBeenCalledWith(
      expect.objectContaining({ catalogVariantId: null, amount: '10000' }),
    );
    expect(api.createVariant).not.toHaveBeenCalled();
    expect(api.changeVariantPrices).not.toHaveBeenCalled();
    expect(api.createItem).toHaveBeenCalledWith(
      expect.objectContaining({ variantSelectionMode: 'OPTIONAL' }),
    );
  });

  it('applies one price to all new variants, keeps overrides, and persists explicit prices', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, null);
    const scope = () => within(dialog());
    await type(scope().getByLabelText('Nama item'), 'Kopi');
    await openPricingTab(scope());
    await chooseSellingMode(scope(), 'Wajib pilih varian');

    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await type(scope().getByLabelText('Nama varian 1'), 'Large / Iced');
    await type(scope().getByLabelText('Nama varian 2'), 'Small / Hot');
    await type(scope().getByLabelText('Nama varian 3'), 'Regular');

    await act(async () =>
      fireEvent.click(scope().getByRole('button', { name: 'Atur harga semua' })),
    );
    await type(scope().getByLabelText('Harga untuk semua varian'), '28000');
    await act(async () =>
      fireEvent.click(scope().getByRole('button', { name: 'Terapkan ke 3 varian' })),
    );
    // Individual override after the bulk apply.
    await type(scope().getByLabelText('Harga Small / Hot'), '26000');
    // A variant added after the bulk apply needs its own price; removing it restores readiness.
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Hapus varian 4' })));

    // Required mode: the default/item option is not offered as a sellable choice.
    expect(scope().queryByLabelText('Harga tanpa varian (IDR)')).toBeNull();
    expect(scope().queryByLabelText('Harga jual (IDR)')).toBeNull();

    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.changeVariantPrices).toHaveBeenCalledTimes(2));
    expect(api.createVariant).toHaveBeenCalledTimes(3);
    // No fake "default" variant, and no item price sold alongside required variants.
    expect(api.createVariant.mock.calls.map(([, input]) => input.name)).toEqual([
      'Large / Iced',
      'Small / Hot',
      'Regular',
    ]);
    expect(api.createPrice).not.toHaveBeenCalled();
    expect(api.createItem).toHaveBeenCalledWith(
      expect.objectContaining({ variantSelectionMode: 'REQUIRED' }),
    );
    expect(api.changeVariantPrices.mock.calls.map(([input]) => input)).toEqual([
      expect.objectContaining({ amount: '28000', catalogVariantIds: ['v-1', 'v-3'] }),
      expect.objectContaining({ amount: '26000', catalogVariantIds: ['v-2'] }),
    ]);
  });

  it('sells the item itself as a real option only when chosen, and requires its price', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, null);
    const scope = () => within(dialog());
    await type(scope().getByLabelText('Nama item'), 'Es Teh');
    await openPricingTab(scope());
    await chooseSellingMode(scope(), 'Wajib pilih varian');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await type(scope().getByLabelText('Nama varian 1'), 'Large');
    await type(scope().getByLabelText('Harga Large'), '15000');
    await chooseSellingMode(scope(), 'Boleh tanpa varian');

    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));
    expect(scope().getByText('Isi harga tanpa varian.')).toBeTruthy();
    expect(api.createItem).not.toHaveBeenCalled();

    await type(scope().getByLabelText('Harga tanpa varian (IDR)'), '10000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.changeVariantPrices).toHaveBeenCalledTimes(1));
    expect(api.createItem).toHaveBeenCalledWith(
      expect.objectContaining({ variantSelectionMode: 'OPTIONAL' }),
    );
    expect(api.createPrice).toHaveBeenCalledWith(
      expect.objectContaining({ catalogVariantId: null, amount: '10000' }),
    );
    expect(api.changeVariantPrices).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '15000', catalogVariantIds: ['v-1'] }),
    );
    expect(api.createVariant).toHaveBeenCalledTimes(1);
  });

  it('blocks required mode until at least one variant exists', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, null);
    const scope = () => within(dialog());

    await type(scope().getByLabelText('Nama item'), 'Kopi');
    await openPricingTab(scope());
    await chooseSellingMode(scope(), 'Wajib pilih varian');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    expect(scope().getByText('Varian wajib belum ditambahkan.')).toBeTruthy();
    expect(api.createItem).not.toHaveBeenCalled();
  });

  it('can add and price a new variant while editing an existing item', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, existingItem);
    const scope = () => within(dialog());
    await openPricingTab(scope());

    expect(await scope().findByText('Varian wajib belum ditambahkan.')).toBeTruthy();
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await type(scope().getByLabelText('Nama varian 1'), 'Large');
    await type(scope().getByLabelText('Harga Large'), '18000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.createVariant).toHaveBeenCalledTimes(1));
    expect(api.updateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ variantSelectionMode: 'REQUIRED' }),
    );
    expect(api.createVariant).toHaveBeenCalledWith(
      'item-1',
      expect.objectContaining({ name: 'Large', status: 'ACTIVE' }),
    );
    expect(api.changeVariantPrices).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '18000', catalogVariantIds: ['v-1'] }),
    );
  });

  it('retries a new variant of an existing item under its key without saving the item twice', async () => {
    const api = fakeApi();
    api.createVariant.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { dialog, onClose } = renderDialog(api, existingItem, { createRetry: true });
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await scope().findByText('Varian wajib belum ditambahkan.');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await type(scope().getByLabelText('Nama varian 1'), 'Large');
    await type(scope().getByLabelText('Harga Large'), '18000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));
    await act(async () =>
      fireEvent.click(scope().getByRole('button', { name: 'Coba simpan lagi' })),
    );

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.updateItem).toHaveBeenCalledTimes(1);
    expect(api.createVariant).toHaveBeenCalledTimes(2);
    expect(api.createVariant.mock.calls[1]).toEqual(api.createVariant.mock.calls[0]);
    expect(api.changeVariantPrices).toHaveBeenCalledTimes(1);
  });

  it('adds the first parent price to an existing item before saving the item, without touching variants', async () => {
    // An existing sell-direct item that has no parent price yet: the price is applied first so
    // Runtime never sees an OPTIONAL item without the price it needs.
    const api = fakeApi();
    const { dialog } = renderDialog(api, { ...existingItem, variantSelectionMode: 'OPTIONAL' });
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await waitFor(() => expect(api.listDefaultPrices).toHaveBeenCalled());
    await act(async () => undefined);
    await type(scope().getByLabelText('Harga tanpa varian (IDR)'), '12000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.updateItem).toHaveBeenCalledTimes(1));
    expect(api.createPrice).toHaveBeenCalledTimes(1);
    expect(api.createPrice).toHaveBeenCalledWith(
      expect.objectContaining({ catalogVariantId: null, amount: '12000' }),
    );
    expect(api.changePrice).not.toHaveBeenCalled();
    expect(api.createPrice.mock.invocationCallOrder[0]!).toBeLessThan(
      api.updateItem.mock.invocationCallOrder[0]!,
    );
    // No fake variant is created and no variant price is written.
    expect(api.createVariant).not.toHaveBeenCalled();
    expect(api.changeVariantPrices).not.toHaveBeenCalled();
  });

  it('blocks a future parent price when making variants optional without a current price', async () => {
    const api = fakeApi({
      listVariants: vi.fn(async () => ({ items: [variant('v-a', 'Large')], limit: 50, offset: 0 })),
      resolvePrice: vi.fn(async () => ({
        catalogPriceId: 'p-v-a',
        catalogItemId: 'item-1',
        catalogVariantId: 'v-a',
        locationId: null,
        currency: 'IDR',
        amount: '15000.0000',
        sourceScope: { catalogVariantId: 'v-a', locationId: null },
      })),
    });
    const { dialog } = renderDialog(api, existingItem);
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await waitFor(() => expect(scope().getByLabelText('Harga Large')).toBeTruthy());
    await chooseSellingMode(scope(), 'Boleh tanpa varian');
    await type(scope().getByLabelText('Harga tanpa varian (IDR)'), '12000');
    await act(async () => fireEvent.click(scope().getByLabelText('Berlaku mulai')));
    await act(async () =>
      fireEvent.click(within(document.body).getByLabelText('Bulan berikutnya')),
    );
    await act(async () =>
      fireEvent.click(within(document.body).getByRole('button', { name: /^1$/ })),
    );
    await act(async () =>
      fireEvent.click(within(document.body).getByRole('button', { name: /^Terapkan$/ })),
    );
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));
    expect(
      scope().getByText(
        'Tetapkan harga dasar yang berlaku sekarang sebelum menjadwalkan harga mendatang.',
      ),
    ).toBeTruthy();
    expect(api.createPrice).not.toHaveBeenCalled();
    expect(api.changePrice).not.toHaveBeenCalled();
    expect(api.updateItem).not.toHaveBeenCalled();
    expect(api.updateVariant).not.toHaveBeenCalled();
    expect(api.changeVariantPrices).not.toHaveBeenCalled();
  });

  it('does not save the item when the parent price cannot be saved first', async () => {
    const api = fakeApi({
      createPrice: vi.fn(async () => {
        throw new Error('price rejected');
      }),
    });
    const { dialog } = renderDialog(api, { ...existingItem, variantSelectionMode: 'OPTIONAL' });
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await waitFor(() => expect(api.listDefaultPrices).toHaveBeenCalled());
    await act(async () => undefined);
    await type(scope().getByLabelText('Harga tanpa varian (IDR)'), '12000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.createPrice).toHaveBeenCalledTimes(1));
    expect(api.updateItem).not.toHaveBeenCalled();
  });

  it('changes the price without a variant and leaves every variant price untouched', async () => {
    const api = fakeApi({
      listDefaultPrices: vi.fn(async () => ({
        items: [
          { catalogItemId: 'item-1', catalogPriceId: 'p', currency: 'IDR', amount: '10000.0000' },
        ],
      })),
      listVariants: vi.fn(async () => ({
        items: [variant('v-a', 'Large')],
        limit: 50,
        offset: 0,
      })),
      resolvePrice: vi.fn(async () => ({
        catalogPriceId: 'p-v-a',
        catalogItemId: 'item-1',
        catalogVariantId: 'v-a',
        locationId: null,
        currency: 'IDR',
        amount: '15000.0000',
        effectiveAt: '2026-09-19T00:00:00.000Z',
        sourceScope: { catalogVariantId: 'v-a', locationId: null },
      })),
    });
    const { dialog } = renderDialog(api, { ...existingItem, variantSelectionMode: 'OPTIONAL' });
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await waitFor(() =>
      expect((scope().getByLabelText('Harga Large') as HTMLInputElement).value).not.toBe(''),
    );
    await type(scope().getByLabelText('Harga tanpa varian (IDR)'), '12000');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.changePrice).toHaveBeenCalledTimes(1));
    expect(api.changePrice).toHaveBeenCalledWith(
      expect.objectContaining({ catalogVariantId: null, amount: '12000' }),
    );
    expect(api.changeVariantPrices).not.toHaveBeenCalled();
    expect(api.updateItem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ variantSelectionMode: 'OPTIONAL' }),
    );
  });

  it('blocks saving a new variant without an explicit price', async () => {
    const api = fakeApi();
    const { dialog } = renderDialog(api, null);
    const scope = () => within(dialog());
    await type(scope().getByLabelText('Nama item'), 'Kopi');
    await openPricingTab(scope());
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Tambah varian' })));
    await type(scope().getByLabelText('Nama varian 1'), 'Large');
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    expect(scope().getByText('Isi harga varian.')).toBeTruthy();
    expect(api.createItem).not.toHaveBeenCalled();
  });

  it('edits existing variant prices with bulk apply and sends only real changes', async () => {
    const resolved = (variantId: string, amount: string) => ({
      catalogPriceId: `p-${variantId}`,
      catalogItemId: 'item-1',
      catalogVariantId: variantId,
      locationId: null,
      currency: 'IDR',
      amount,
      effectiveAt: '2026-09-19T00:00:00.000Z',
      sourceScope: { catalogVariantId: variantId, locationId: null },
    });
    const api = fakeApi({
      listDefaultPrices: vi.fn(async () => ({
        items: [
          { catalogItemId: 'item-1', catalogPriceId: 'p', currency: 'IDR', amount: '25000.0000' },
        ],
      })),
      listVariants: vi.fn(async () => ({
        items: [variant('v-a', 'Large'), variant('v-b', 'Small')],
        limit: 50,
        offset: 0,
      })),
      resolvePrice: vi.fn(async ({ catalogVariantId }: { catalogVariantId: string }) =>
        resolved(catalogVariantId, catalogVariantId === 'v-a' ? '28000.0000' : '27000.0000'),
      ),
    });
    const { dialog } = renderDialog(api, existingItem);
    const scope = () => within(dialog());
    await openPricingTab(scope());
    await waitFor(() =>
      expect((scope().getByLabelText('Harga Large') as HTMLInputElement).value).not.toBe(''),
    );

    await act(async () =>
      fireEvent.click(scope().getByRole('button', { name: 'Atur harga semua' })),
    );
    await type(scope().getByLabelText('Harga untuk semua varian'), '28000');
    await act(async () =>
      fireEvent.click(scope().getByRole('button', { name: 'Terapkan ke 2 varian' })),
    );
    await act(async () => fireEvent.click(scope().getByLabelText('Berlaku mulai')));
    await act(async () =>
      fireEvent.click(within(document.body).getByLabelText('Bulan berikutnya')),
    );
    await act(async () =>
      fireEvent.click(within(document.body).getByRole('button', { name: /^1$/ })),
    );
    await act(async () =>
      fireEvent.click(within(document.body).getByRole('button', { name: /^Terapkan$/ })),
    );
    await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

    await waitFor(() => expect(api.changeVariantPrices).toHaveBeenCalledTimes(1));
    expect(api.changeVariantPrices).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: '28000',
        catalogVariantIds: ['v-b'],
        effectiveFrom: expect.any(String),
      }),
    );
    const scheduled = new Date(api.changeVariantPrices.mock.calls[0]![0].effectiveFrom);
    const nextMonth = new Date();
    nextMonth.setDate(1);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    expect([scheduled.getFullYear(), scheduled.getMonth(), scheduled.getDate()]).toEqual([
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
      1,
    ]);
    expect(api.changePrice).not.toHaveBeenCalled();
    expect(api.createVariant).not.toHaveBeenCalled();
  });

  describe('existing variant identity', () => {
    const pricedVariantApi = (overrides: Record<string, ReturnType<typeof vi.fn>> = {}) =>
      fakeApi({
        listVariants: vi.fn(async () => ({
          items: [variant('v-a', 'Large'), variant('v-b', 'Small')],
          limit: 50,
          offset: 0,
        })),
        resolvePrice: vi.fn(async ({ catalogVariantId }: { catalogVariantId: string }) => ({
          catalogPriceId: `p-${catalogVariantId}`,
          catalogItemId: 'item-1',
          catalogVariantId,
          locationId: null,
          currency: 'IDR',
          amount: '28000.0000',
          effectiveAt: '2026-09-19T00:00:00.000Z',
          sourceScope: { catalogVariantId, locationId: null },
        })),
        ...overrides,
      });
    const openLoadedVariants = async () => {
      const scope = () => within(screen.getByRole('dialog'));
      await openPricingTab(scope());
      await waitFor(() =>
        expect((scope().getByLabelText('Nama varian 1') as HTMLInputElement).value).toBe('Large'),
      );
      return scope;
    };

    it('renames and re-codes an existing variant inline, then saves its price', async () => {
      const api = pricedVariantApi();
      const { onClose } = renderDialog(api, existingItem);
      const scope = await openLoadedVariants();

      await type(scope().getByLabelText('Nama varian 1'), 'Large Cup');
      await type(scope().getAllByLabelText('SKU')[0]!, ' lrg-01 ');
      await type(scope().getByLabelText('Harga Large Cup'), '30000');
      await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(api.updateVariant).toHaveBeenCalledTimes(1);
      expect(api.updateVariant).toHaveBeenCalledWith('item-1', variant('v-a', 'Large'), {
        code: 'LRG-01',
        name: 'Large Cup',
      });
      expect(api.changeVariantPrices).toHaveBeenCalledWith(
        expect.objectContaining({ amount: '30000', catalogVariantIds: ['v-a'] }),
      );
      expect(api.createVariant).not.toHaveBeenCalled();
    });

    it('keeps the editor open and the item untouched when Runtime rejects the code', async () => {
      const api = pricedVariantApi({
        updateVariant: vi.fn(async () => {
          throw { status: 409, code: 'DUPLICATE_RESOURCE' };
        }),
      });
      const { onClose } = renderDialog(api, existingItem);
      const scope = await openLoadedVariants();

      await type(scope().getAllByLabelText('SKU')[0]!, 'V-B');
      await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

      await waitFor(() => expect(api.updateVariant).toHaveBeenCalledTimes(1));
      expect(api.updateItem).not.toHaveBeenCalled();
      expect(api.changeVariantPrices).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('requires a name and SKU on existing variants', async () => {
      const api = pricedVariantApi();
      renderDialog(api, existingItem);
      const scope = await openLoadedVariants();

      await type(scope().getByLabelText('Nama varian 1'), ' ');
      await type(scope().getAllByLabelText('SKU')[1]!, '');
      await act(async () => fireEvent.click(scope().getByRole('button', { name: 'Simpan' })));

      expect(scope().getByText('Isi nama varian.')).toBeTruthy();
      expect(scope().getByText('Isi SKU varian.')).toBeTruthy();
      expect(api.updateVariant).not.toHaveBeenCalled();
      expect(api.updateItem).not.toHaveBeenCalled();
    });
  });
});

describe('CatalogItemDialog status wording', () => {
  it('calls an active item simply active for every type', async () => {
    for (const type of ['SERVICE', 'PRODUCT'] as const) {
      renderDialog(fakeApi(), { ...existingItem, type, lifecycle: 'ACTIVE' });
      const dialog = within(screen.getByRole('dialog'));
      expect(await dialog.findAllByText('Aktif')).not.toHaveLength(0);
      expect(dialog.queryByText('Aktif Dijual')).toBeNull();
      cleanup();
    }
  });
});
