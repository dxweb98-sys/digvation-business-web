import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../../../app/localization/backoffice-localization-base';
import type { ServiceCompositionComponent, Variant } from '../api/catalog-api';
import { CatalogServiceMaterials, type MaterialRow } from './catalog-service-materials';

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

const component = (
  id: string,
  componentName: string,
  quantity: string,
  extra: Partial<ServiceCompositionComponent> = {},
): ServiceCompositionComponent => ({
  id,
  position: 0,
  componentItemId: id,
  componentVariantId: null,
  quantity,
  pricingMode: 'INCLUDED_IN_SERVICE_PRICE',
  fixedUnitPrice: null,
  componentCode: id.toUpperCase(),
  componentName,
  componentUsage: 'COMPONENT_ONLY',
  componentVariantCode: null,
  componentVariantName: null,
  ...extra,
});

const red: Variant = {
  id: 'red',
  code: 'RED',
  name: 'Red',
  status: 'ACTIVE',
  version: 1,
  catalogItemId: 'svc',
};

function renderTable(rows: MaterialRow[], props: { error?: boolean } = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackofficeLocalizationProvider>
        <DeploymentBootstrapProvider config={bootstrap}>
          <CatalogServiceMaterials rows={rows} loading={false} error={props.error ?? false} />
        </DeploymentBootstrapProvider>
      </BackofficeLocalizationProvider>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe('Catalog item detail — service materials', () => {
  it('lists default materials for all variants and a custom recipe per variant', () => {
    renderTable([
      {
        key: 'd1',
        variant: null,
        component: component('dev', 'Developer 20 vol', '40.0000', { standardUnit: 'ml' }),
      },
      {
        key: 'r1',
        variant: red,
        component: component('dye', 'Hair Dye', '2.5', {
          componentVariantName: 'Red',
          standardUnit: 'pcs',
        }),
      },
    ]);
    expect(screen.getAllByText('Developer 20 vol').length).toBeGreaterThan(0);
    expect(screen.getAllByText('40 ml').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Semua varian').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\/ Red/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('2.5 pcs').length).toBeGreaterThan(0);
  });

  it('explains an empty state instead of omitting the concept', () => {
    renderTable([]);
    expect(screen.getAllByText(/Belum ada bahan layanan/).length).toBeGreaterThan(0);
  });

  it('shows a readable failure when the materials cannot be loaded', () => {
    renderTable([], { error: true });
    expect(screen.getByRole('alert').textContent).toContain('tidak dapat dimuat');
  });
});
