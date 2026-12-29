import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { StockRow } from '../api/stock-ledger-api';
import { matchesStockFilters, StockPage } from './stock-page';
import type * as StockUI from './stock-ui';

const fixture = vi.hoisted(() => ({
  cost: true,
  write: true,
  listStock: vi.fn(),
  stockCard: vi.fn(),
  print: vi.fn(),
}));

vi.mock('./print-page', () => ({ printList: fixture.print }));
vi.mock('./stock-document-dialogs', () => ({ ReceiptDialog: () => null }));
vi.mock('./adjustment-dialog', () => ({ AdjustmentDialog: () => null }));
vi.mock('./inventory-import-dialog', () => ({ InventoryImportDialog: () => null }));

vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ locale: 'id', copy: (key: string) => key }),
}));
vi.mock('./stock-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof StockUI>();
  const { useInventoryLocalization } = await import('../localization/use-inventory-localization');
  return {
    ...actual,
    useStockScreen: () => ({
      ...useInventoryLocalization(),
      ledger: fixture,
      formatDate: () => '1 Des 2026',
      can: () => fixture.write,
      canReadCost: fixture.cost,
      money: (value: string) => 'Rp ' + value,
      locationId: 'salon',
      locationName: () => 'Salon',
    }),
  };
});

const row: StockRow = {
  stockProfileId: 'p1',
  catalogItemId: 'c1',
  catalogVariantId: null,
  itemName: 'Matrix',
  itemCode: 'HC-60',
  variantName: '5N',
  categoryName: 'Color',
  trackingMethod: 'PER_TRANSACTION',
  sellingLocationId: 'salon',
  baseUnit: 'g',
  quantity: '-1.25',
  minimumStock: '10',
  state: 'OUT',
  openingBalanceStatus: 'POSTED',
  value: '-500',
  packaging: [],
};
const list = {
  items: [
    row,
    { ...row, stockProfileId: 'p2', itemName: 'Kapas', quantity: '0', variantName: null },
  ],
  summary: { items: 2, low: 0, out: 2, value: '98765' },
};

function mount(width = 1440) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: (query.includes('1279px') && width < 1280) || (query.includes('639px') && width < 640),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <StockPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('Stock overview', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    fixture.cost = fixture.write = true;
  });

  it('opens the selected stock card and filters movements beyond the initial page', async () => {
    fixture.write = false;
    const movement = {
      id: '1',
      sourceNumber: 'SA-01',
      quantity: '1',
      quantityAfter: '1',
      type: 'OPENING_BALANCE',
    };
    fixture.stockCard.mockImplementation(
      (_id: string, _location: string, limit: number, offset: number) => ({
        total: 2,
        limit,
        offset,
        items: [
          offset ? { ...movement, id: '2', sourceNumber: 'PS-99', type: 'ADJUSTMENT' } : movement,
        ],
      }),
    );
    fixture.listStock.mockResolvedValue(list);
    mount();
    await screen.findByText('Tepatnya Rp 98765');
    expect(fixture.listStock).toHaveBeenCalledWith('salon');
    expect(screen.getByText('1 habis · 1 minus')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Aksi untuk Matrix · 5N')[0]!);
    fireEvent.click((await screen.findAllByText('Buka kartu stok'))[0]!);
    expect(await screen.findByText('Riwayat barang')).toBeTruthy();
    expect(fixture.stockCard).toHaveBeenCalledWith('p1', 'salon', 20, 0);
    expect(await screen.findAllByText('SA-01')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText(/filter/i).at(-1)!);
    fireEvent.click(screen.getByText('Semua pergerakan'));
    fireEvent.click((await screen.findAllByText('Penyesuaian')).at(-1)!);
    expect(await screen.findAllByText('PS-99')).toBeTruthy();
    expect(screen.queryByText('SA-01')).toBeNull();
  });

  it('keeps the stock action labels accessible alongside decorative icons', async () => {
    mount();
    for (const name of ['Penyesuaian', 'Barang masuk']) {
      const button = await screen.findByRole('button', { name });
      expect(button.querySelector(':scope > svg[aria-hidden="true"] + span')?.textContent).toBe(
        name,
      );
    }
  });

  it('shows a short hyphen for missing categories without treating an unset minimum as zero', async () => {
    fixture.listStock.mockResolvedValue({
      ...list,
      items: [{ ...row, categoryName: null, minimumStock: null }],
    });
    mount();
    await screen.findAllByText('Belum diatur');
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('\u2014');
  });

  it('combines method, status, item, code and variant searches', () => {
    const filter = { status: 'NEGATIVE', tracking: 'PER_TRANSACTION' } as const;
    for (const search of ['matrix', 'HC-', '5n'])
      expect(matchesStockFilters(row, { ...filter, search })).toBe(true);
    expect(matchesStockFilters(row, { ...filter, search: '', status: 'OUT' })).toBe(false);
    expect(matchesStockFilters(row, { ...filter, search: '', tracking: 'PERIODIC' })).toBe(false);
  });

  it('hides costs and write actions and prints only matching rows without financial data', async () => {
    fixture.cost = fixture.write = false;
    fixture.listStock.mockResolvedValue(list);
    mount();
    await screen.findByText('Harga modal disembunyikan');
    expect(document.body.textContent).not.toMatch(/Rp |Nilai stok|Barang masuk|Penyesuaian/);
    fireEvent.change(document.querySelector('input')!, { target: { value: 'Matrix' } });
    await waitFor(() => expect(screen.queryAllByText('Kapas')).toHaveLength(0), { timeout: 2500 });
    fireEvent.click(screen.getByLabelText('Cetak daftar stok sesuai filter'));
    expect(fixture.print.mock.calls[0]?.[2]).toHaveLength(1);
    expect(JSON.stringify(fixture.print.mock.calls)).not.toMatch(/Kapas|Rp |Nilai/);
  });

  it('retries failed loading and distinguishes a location without tracked items', async () => {
    fixture.listStock.mockRejectedValueOnce(new Error()).mockResolvedValue({ ...list, items: [] });
    mount();
    expect(screen.queryAllByText('Belum ada item yang dilacak')).toHaveLength(0);
    fireEvent.click((await screen.findAllByText('Coba lagi'))[0]!);
    await screen.findAllByText('Belum ada item yang dilacak');
    expect(fixture.listStock).toHaveBeenCalledTimes(2);
  });

  it.each([820, 390])(
    'keeps the compact columns and resets unmatched search at %i',
    async (width) => {
      fixture.listStock.mockResolvedValue(list);
      mount(width);
      await screen.findAllByText('Matrix');
      if (width === 390) expect(screen.getByText('Salon · Stok per item')).toBeTruthy();
      expect(screen.queryByText('Kategori')).toBeNull();
      expect(screen.queryByText('Minimum')).toBeNull();
      fireEvent.change(document.querySelector('input')!, { target: { value: 'Serum' } });
      fireEvent.click((await screen.findAllByText('Atur ulang', {}, { timeout: 2500 }))[0]!);
      await screen.findAllByText('Matrix');
    },
  );
});
