import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InventorySuppliersPage } from './inventory-suppliers-page';

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  api: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    reactivate: vi.fn(),
  },
}));

const supplier = {
  id: 's1',
  name: 'Toko Maju',
  address: 'Jl. Merdeka 1',
  phone: '021123',
  active: true,
  version: 2,
};

vi.mock('@digvation/business-runtime', () => ({ useRuntime: () => ({ apiBaseUrl: 'http://x' }) }));
vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: {}, createApiClient: () => ({}) }),
  isSessionExpiredError: () => false,
}));
vi.mock('../../../auth/backoffice-access', () => ({
  canPerformBackofficeAction: (_session: unknown, action: string) =>
    fixture.permissions.has(action),
}));
vi.mock('../api/inventory-supplier-api', () => ({
  InventorySupplierApi: class {
    constructor() {
      return fixture.api;
    }
  },
}));
vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));
vi.mock('../localization/use-inventory-localization', () => ({
  useInventoryLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DToastProvider>
        <InventorySuppliersPage />
      </DToastProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  fixture.permissions.clear();
  vi.clearAllMocks();
});

describe('Suppliers page', () => {
  it('lets a reader see suppliers but not change them', async () => {
    fixture.api.list.mockResolvedValue({ items: [supplier], total: 1, limit: 20, offset: 0 });
    show();
    expect((await screen.findAllByText('Toko Maju')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Add supplier' })).toBeNull();
  });

  it('requires a name and saves only name, phone, and address', async () => {
    fixture.permissions.add('configureInventory');
    fixture.api.list.mockResolvedValue({ items: [], total: 0, limit: 20, offset: 0 });
    fixture.api.create.mockResolvedValue(supplier);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Add supplier' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save supplier' }));
    expect(await screen.findByText('Enter the supplier name.')).toBeTruthy();
    expect(fixture.api.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Supplier name'), { target: { value: ' Toko Baru ' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '0812' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save supplier' }));
    await waitFor(() =>
      expect(fixture.api.create).toHaveBeenCalledWith({
        name: 'Toko Baru',
        phone: '0812',
        address: null,
      }),
    );
  });
});
