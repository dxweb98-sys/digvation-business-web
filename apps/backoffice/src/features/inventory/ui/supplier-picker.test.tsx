import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SupplierPicker } from './supplier-picker';

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  api: { list: vi.fn(), create: vi.fn() },
}));

vi.mock('../api/inventory-supplier-api', () => ({
  InventorySupplierApi: class {
    constructor() {
      return fixture.api;
    }
  },
}));
vi.mock('./stock-ui', () => ({
  Stacked: () => null,
  useStockScreen: () => ({
    copy: (key: string) => key,
    client: {},
    can: (action: string) => fixture.permissions.has(action),
  }),
}));
vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: {}, createApiClient: () => ({}) }),
  isSessionExpiredError: () => false,
}));
vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));
vi.mock('../localization/use-inventory-localization', () => ({
  useInventoryLocalization: () => ({ copy: (key: string) => key, locale: 'en' }),
}));

function show(onChange = vi.fn()) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DToastProvider>
        <SupplierPicker value={null} onChange={onChange} enabled />
      </DToastProvider>
    </QueryClientProvider>,
  );
  return onChange;
}

afterEach(() => {
  cleanup();
  fixture.permissions.clear();
  vi.clearAllMocks();
});

describe('Supplier picker', () => {
  it('only lists active suppliers and hides adding without configure access', async () => {
    fixture.api.list.mockResolvedValue({ items: [], total: 0, limit: 100, offset: 0 });
    show();
    await waitFor(() =>
      expect(fixture.api.list).toHaveBeenCalledWith({ active: true, limit: 100, offset: 0 }),
    );
    expect(screen.queryByRole('button', { name: 'Not listed? Add a new supplier' })).toBeNull();
  });

  it('selects a supplier that was just added', async () => {
    fixture.permissions.add('configureInventory');
    fixture.api.list.mockResolvedValue({ items: [], total: 0, limit: 100, offset: 0 });
    fixture.api.create.mockResolvedValue({ id: 's9', name: 'Toko Baru' });
    const onChange = show();
    fireEvent.click(await screen.findByRole('button', { name: 'Not listed? Add a new supplier' }));
    fireEvent.change(await screen.findByLabelText('Supplier name'), {
      target: { value: 'Toko Baru' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save supplier' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('s9'));
  });
});
