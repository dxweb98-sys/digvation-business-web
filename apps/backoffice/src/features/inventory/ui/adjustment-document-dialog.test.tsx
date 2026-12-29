import { DToastProvider } from '@digvation/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { AdjustmentDocumentDialog } from './adjustment-document-dialog';
import { historyStatus } from './stock-documents-page';

const fixture = vi.hoisted(() => ({
  permissions: { adjust: true, cost: true, receive: true },
  getDocument: vi.fn(),
  reviewAdjustment: vi.fn(),
  postAdjustment: vi.fn(),
  updateAdjustment: vi.fn(),
  deleteAdjustment: vi.fn(),
  listStock: vi.fn(),
  listAdjustmentReasons: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ locale: 'en', copy: (key: string) => key }),
  readStoredBackofficeLocale: () => 'en',
}));
vi.mock('./stock-ui', async (original) => ({
  ...(await original<object>()),
  useStockScreen: () => ({
    locale: 'en',
    copy: (k: string, v: Record<string, unknown> = {}) =>
      k.replace(/\{(\w+)\}/g, (_, name: string) => String(v[name] ?? '')),
    ledger: fixture,
    inventory: fixture,
    can: (action: string) =>
      action === 'receiveStock' ? fixture.permissions.receive : fixture.permissions.adjust,
    canReadCost: fixture.permissions.cost,
    money: (value: string) => `Rp ${value}`,
    formatDateTime: (value: string) => value,
    formatDateOnly: (value: string) => value,
    formatTime: () => '09.14',
    businessTimezone: 'Asia/Jakarta',
  }),
}));

const line = (id: string, extra: object = {}) => ({
  id: `line-${id}`,
  stockProfileId: id,
  catalogItemId: `c-${id}`,
  catalogVariantId: null,
  itemName: `Item ${id}`,
  itemCode: id.toUpperCase(),
  variantName: null,
  categoryName: null,
  baseUnit: 'pcs',
  trackingMethod: 'PER_TRANSACTION',
  quantity: '2',
  unitId: null,
  unitName: 'pcs',
  baseQuantity: '2',
  direction: 'OUT',
  reason: { code: 'LOST', id: null, name: null },
  hasValuation: true,
  stockBefore: '5',
  stockAfter: '3',
  ...extra,
});

const document = (extra: object = {}) => ({
  id: 'doc',
  number: 'PS-1',
  type: 'ADJUSTMENT',
  status: 'WAITING_FOR_PRICE',
  confirmationState: 'READY',
  sellingLocationId: 'salon',
  sellingLocationName: 'Salon',
  documentDate: '2026-12-19',
  note: null,
  createdBy: { id: 'u', display: 'Rina' },
  createdAt: '2026-12-19T02:14:00Z',
  version: 3,
  lines: [line('a'), line('b')],
  ...extra,
});

const reviewLine = (id: string, extra: object = {}) => ({
  lineId: `line-${id}`,
  stockProfileId: id,
  currentQuantity: '5',
  signedQuantity: '-2',
  projectedQuantity: '3',
  hasValuation: true,
  blockers: [],
  requiresAcknowledgment: true,
  openingBalance: {
    status: 'POSTED',
    documentNumber: `SA-${id}`,
    postedAt: '2026-12-21T02:00:00Z',
    quantity: '5',
  },
  stockCounts: [],
  ...extra,
});

const review = (extra: object = {}) => ({
  documentId: 'doc',
  version: 3,
  reviewToken: 'token-1',
  confirmationState: 'READY',
  lines: [
    reviewLine('a', {
      stockCounts: [
        {
          countId: 'count',
          countNumber: 'HS-1',
          postedAt: '2026-12-22T02:00:00Z',
          countedAt: '2026-12-22T01:00:00Z',
          countedQuantity: '5',
          varianceQuantity: '0',
        },
      ],
    }),
    reviewLine('b'),
  ],
  ...extra,
});

beforeEach(() => {
  fixture.permissions = { adjust: true, cost: true, receive: true };
  fixture.getDocument.mockResolvedValue(document());
  fixture.reviewAdjustment.mockResolvedValue(review());
  fixture.postAdjustment.mockResolvedValue({});
  fixture.updateAdjustment.mockImplementation(() => {
    fixture.getDocument.mockResolvedValue(document({ version: 4 }));
    fixture.reviewAdjustment.mockResolvedValue(review({ version: 4, reviewToken: 'token-4' }));
    return Promise.resolve({ version: 4 });
  });
  fixture.listStock.mockResolvedValue({ items: [] });
  fixture.getProfile.mockResolvedValue({ measureType: 'COUNT', baseUnit: 'pcs', units: [] });
  fixture.listAdjustmentReasons.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const mount = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DToastProvider>
        <AdjustmentDocumentDialog documentId="doc" onClose={() => undefined} />
      </DToastProvider>
    </QueryClientProvider>,
  );
  return client;
};

