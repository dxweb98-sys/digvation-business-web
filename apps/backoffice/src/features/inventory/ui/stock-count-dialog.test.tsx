import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StockCountDialog } from './stock-count-dialog';

const fixture = vi.hoisted(() => {
  const count = {
    id: 'count-1',
    number: 'C-1',
    status: 'COUNTING',
    sellingLocationName: 'Main',
    allItems: true,
    categoryNames: [],
    createdBy: { display: 'Counter' },
    createdAt: '2026-12-20T03:00:00.000Z',
    lineCount: 0,
    countedCount: 0,
    lines: [],
    version: 1,
  };
  return {
    count,
    permissions: new Set<string>(),
    ledger: {
      getCount: vi.fn(async () => count),
      reviewCount: vi.fn(async () => count),
      postCount: vi.fn(async () => ({ ...count, status: 'POSTED' })),
    },
  };
});

vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: { identity: { displayName: 'Reviewer' } } }),
  isSessionExpiredError: () => false,
}));
vi.mock('./stock-ui', () => ({
  DocStatus: ({ value }: { value: string }) => <span>{value}</span>,
  CountStatus: () => null,
  Stacked: ({ main }: { main: string }) => <span>{main}</span>,
  itemLabel: (line: { itemName: string }) => line.itemName,
  useStockScreen: () => ({
    copy: (key: string) => key,
    locale: 'en',
    ledger: fixture.ledger,
    inventory: {},
    can: (permission: string) => fixture.permissions.has(permission),
    canReadCost: false,
    money: (value: string) => value,
    formatDateTime: (value: string) => value,
    formatDate: (value: string) => value,
    formatDateOnly: (value: string) => value,
  }),
}));

const onClose = vi.fn();

function showCount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DToastProvider>
        <StockCountDialog countId="count-1" onClose={onClose} />
      </DToastProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  fixture.permissions.clear();
  vi.clearAllMocks();
});

describe('stock count authorization', () => {
  it('lets a counter finish counting but never opens review or posts', async () => {
    fixture.permissions.add('countStock');
    showCount();
    fireEvent.click(await screen.findByRole('button', { name: 'Finish counting' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(fixture.ledger.reviewCount).not.toHaveBeenCalled();
    expect(fixture.ledger.postCount).not.toHaveBeenCalled();
  });

  it('requires a reviewer to confirm before posting', async () => {
    fixture.permissions.add('postStockCount');
    showCount();
    fireEvent.click(await screen.findByRole('button', { name: 'Finish counting' }));
    await waitFor(() => expect(fixture.ledger.reviewCount).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: 'Post differences' }));
    expect(fixture.ledger.postCount).not.toHaveBeenCalled();
    expect(await screen.findByText(/Differences are recorded as stock movements/)).toBeTruthy();
    fireEvent.click(
      within(screen.getAllByRole('dialog').at(-1)!).getByRole('button', {
        name: 'Post stock count',
      }),
    );
    await waitFor(() => expect(fixture.ledger.postCount).toHaveBeenCalledTimes(1));
  });
});
