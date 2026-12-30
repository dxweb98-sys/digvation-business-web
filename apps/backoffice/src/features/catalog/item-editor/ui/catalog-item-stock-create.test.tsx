import { ApiError } from '../../../../../../../packages/api/src/api-error';
import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../../app/localization/backoffice-localization-base';
import type { InventoryApi, StockProfile } from '../../../inventory/api/inventory-api';
import type { CatalogApi, Item, Variant } from '../../api/catalog-api';
import type { LoyaltyApi } from '../../../../modules/loyalty/loyalty-api';
import { CatalogItemDialog } from './catalog-item-dialog';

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

const item = { id: 'item-1', name: 'Kopi', type: 'PRODUCT', version: 1 } as Item;

const profileFor = (variantId: string | null): StockProfile => ({
  id: `p-${variantId}`,
  catalogItemId: 'item-1',
  catalogVariantId: variantId,
  measureType: 'COUNT',
  baseUnit: 'pcs',
  trackingMethod: 'PER_TRANSACTION',
  version: 1,
  locked: false,
  pendingTrackingMethod: null,
  units: [],
  minimumStocks: [],
  openingBalances: [],
});

/** Catalog and Inventory fakes that remember what was persisted, so retries can read it back. */
function backend() {
  const variants: Variant[] = [];
  const profiles: StockProfile[] = [];
  const prices: object[] = [];
  const catalog = {
    createItem: vi.fn(async () => item),
    createVariant: vi.fn(async (_itemId: string, input: { name: string }) => {
      const variant = { id: `v-${variants.length + 1}`, name: input.name } as Variant;
      variants.push(variant);
      return variant;
    }),
    listVariants: vi.fn(async () => ({ items: [...variants], limit: 50, offset: 0 })),
    listAllPrices: vi.fn(async () => [...prices]),
    listDefaultPrices: vi.fn(async () => ({ items: [] })),
    getItemImage: vi.fn(async () => null),
    createPrice: vi.fn(async (input: object) => {
      prices.push(input);
    }),
    changeVariantPrices: vi.fn(),
  };
  const inventory = {
    listItemProfiles: vi.fn(async () => [...profiles]),
    createProfile: vi.fn(async (input: { catalogVariantId: string | null }) => {
      const profile = profileFor(input.catalogVariantId);
      profiles.push(profile);
      return profile;
    }),
    updateProfile: vi.fn(),
    addUnit: vi.fn(),
    updateUnit: vi.fn(),
    removeUnit: vi.fn(),
  };
  return { catalog, inventory, profiles };
}

function renderNewItem(
  { catalog, inventory }: ReturnType<typeof backend>,
  {
    canConfigure = true,
    createRetry = false,
    fromForm = false,
  }: { canConfigure?: boolean; createRetry?: boolean; fromForm?: boolean } = {},
) {
  const onClose = vi.fn();
  const onStockSaved = vi.fn();
  render(
    <DeploymentBootstrapProvider config={{ ...bootstrap, catalogCreateRetry: createRetry }}>
      <BackofficeLocalizationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <DToastProvider>
            <CatalogItemDialog
              item={null}
              {...(fromForm ? { initialName: 'Teh', requireTracking: true } : {})}
              categories={[]}
              currency="IDR"
              api={catalog as unknown as CatalogApi}
              loyaltyApi={{} as LoyaltyApi}
              canViewLoyalty={false}
              canConfigureLoyalty={false}
              canViewPricing
              canCreatePricing
              canCreateVariants
              canUpdateVariants
              canManageImage={false}
              canEditComposition={false}
              canSellProducts
              canManageProducts
              canSellServices
              inventory={{
                api: inventory as unknown as InventoryApi,
                canConfigure,
                locations: [{ id: 'loc-1', name: 'Nova Kemang' }],
              }}
              onClose={onClose}
              onSaved={vi.fn()}
              onStockSaved={onStockSaved}
            />
          </DToastProvider>
        </QueryClientProvider>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
  const dialog = () => within(screen.getAllByRole('dialog')[0]!);
  return { dialog, onClose, onStockSaved };
}

const click = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
  });