const button = (name: string) => screen.getAllByRole('button', { name })[0]! as HTMLButtonElement;
const click = (name: string) => fireEvent.click(button(name));
const tick = (name: string) =>
  fireEvent.click(screen.getAllByRole('checkbox', { name: `Checked: ${name}` })[0]!);
const checkedState = (name: string) =>
  (screen.getAllByRole('checkbox', { name: `Checked: ${name}` })[0] as HTMLInputElement).checked;
const openReview = async () => {
  const client = mount();
  await screen.findByRole('button', { name: 'Confirm' });
  click('Confirm');
  await screen.findByRole('button', { name: 'Check items' });
  return client;
};
/** Opens the review of lines that need no check. */
const openPlainReview = async () => {
  const client = mount();
  await screen.findByRole('button', { name: 'Confirm' });
  click('Confirm');
  await screen.findByRole('button', { name: 'Continue' });
  return client;
};
const background = (client: QueryClient) =>
  act(() => client.invalidateQueries({ queryKey: ['inventory', 'stock-documents'] }));
const askToPost = async (name: 'Continue' | 'Confirm') => {
  click(name);
  await screen.findByText('Post this adjustment?');
};
const plain = (id: string, extra: object = {}) =>
  reviewLine(id, { requiresAcknowledgment: false, ...extra });
const plainReview = (extra: object = {}) => review({ lines: [plain('a'), plain('b')], ...extra });
/** Reload is offered while a read is still running, but answers only once it is done. */
const reload = async () => {
  await waitFor(() => expect(button('Reload').disabled).toBe(false));
  click('Reload');
};
const CHANGED = 'This adjustment changed since you last saw it.';
const MISMATCH = 'The document and its review do not match.';

it('confirms only after every flagged line is checked, one check per line', async () => {
  await openReview();
  expect(button('Confirm').disabled).toBe(true);

  click('Check items');
  expect(checkedState('Item a')).toBe(false);
  expect(screen.queryByRole('checkbox', { name: /all/i })).toBeNull();
  expect(screen.getAllByText('Stock count · HS-1').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Variance 0 pcs').length).toBeGreaterThan(0);

  tick('Item a');
  click('Save check');
  expect(screen.getByText('1 need a check')).toBeTruthy();
  expect(button('Confirm').disabled).toBe(true);
  expect(fixture.postAdjustment).not.toHaveBeenCalled();

  // Going back keeps the saved selection, not the unsaved one.
  click('Check items');
  expect(checkedState('Item a')).toBe(true);
  tick('Item b');
  click('Back');
  click('Check items');
  expect(checkedState('Item b')).toBe(false);
  tick('Item b');
  click('Save check');

  expect(screen.queryByText(/need a check/)).toBeNull();
  expect(button('Check again')).toBeTruthy();
  await askToPost('Confirm');
  click('Confirm posting');
  await waitFor(() => expect(fixture.postAdjustment).toHaveBeenCalledTimes(1));
  expect(fixture.postAdjustment.mock.calls[0]![1]).toEqual(['line-a', 'line-b']);
});

it('shows what changed on a stale review and does not post again by itself', async () => {
  fixture.reviewAdjustment.mockResolvedValue(plainReview());
  // Another change lands between the last read and the posting.
  fixture.postAdjustment.mockImplementation(() => {
    fixture.reviewAdjustment.mockResolvedValue(
      plainReview({
        reviewToken: 'token-2',
        lines: [plain('a', { currentQuantity: '4' }), plain('b')],
      }),
    );
    return Promise.reject({ code: 'STOCK_ADJUSTMENT_REVIEW_STALE' });
  });
  await openPlainReview();
  await askToPost('Continue');
  click('Confirm posting');

  expect(await screen.findByText('Stock of Item a changed from 5 pcs to 4 pcs.')).toBeTruthy();
  click('Reload');
  expect(button('Continue')).toBeTruthy();
  expect(fixture.postAdjustment).toHaveBeenCalledTimes(1);
});

it('saves a quantity change over the reviewed version and drops the checks', async () => {
  await openReview();
  click('Check items');
  tick('Item a');
  click('Save check');
  fixture.getDocument.mockResolvedValue(document({ version: 4 }));
  fixture.reviewAdjustment.mockResolvedValue(review({ version: 4, reviewToken: 'token-2' }));

  click('Check items');
  // The row menu trigger of the Design System table is an unnamed span around its icon.
  fireEvent.click(globalThis.document.querySelector('.size-8 svg')!);
  fireEvent.click(screen.getByText('Change quantity'));
  fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '1' } });
  await waitFor(() => expect(button('Save changes').disabled).toBe(false));
  click('Save changes');

  await waitFor(() => expect(fixture.updateAdjustment).toHaveBeenCalledTimes(1));
  const [saved, input] = fixture.updateAdjustment.mock.calls[0]!;
  expect(saved.version).toBe(3);
  expect(input).toEqual({
    lines: [
      { stockProfileId: 'a', quantity: '1', standardUnit: 'pcs', direction: 'OUT', reason: 'LOST' },
      { stockProfileId: 'b', quantity: '2', standardUnit: 'pcs', direction: 'OUT', reason: 'LOST' },
    ],
  });
  await screen.findByText('2 need a check');
  // The user's own change is shown at once, not reported as someone else's.
  expect(screen.queryByText(CHANGED)).toBeNull();
  expect(fixture.postAdjustment).not.toHaveBeenCalled();
});

