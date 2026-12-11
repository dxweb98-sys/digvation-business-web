import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../app/localization/backoffice-localization-base';
import type {
  CatalogApi,
  ServiceComposition,
  ServiceCompositionComponent,
  Variant,
} from '../api/catalog-api';
import { CatalogItemFixedComponents } from './catalog-item-fixed-components';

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

const variant = (id: string, name: string, status: Variant['status'] = 'ACTIVE'): Variant => ({
  id,
  code: id.toUpperCase(),
  name,
  status,
  version: 1,
  catalogItemId: 'svc',
});

const component = (
  overrides: Partial<ServiceCompositionComponent> & { id: string; componentName: string },
): ServiceCompositionComponent => ({
  position: 0,
  componentItemId: overrides.id,
  componentVariantId: null,
  quantity: '1.0000',
  pricingMode: 'INCLUDED_IN_SERVICE_PRICE',
  fixedUnitPrice: null,
  componentCode: overrides.id.toUpperCase(),
  componentUsage: 'COMPONENT_ONLY',
  componentVariantCode: null,
  componentVariantName: null,
  ...overrides,
});

function renderPanel(
  composition: ServiceComposition,
  options: { type?: 'SERVICE' | 'PRODUCT'; variants?: Variant[]; canViewPricing?: boolean } = {},
) {
  const api = {
    getServiceComposition: vi.fn(async () => composition),
    resolvePrice: vi.fn(async ({ catalogItemId }: { catalogItemId: string }) => ({
      amount: catalogItemId === 'svc' ? '200000' : '20000',
      sourceScope: { locationId: null, catalogVariantId: null },
    })),
  } as unknown as CatalogApi;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackofficeLocalizationProvider>
        <DeploymentBootstrapProvider config={bootstrap}>
          <CatalogItemFixedComponents
            item={{ id: 'svc', type: options.type ?? 'SERVICE' }}
            api={api}
            variants={options.variants ?? [variant('red', 'Red'), variant('blue', 'Blue')]}
            canViewPricing={options.canViewPricing ?? false}
          />
        </DeploymentBootstrapProvider>
      </BackofficeLocalizationProvider>
    </QueryClientProvider>,
  );
  return api;
}

const base = { catalogItemId: 'svc', version: 3 };

afterEach(cleanup);

describe('Catalog item detail — fixed components (current configuration)', () => {
  it('shows persisted pricing modes and their configured total without Inventory', async () => {
    renderPanel(
      {
        ...base,
        default: [
          component({
            id: 'included',
            componentName: 'Included',
            quantity: '1',
            pricingMode: 'INCLUDED_IN_SERVICE_PRICE',
          }),
          component({
            id: 'follow',
            componentName: 'Followed',
            quantity: '2',
            pricingMode: 'FOLLOW_PRODUCT_PRICE',
          }),
          component({
            id: 'fixed',
            componentName: 'Fixed',
            quantity: '1',
            pricingMode: 'FIXED_COMPONENT_PRICE',
            fixedUnitPrice: '30000',
            standardUnit: 'pcs',
          }),
        ],
        variantOverrides: [],
      },
      { variants: [], canViewPricing: true },
    );
    expect(await screen.findByText('Rp 270.000')).toBeTruthy();
    expect(screen.getByText(/Termasuk harga jasa/)).toBeTruthy();
    expect(screen.getByText(/Ikuti harga produk/)).toBeTruthy();
    expect(screen.getByText(/Harga khusus/)).toBeTruthy();
  });
  it('explains an empty state instead of omitting the concept', async () => {
    renderPanel({ ...base, default: [], variantOverrides: [] });
    expect(await screen.findByText(/Belum ada bahan layanan/)).toBeTruthy();
  });

  it('lists the Service default composition with Product, Variant and quantity', async () => {
    renderPanel({
      ...base,
      default: [
        component({ id: 'dev', componentName: 'Developer 20 vol', quantity: '1.0000' }),
        component({
          id: 'dye',
          componentName: 'Hair Dye',
          componentVariantName: 'Red',
          quantity: '2.5000',
        }),
      ],
      variantOverrides: [],
    });
    const list = await screen.findByRole('region', { name: 'Bahan utama' });
    expect(within(list).getByText('Developer 20 vol')).toBeTruthy();
    expect(within(list).getByText('× 1')).toBeTruthy();
    expect(within(list).getByText(/Hair Dye/)).toBeTruthy();
    expect(within(list).getByText(/\/ Red/)).toBeTruthy();
    expect(within(list).getByText('× 2.5')).toBeTruthy();
    expect(screen.queryByText(/Bahan khusus/)).toBeNull();
  });

  it('keeps a Variant recipe distinct from the default and says which variants use the default', async () => {
    renderPanel({
      ...base,
      default: [component({ id: 'dev', componentName: 'Developer 20 vol' })],
      variantOverrides: [
        {
          catalogVariantId: 'red',
          components: [component({ id: 'dev30', componentName: 'Developer 30 vol' })],
        },
        // An empty override means "use the default": never shown as a recipe of its own.
        { catalogVariantId: 'blue', components: [] },
      ],
    });
    const defaults = await screen.findByRole('region', { name: 'Bahan utama' });
    expect(within(defaults).getByText('Developer 20 vol')).toBeTruthy();
    expect(within(defaults).queryByText('Developer 30 vol')).toBeNull();

    const red = screen.getByRole('region', { name: 'Bahan khusus Red' });
    expect(within(red).getByText('Developer 30 vol')).toBeTruthy();
    expect(within(red).getByText('Bahan khusus')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Bahan khusus Blue' })).toBeNull();
    expect(screen.getByText(/Varian lain memakai bahan utama: Blue/)).toBeTruthy();
  });

  it('does not invent a default when only a variant has components', async () => {
    renderPanel({
      ...base,
      default: [],
      variantOverrides: [
        {
          catalogVariantId: 'red',
          components: [component({ id: 'dev30', componentName: 'Developer 30 vol' })],
        },
      ],
    });
    expect(await screen.findByText(/Tidak ada bahan utama/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Bahan khusus Red' })).toBeTruthy();
  });

  it('is a Service-only concept: a Product never loads or shows a fixed BOM', () => {
    const api = renderPanel({ ...base, default: [], variantOverrides: [] }, { type: 'PRODUCT' });
    expect(screen.queryByRole('region', { name: 'Bahan layanan' })).toBeNull();
    expect(api.getServiceComposition).not.toHaveBeenCalled();
  });

  it('shows a readable failure when the composition cannot be loaded', async () => {
    const api = {
      getServiceComposition: vi.fn(async () => Promise.reject(new Error('boom'))),
    } as unknown as CatalogApi;
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <BackofficeLocalizationProvider>
          <DeploymentBootstrapProvider config={bootstrap}>
            <CatalogItemFixedComponents
              item={{ id: 'svc', type: 'SERVICE' }}
              api={api}
              variants={[]}
            />
          </DeploymentBootstrapProvider>
        </BackofficeLocalizationProvider>
      </QueryClientProvider>,
    );
    expect((await screen.findByRole('alert')).textContent).toContain('tidak dapat dimuat');
  });
});