const type = (element: HTMLElement, value: string) =>
  act(async () => {
    fireEvent.change(element, { target: { value } });
  });

/** A new Product with three variants, each tracked. */
async function threeTrackedVariants(view: ReturnType<typeof renderNewItem>) {
  const { dialog } = view;
  await type(dialog().getByLabelText('Nama item'), 'Kopi');
  await click(dialog().getByRole('tab', { name: /Harga & varian/ }));
  for (const [index, name] of ['Kecil', 'Sedang', 'Besar'].entries()) {
    await click(dialog().getByRole('button', { name: 'Tambah varian' }));
    await type(dialog().getByLabelText(`Nama varian ${index + 1}`), name);
  }
  await type(dialog().getByLabelText('Harga tanpa varian (IDR)'), '10000');
  for (const name of ['Kecil', 'Sedang', 'Besar']) {
    await type(dialog().getByLabelText(`Harga ${name}`), '10000');
  }
  await click(dialog().getByRole('tab', { name: 'Stok' }));
  for (const name of ['Kecil', 'Sedang', 'Besar']) {
    await click(dialog().getByLabelText('Varian'));
    await click(screen.getByRole('option', { name }));
    await click(dialog().getByRole('switch', { name: 'Lacak stok barang ini' }));
  }
}
const save = (view: ReturnType<typeof renderNewItem>) =>
  click(view.dialog().getByRole('button', { name: 'Simpan' }));

afterEach(cleanup);

