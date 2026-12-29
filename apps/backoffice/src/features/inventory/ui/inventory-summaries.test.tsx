import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { HistorySummary } from '../api/stock-ledger-api';
import { CountSummaryCards, HistorySummaryCards } from './inventory-summaries';
import type * as StockUI from './stock-ui';

const fixture = vi.hoisted(() => ({ cost: true }));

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
      canReadCost: fixture.cost,
      money: (value: string) => 'Rp ' + Number(value).toLocaleString('id-ID'),
      formatDateOnly: () => '1 Des 2026',
    }),
  };
});

const summary: HistorySummary = {
  days: 30,
  documents: 6,
  receipts: 3,
  adjustments: 1,
  counts: 2,
  waitingForPrice: 0,
  adjustmentValue: '-62500',
  receiptValue: '5421000',
};

afterEach(() => {
  cleanup();
  fixture.cost = true;
});

describe('Inventory summary cards', () => {
  it('shows the exact goods received amount under the compact one', () => {
    render(<HistorySummaryCards summary={summary} loading={false} />);
    expect(screen.getByText('Rp 5,42 juta')).toBeTruthy();
    expect(screen.getByText('Rp 5.421.000')).toBeTruthy();
  });

  it('writes a non-compact goods received amount only once', () => {
    render(
      <HistorySummaryCards summary={{ ...summary, receiptValue: '274000' }} loading={false} />,
    );
    expect(screen.getAllByText('Rp 274.000')).toHaveLength(1);
  });

  it('shows no amount without the cost permission', () => {
    fixture.cost = false;
    const { container } = render(<HistorySummaryCards summary={summary} loading={false} />);
    expect(container.textContent).not.toMatch(/Rp|5\.421|62\.500/);
  });

  it('labels unposted documents for both price and confirmation, also at zero', () => {
    render(<HistorySummaryCards summary={summary} loading={false} />);
    expect(screen.getByText('Belum diposting')).toBeTruthy();
    expect(screen.getByText('Harga atau konfirmasi')).toBeTruthy();
  });

  it('writes the differing items of the last count in full', () => {
    render(
      <CountSummaryCards
        loading={false}
        summary={{
          inProgress: 0,
          reviewing: 0,
          last: {
            number: 'OPN-1',
            allItems: true,
            categoryNames: [],
            postedAt: '2026-12-01T00:00:00Z',
            differingLines: 2,
            varianceValue: '-1000',
          },
        }}
      />,
    );
    expect(screen.getByText('OPN-1 · 2 item berbeda')).toBeTruthy();
  });
});