it('offers no change without the adjust permission and hides values without cost access', async () => {
  fixture.permissions = { adjust: false, cost: false, receive: false };
  fixture.getDocument.mockResolvedValue(document());
  mount();
  await screen.findByText('PS-1');
  for (const name of ['Delete', 'Edit', 'Confirm'])
    expect(screen.queryByRole('button', { name })).toBeNull();
  cleanup();

  fixture.getDocument.mockResolvedValue(
    document({ status: 'POSTED', confirmationState: null, value: '-125000' }),
  );
  mount();
  await screen.findByText('PS-1');
  expect(screen.queryByText('Net adjustment value')).toBeNull();
  cleanup();

  fixture.permissions.cost = true;
  mount();
  expect(await screen.findByText('Net adjustment value')).toBeTruthy();
  expect(screen.getByText('Rp -125000')).toBeTruthy();
});

it('waits for the cost of an added item only', async () => {
  fixture.getDocument.mockResolvedValue(
    document({
      confirmationState: 'AWAITING_COST',
      lines: [
        line('a', { hasValuation: false }),
        line('b', { direction: 'IN', hasValuation: false }),
      ],
    }),
  );
  mount();
  expect(await screen.findByText('Cost price of Item b is not available yet.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
});

it('keeps one item, asks before removing, and never overwrites a newer version', async () => {
  fixture.updateAdjustment.mockRejectedValue({ code: 'VERSION_CONFLICT' });
  mount();
  await screen.findByRole('button', { name: 'Edit' });
  click('Edit');
  await waitFor(() => expect(button('Save changes').disabled).toBe(false));
  click('Remove item');
  expect(screen.getByText('Remove Item a from the list?')).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Remove item' }).at(-1)!);
  await waitFor(() => expect(button('Remove item').disabled).toBe(true));

  click('Save changes');
  await screen.findByRole('button', { name: 'Reload' });
  expect(button('Save changes').disabled).toBe(true);
  expect(fixture.updateAdjustment.mock.calls[0]![1].lines).toHaveLength(1);
});

it('deletes a waiting adjustment only after the confirmation', async () => {
  fixture.deleteAdjustment.mockResolvedValue(undefined);
  mount();
  await screen.findByRole('button', { name: 'Delete' });
  click('Delete');
  expect(fixture.deleteAdjustment).not.toHaveBeenCalled();
  click('Delete document');
  await waitFor(() => expect(fixture.deleteAdjustment).toHaveBeenCalledTimes(1));
  expect(fixture.deleteAdjustment.mock.calls[0]![0]).toMatchObject({ id: 'doc', version: 3 });
});

it('reads a priced waiting adjustment as ready to confirm', () => {
  const entry = { kind: 'DOCUMENT', status: 'WAITING_FOR_PRICE' } as const;
  expect(historyStatus({ ...entry, confirmationState: 'READY' })).toBe('READY');
  expect(historyStatus({ ...entry, confirmationState: 'AWAITING_COST' })).toBe('WAITING_FOR_PRICE');
});

it('never posts from an old detail against a newer review', async () => {
  fixture.getDocument.mockResolvedValueOnce(document());
  fixture.getDocument.mockResolvedValue(
    document({ version: 4, lines: [line('a'), line('b'), line('c')] }),
  );
  fixture.reviewAdjustment.mockResolvedValue(
    plainReview({
      version: 4,
      reviewToken: 'token-4',
      lines: [plain('a'), plain('b'), plain('c')],
    }),
  );
  mount();
  await screen.findByRole('button', { name: 'Confirm' });
  click('Confirm');

  expect(await screen.findByText(CHANGED)).toBeTruthy();
  expect(screen.getAllByText('Item c').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: 'Confirm posting' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  await reload();
  await askToPost('Continue');
  click('Confirm posting');
  await waitFor(() => expect(fixture.postAdjustment).toHaveBeenCalledTimes(1));
  expect(fixture.postAdjustment.mock.calls[0]![0].version).toBe(4);
});

it.each([
  ['a newer review than the detail', { version: 4 }],
  ['a line the detail does not have', { lines: [plain('a'), plain('b'), plain('c')] }],
  ['a line missing from the review', { lines: [plain('a')] }],
  ['a replaced line', { lines: [plain('a'), plain('c')] }],
  ['another document', { documentId: 'other' }],
])('shows no figures and offers no posting with %s', async (_, change) => {
  fixture.reviewAdjustment.mockResolvedValue(plainReview(change));
  mount();
  await screen.findByRole('button', { name: 'Confirm' });
  click('Confirm');

  expect(await screen.findByText(MISMATCH)).toBeTruthy();
  expect(screen.queryByText('0 pcs')).toBeNull();
  expect(screen.queryByText('Item a')).toBeNull();
  expect(screen.queryByRole('button', { name: /^(Continue|Confirm)$/ })).toBeNull();
  // It reads both again once by itself, then waits for the user.
  await waitFor(() => expect(fixture.getDocument).toHaveBeenCalledTimes(2));
  expect(fixture.reviewAdjustment).toHaveBeenCalledTimes(2);
  expect(fixture.postAdjustment).not.toHaveBeenCalled();
});

it('blocks a newer detail with an old review until both agree', async () => {
  fixture.reviewAdjustment.mockResolvedValue(plainReview());
  const client = await openPlainReview();
  fixture.getDocument.mockResolvedValue(document({ version: 4 }));
  await background(client);

  expect(await screen.findByText(MISMATCH)).toBeTruthy();
  fixture.reviewAdjustment.mockResolvedValue(plainReview({ version: 4, reviewToken: 'token-4' }));
  await reload();
  expect(await screen.findByText(CHANGED)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
});

it('drops the checks of a changed line, even if the earlier state returns', async () => {
  const client = await openReview();
  click('Check items');
  tick('Item a');
  tick('Item b');
  click('Save check');

  fixture.reviewAdjustment.mockResolvedValue(review({ reviewToken: 'token-2' }));
  await background(client);
  expect(await screen.findByText(CHANGED)).toBeTruthy();
  expect(screen.getByText('2 need a check')).toBeTruthy();

  fixture.reviewAdjustment.mockResolvedValue(review());
  await background(client);
  expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
  await reload();
  expect(screen.getByText('2 need a check')).toBeTruthy();
  expect(button('Confirm').disabled).toBe(true);
});

it('closes an open confirmation when a background refresh changes the review', async () => {
  fixture.reviewAdjustment.mockResolvedValue(plainReview());
  const client = await openPlainReview();
  await askToPost('Continue');
  fixture.reviewAdjustment.mockResolvedValue(
    plainReview({
      reviewToken: 'token-2',
      lines: [plain('a', { currentQuantity: '4' }), plain('b')],
    }),
  );
  await background(client);

  expect(await screen.findByText('Stock of Item a changed from 5 pcs to 4 pcs.')).toBeTruthy();
  await waitFor(() => expect(screen.queryByText('Post this adjustment?')).toBeNull());
  await reload();
  expect(screen.queryByText('Post this adjustment?')).toBeNull();
  expect(fixture.postAdjustment).not.toHaveBeenCalled();
});

it('blocks posting after a failed refresh and recovers', async () => {
  fixture.reviewAdjustment.mockResolvedValue(plainReview());
  const client = await openPlainReview();
  fixture.reviewAdjustment.mockRejectedValue(new Error('network'));
  await background(client);

  expect(await screen.findByText('Could not refresh this adjustment.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  fixture.reviewAdjustment.mockResolvedValue(plainReview());
  await reload();
  await waitFor(() => expect(button('Continue').disabled).toBe(false));
  expect(fixture.postAdjustment).not.toHaveBeenCalled();
});

it('leaves the quantity dialog and asks for a reload after a version conflict', async () => {
  fixture.updateAdjustment.mockRejectedValue({ code: 'VERSION_CONFLICT' });
  await openReview();
  click('Check items');
  fireEvent.click(globalThis.document.querySelector('.size-8 svg')!);
  fireEvent.click((await screen.findAllByRole('button', { name: 'Change quantity' }))[0]!);
  await screen.findByText('Change adjustment quantity');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '3' } });
  await waitFor(() => expect(button('Save changes').disabled).toBe(false));
  click('Save changes');

  expect(await screen.findByText(CHANGED)).toBeTruthy();
  expect(screen.queryByText('Change adjustment quantity')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
});

it.each([
  [true, true, 'Record the opening balance or a goods receipt with a cost price for that item'],
  [true, false, 'Ask someone with the permission to record'],
  [false, false, 'Someone with the permission still has to confirm this adjustment.'],
])(
  'words the price guidance by permission (adjust %s, receive %s)',
  async (adjust, receive, text) => {
    Object.assign(fixture.permissions, { adjust, receive });
    fixture.getDocument.mockResolvedValue(
      document({
        confirmationState: 'AWAITING_COST',
        lines: [line('b', { direction: 'IN', hasValuation: false })],
      }),
    );
    mount();
    expect(await screen.findByText(text, { exact: false })).toBeTruthy();
    // Without the adjust permission the review route is not available at all.
    if (!adjust) expect(fixture.reviewAdjustment).not.toHaveBeenCalled();
    Object.assign(fixture.permissions, { adjust: true, receive: true });
  },
);

it('names the opening balance that still waits for its price, beside items without one', async () => {
  const waiting = (id: string) => line(id, { direction: 'IN', hasValuation: false });
  fixture.getDocument.mockResolvedValue(
    document({ confirmationState: 'AWAITING_COST', lines: [waiting('a'), waiting('b')] }),
  );
  fixture.reviewAdjustment.mockResolvedValue(
    review({
      lines: [
        plain('a', {
          openingBalance: {
            status: 'WAITING_FOR_PRICE',
            documentNumber: 'SA-7',
            postedAt: null,
            quantity: '6',
          },
        }),
        plain('b', { openingBalance: null }),
      ],
    }),
  );
  mount();
  expect(await screen.findByText('Opening balance SA-7 is still waiting', { exact: false }));
  expect(screen.getByText('Record the opening balance or a goods receipt', { exact: false }));
});

it('reports a periodic count shortfall as used, not as a variance', async () => {
  const counted = (review().lines as unknown as { stockCounts: object[] }[])[0]!.stockCounts[0]!;
  fixture.reviewAdjustment.mockResolvedValue(
    review({
      lines: [
        reviewLine('a', {
          stockCounts: [
            { ...counted, varianceQuantity: '-3', movementType: 'PERIODIC_CONSUMPTION' },
          ],
        }),
        reviewLine('b'),
      ],
    }),
  );
  await openReview();
  click('Check items');
  expect(screen.getAllByText('Used 3 pcs').length).toBeGreaterThan(0);
  expect(screen.queryByText(/Variance/)).toBeNull();
});

it.each([
  ['the delete confirmation', ['Delete'], 'Delete document PS-1?'],
  ['the remove item confirmation', ['Edit', 'Remove item'], 'Remove Item a from the list?'],
])('closes only %s on Escape', async (_, steps: string[], question: string) => {
  const onClose = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DToastProvider>
        <AdjustmentDocumentDialog documentId="doc" onClose={onClose} />
      </DToastProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('button', { name: steps[0]! });
  for (const step of steps) {
    await waitFor(() => expect(button(step).disabled).toBe(false));
    click(step);
  }
  expect(screen.getByText(question)).toBeTruthy();
  fireEvent.keyDown(globalThis.document, { key: 'Escape' });
  // The dialog underneath stays: it was not asked to close and it still offers its action.
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getAllByRole('button', { name: steps[steps.length - 1]! }).length).toBeGreaterThan(
    0,
  );
});