describe('adding a Product with its stock settings', () => {
  it('saves product, variants and one profile per variant, then shows the stock', async () => {
    const server = backend();
    const view = renderNewItem(server);
    await threeTrackedVariants(view);
    await save(view);

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalledWith(item));
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
    expect(server.inventory.createProfile.mock.calls.map(([input]) => input)).toEqual([
      expect.objectContaining({ catalogItemId: 'item-1', catalogVariantId: 'v-1' }),
      expect.objectContaining({ catalogVariantId: 'v-2' }),
      expect.objectContaining({ catalogVariantId: 'v-3' }),
    ]);
  });

  it('saves a Product without tracking and creates no profile', async () => {
    const server = backend();
    const view = renderNewItem(server);
    await type(view.dialog().getByLabelText('Nama item'), 'Kopi');
    await save(view);

    await waitFor(() => expect(view.onClose).toHaveBeenCalled());
    expect(view.onStockSaved).not.toHaveBeenCalled();
    expect(server.inventory.createProfile).not.toHaveBeenCalled();
  });

  it('opened from a form, starts on Stok with the typed name and requires tracking', async () => {
    const server = backend();
    const view = renderNewItem(server, { fromForm: true });
    expect(view.dialog().getByRole('tab', { name: 'Stok' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    await save(view);
    expect(server.catalog.createItem).not.toHaveBeenCalled();

    await click(view.dialog().getByRole('switch', { name: 'Lacak stok barang ini' }));
    await save(view);
    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalledWith(item));
    expect(server.catalog.createItem).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Teh' }),
    );
    expect(server.inventory.createProfile).toHaveBeenCalledTimes(1);
  });

  it('has no Stok tab without configure permission', () => {
    const view = renderNewItem(backend(), { canConfigure: false });
    expect(view.dialog().queryByRole('tab', { name: 'Stok' })).toBeNull();
  });

  it('keeps the dialog open on a partial failure and retries only what is missing', async () => {
    const server = backend();
    server.inventory.createProfile.mockImplementationOnce(async (input) => {
      const profile = profileFor(input.catalogVariantId);
      server.profiles.push(profile);
      return profile;
    });
    // The second profile is stored, but its response never arrives.
    server.inventory.createProfile.mockImplementationOnce(async (input) => {
      server.profiles.push(profileFor(input.catalogVariantId));
      throw new TypeError('Failed to fetch');
    });
    const view = renderNewItem(server);
    await threeTrackedVariants(view);
    await save(view);

    expect(
      await view
        .dialog()
        .findByText(/“Kecil” tersimpan\. “Sedang” gagal disimpan\. “Besar” belum diproses\./),
    ).toBeTruthy();
    expect(view.dialog().getByText('Ubah item')).toBeTruthy();
    expect(view.onClose).not.toHaveBeenCalled();

    await click(view.dialog().getByRole('button', { name: 'Coba simpan lagi' }));

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalledWith(item));
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
    expect(server.catalog.createVariant).toHaveBeenCalledTimes(3);
    // Kecil once, Sedang once (found on retry), Besar once.
    expect(server.inventory.createProfile).toHaveBeenCalledTimes(3);
  });

  it('finds a variant whose response was lost instead of creating it again', async () => {
    const server = backend();
    const create = server.catalog.createVariant.getMockImplementation()!;
    server.catalog.createVariant.mockImplementationOnce(async (...args) => {
      await create(...args);
      throw new TypeError('Failed to fetch');
    });
    const view = renderNewItem(server);
    await threeTrackedVariants(view);
    await save(view);
    await click(await view.dialog().findByRole('button', { name: 'Coba simpan lagi' }));

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalled());
    expect(server.catalog.createVariant).toHaveBeenCalledTimes(3);
  });

  it('asks before discarding settings that are still unsaved', async () => {
    const server = backend();
    server.inventory.createProfile.mockRejectedValue(
      new ApiError(400, 'DOMAIN_VALIDATION_ERROR', 'no'),
    );
    const view = renderNewItem(server);
    await threeTrackedVariants(view);
    await save(view);
    await click(await view.dialog().findByRole('button', { name: 'Tutup' }));

    const confirm = within(await screen.findByRole('dialog', { name: 'Tutup pengaturan stok?' }));
    expect(confirm.getByText(/Kecil, Sedang, Besar/)).toBeTruthy();
    expect(view.onClose).not.toHaveBeenCalled();
    await click(confirm.getByRole('button', { name: 'Tetap tutup' }));
    expect(view.onClose).toHaveBeenCalled();
  });

  it('does not offer another attempt when a create without a code has no answer', async () => {
    const server = backend();
    server.catalog.createItem.mockRejectedValue(new TypeError('Failed to fetch'));
    const view = renderNewItem(server);
    await type(view.dialog().getByLabelText('Nama item'), 'Kopi');
    await click(view.dialog().getByRole('tab', { name: 'Stok' }));
    await click(view.dialog().getByRole('switch', { name: 'Lacak stok barang ini' }));
    await save(view);

    expect(view.dialog().getByText('Hasil penyimpanan belum diketahui')).toBeTruthy();
    expect(view.dialog().getByRole('button', { name: 'Simpan' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
  });

  it('closes only the packaging dialog on Escape', async () => {
    const view = renderNewItem(backend());
    await type(view.dialog().getByLabelText('Nama item'), 'Kopi');
    await click(view.dialog().getByRole('tab', { name: 'Stok' }));
    await click(view.dialog().getByRole('switch', { name: 'Lacak stok barang ini' }));
    await click(view.dialog().getByRole('button', { name: 'Tambah kemasan' }));
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });

    expect(view.onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Tutup pengaturan stok?' })).toBeNull();
  });
});

const retryLabel = 'Coba simpan lagi';
const unanswered = () => Promise.reject(new TypeError('Failed to fetch'));
const refused = (status: number, code: string) => () =>
  Promise.reject(new ApiError(status, code, 'refused'));
const retry = (view: ReturnType<typeof renderNewItem>) =>
  click(view.dialog().getByRole('button', { name: retryLabel }));
const nameField = (view: ReturnType<typeof renderNewItem>) =>
  view.dialog().getByLabelText('Nama item') as HTMLInputElement;
const openWithRetry = async (server: ReturnType<typeof backend>) => {
  const view = renderNewItem(server, { createRetry: true });
  await type(nameField(view), 'Kopi');
  return view;
};

