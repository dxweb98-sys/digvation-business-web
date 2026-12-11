import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackofficeLocalizationProvider } from '../../../app/localization/backoffice-localization-base';
import type { LoyaltyApi } from '../../../modules/loyalty/loyalty-api';
import type { CatalogApi, CatalogManagementItem } from '../api/catalog-api';
import { CatalogItemDetailDialog } from './catalog-item-detail-dialog';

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
const item = {
  id: 'p',
  code: 'P',
  name: 'Product',
  type: 'PRODUCT',
  lifecycle: 'ACTIVE',
  categoryId: null,
  description: null,
  variantSelectionMode: 'OPTIONAL',
  variantCount: 0,
  fulfillmentBehavior: 'INSTANT',
  productUsage: 'STANDALONE_AND_COMPONENT',
  serviceDefinition: null,
  version: 1,
} as CatalogManagementItem;
const oldPrice = {
  id: 'price',
  catalogItemId: 'p',
  catalogVariantId: null,
  locationId: 'a',
  currency: 'IDR',
  amount: '50000',
  effectiveFrom: '2026-01-01T00:00:00Z',
  effectiveUntil: null,
  cancelledAt: null,
  catalogVariantName: null,
};

function renderDetail(enabled: boolean, prices = [oldPrice]) {
  const onEdit = vi.fn();
  const api = {
    listVariants: vi.fn(async () => ({ items: [] })),
    listPrices: vi.fn(async () => ({ items: prices })),
    listAllPrices: vi.fn(async () => prices),
    locationPricingMode: vi.fn(async () => ({ locationPricingEnabled: enabled })),
    getItemImage: vi.fn(async () => null),
  } as unknown as CatalogApi;
  render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <BackofficeLocalizationProvider>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <DToastProvider>
            <CatalogItemDetailDialog
              item={item}
              categories={[]}
              defaultPrice={undefined}
              defaultPriceLoading={false}
              currency="IDR"
              effectiveAt="2026-12-11T00:00:00Z"
              api={api}
              loyaltyApi={{} as LoyaltyApi}
              canViewLoyalty={false}
              canUpdate
              canViewPricing
              canCreatePricing
              canCancelPricing={false}
              pricingTenantId="tenant"
              pricingLocations={[
                { id: 'a', name: 'Main' },
                { id: 'b', name: 'Branch' },
              ]}
              onPricingChanged={vi.fn()}
              onVariantsChanged={vi.fn()}
              onClose={vi.fn()}
              onEdit={onEdit}
            />
          </DToastProvider>
        </QueryClientProvider>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
  return onEdit;
}

afterEach(cleanup);
describe('Catalog location pricing availability', () => {
  it('shows unresolved legacy overrides but no location controls when disabled', async () => {
    renderDetail(false);
    expect(await screen.findByText(/Harga lokasi yang ada tetap berlaku/)).toBeTruthy();
    expect(screen.getByText(/Rp\s?50\.000/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Atur harga lokasi' })).toBeNull();
  });
  it('routes price actions into the existing editor without a separate location form', async () => {
    const onEdit = renderDetail(true);
    fireEvent.click(await screen.findByRole('button', { name: 'Atur harga' }));
    expect(onEdit).toHaveBeenCalledWith(item, 'pricing');
    expect(screen.queryByRole('button', { name: 'Atur harga lokasi' })).toBeNull();
    expect(screen.queryByText(/Harga lokasi yang ada tetap berlaku/)).toBeNull();
  });
});