describe('recovering a Catalog create that has no answer', () => {
  it('sends the same item request again, then saves variants, prices and stock once', async () => {
    const server = backend();
    server.catalog.createItem.mockImplementationOnce(unanswered);
    const view = renderNewItem(server, { createRetry: true });
    await threeTrackedVariants(view);
    await save(view);

    expect(view.dialog().getByText('Hasil penyimpanan belum diketahui')).toBeTruthy();
    expect(nameField(view).matches(':disabled')).toBe(true);
    await retry(view);

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalledWith(item));
    const [first, second] = server.catalog.createItem.mock.calls as unknown[][];
    expect(second).toEqual(first);
    expect(first![1]).toMatch(/^[0-9a-f-]{36}$/);
    expect(server.catalog.createVariant).toHaveBeenCalledTimes(3);
    expect(server.catalog.createPrice).toHaveBeenCalledTimes(1);
    expect(server.catalog.changeVariantPrices).toHaveBeenCalledTimes(1);
    expect(server.inventory.createProfile).toHaveBeenCalledTimes(3);
  });

  it('keeps one key and body over repeated timeouts, with an explicit code and no tracking', async () => {
    const server = backend();
    server.catalog.createItem
      .mockImplementationOnce(unanswered)
      .mockImplementationOnce(refused(503, 'UNAVAILABLE'));
    const view = await openWithRetry(server);
    await type(view.dialog().getByLabelText(/^Kode/), 'KOPI-1');
    await save(view);
    await retry(view);
    await retry(view);

    await waitFor(() => expect(view.onClose).toHaveBeenCalled());
    const calls = server.catalog.createItem.mock.calls as unknown[][];
    expect(calls).toHaveLength(3);
    expect(calls[1]).toEqual(calls[0]);
    expect(calls[2]).toEqual(calls[0]);
  });

  it('recovers each variant under its own key when there is no stock to save', async () => {
    const server = backend();
    const create = server.catalog.createVariant.getMockImplementation()!;
    server.catalog.createVariant.mockImplementationOnce(create).mockImplementationOnce(unanswered);
    const view = await openWithRetry(server);
    await click(view.dialog().getByRole('tab', { name: /Harga & varian/ }));
    for (const [index, name] of ['Kecil', 'Besar'].entries()) {
      await click(view.dialog().getByRole('button', { name: 'Tambah varian' }));
      await type(view.dialog().getByLabelText(`Nama varian ${index + 1}`), name);
    }
    await type(view.dialog().getByLabelText('Harga tanpa varian (IDR)'), '10000');
    for (const name of ['Kecil', 'Besar']) {
      await type(view.dialog().getByLabelText(`Harga ${name}`), '10000');
    }
    await save(view);
    expect(view.onClose).not.toHaveBeenCalled();
    await retry(view);

    await waitFor(() => expect(view.onClose).toHaveBeenCalled());
    const calls = server.catalog.createVariant.mock.calls as unknown[][];
    expect(calls).toHaveLength(3);
    expect(calls[2]).toEqual(calls[1]);
    expect(calls[1]![2]).not.toEqual(calls[0]![2]);
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
    expect(server.catalog.createPrice).toHaveBeenCalledTimes(1);
    expect(server.catalog.changeVariantPrices).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a conflict', 409, 'IDEMPOTENCY_CONFLICT'],
    ['lost access', 403, 'FORBIDDEN'],
  ])('stops recovering on %s', async (_name, status, code) => {
    const server = backend();
    server.catalog.createItem
      .mockImplementationOnce(unanswered)
      .mockImplementationOnce(refused(status, code));
    const view = await openWithRetry(server);
    await save(view);
    await retry(view);

    expect(view.dialog().getByText('Penyimpanan dihentikan')).toBeTruthy();
    expect(view.dialog().queryByRole('button', { name: retryLabel })).toBeNull();
    expect(view.dialog().queryByRole('button', { name: 'Simpan' })).toBeNull();
    expect(server.catalog.createItem).toHaveBeenCalledTimes(2);
  });

  it('says permission is missing when the first save is refused', async () => {
    const server = backend();
    server.catalog.createItem.mockImplementationOnce(refused(403, 'FORBIDDEN'));
    const view = await openWithRetry(server);
    await save(view);

    expect(
      screen.getByText(
        'Anda tidak punya izin menyimpan item ini. Minta pemilik memeriksa peran Anda.',
      ),
    ).toBeTruthy();
    expect(view.dialog().queryByRole('button', { name: retryLabel })).toBeNull();
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it('lets a rejected request be corrected and sent again', async () => {
    const server = backend();
    server.catalog.createItem.mockImplementationOnce(refused(400, 'DOMAIN_VALIDATION_ERROR'));
    const view = await openWithRetry(server);
    await save(view);

    expect(view.dialog().queryByRole('button', { name: retryLabel })).toBeNull();
    expect(nameField(view).matches(':disabled')).toBe(false);
    await type(nameField(view), 'Kopi susu');
    await save(view);

    await waitFor(() => expect(view.onClose).toHaveBeenCalled());
    expect(server.catalog.createItem).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Kopi susu' }),
      expect.any(String),
    );
  });

  it('sends one request for a double click', async () => {
    const server = backend();
    server.catalog.createItem.mockImplementation(() => new Promise(() => undefined));
    const view = await openWithRetry(server);
    await save(view);
    await click(view.dialog().getByRole('button', { name: /Simpan|Menyimpan/ }));

    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
  });

  it('warns before closing and uses a new key in the next dialog', async () => {
    const server = backend();
    server.catalog.createItem.mockImplementation(unanswered);
    const first = await openWithRetry(server);
    await save(first);
    await click(first.dialog().getByRole('button', { name: 'Tutup' }));
    const confirm = within(
      await screen.findByRole('dialog', { name: 'Tutup sebelum penyimpanan selesai?' }),
    );
    expect(first.onClose).not.toHaveBeenCalled();
    await click(confirm.getByRole('button', { name: 'Tetap tutup' }));
    expect(first.onClose).toHaveBeenCalled();
    cleanup();

    const second = await openWithRetry(server);
    await save(second);
    const [before, after] = server.catalog.createItem.mock.calls as unknown[][];
    expect(after![1]).not.toEqual(before![1]);
  });

  it('keeps a rejected variant correctable after the Product is saved', async () => {
    const server = backend();
    server.catalog.createVariant.mockImplementationOnce(refused(409, 'DUPLICATE_RESOURCE'));
    const view = renderNewItem(server, { createRetry: true });
    await threeTrackedVariants(view);
    await save(view);
    await click(view.dialog().getByRole('tab', { name: /Harga & varian/ }));
    await type(view.dialog().getByLabelText('Nama varian 1'), 'Mini');
    await retry(view);

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalled());
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
    expect(server.catalog.createVariant).toHaveBeenNthCalledWith(
      2,
      'item-1',
      expect.objectContaining({ name: 'Mini' }),
      expect.any(String),
    );
  });

  it('retries only the stock settings after a stock failure', async () => {
    const server = backend();
    server.inventory.createProfile.mockImplementationOnce(unanswered);
    const view = renderNewItem(server, { createRetry: true });
    await threeTrackedVariants(view);
    await save(view);
    await retry(view);

    await waitFor(() => expect(view.onStockSaved).toHaveBeenCalled());
    expect(server.catalog.createItem).toHaveBeenCalledTimes(1);
    expect(server.catalog.createVariant).toHaveBeenCalledTimes(3);
  });

  it('sends no key while the switch is off', async () => {
    const server = backend();
    const view = renderNewItem(server);
    await type(nameField(view), 'Kopi');
    await save(view);

    await waitFor(() => expect(view.onClose).toHaveBeenCalled());
    expect(server.catalog.createItem.mock.calls[0]).toHaveLength(1);
  });
});
