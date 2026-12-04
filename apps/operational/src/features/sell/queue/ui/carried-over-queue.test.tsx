import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { OperationalQueuePage } from '../../transaction/api/operational-projection-client';
import type {
  QueueSale,
  Sale,
  SalePaymentState,
} from '../../transaction/model/cashier-transaction.types';
import {
  carriedOverNotice,
  carriedOverRemainder,
  splitCarriedOver,
} from '../model/carried-over-sales';
import type { QueueStatus } from '../model/queue-status';
import { ReferenceQueueBoard } from './reference-queue-board';
import { ReferenceQueueCard } from './reference-queue-card';

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'staging' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

const noop = () => undefined;

const sale = (overrides: Partial<Sale> = {}) =>
  ({
    id: 'sale-today',
    saleNumber: 'TRX-20261204-000001',
    sellingLocationId: 'loc-1',
    status: 'OPEN',
    operationalState: 'QUEUED',
    totalAmount: '100000.0000',
    customer: null,
    createdAt: '2026-12-04T03:00:00.000Z',
    updatedAt: '2026-12-04T03:00:00.000Z',
    lines: [],
    adjustments: [],
    payments: [],
    ...overrides,
  }) as unknown as Sale;

const carried = (id: string, businessDate: string, ageDays: number, extra: Partial<Sale> = {}) =>
  sale({
    id,
    saleNumber: `TRX-${id}`,
    createdAt: `${businessDate}T03:00:00.000Z`,
    businessDate,
    ageDays,
    carriedOver: true,
    paymentState: 'UNPAID',
    autoVoidOn: '2026-12-08',
    ...extra,
  });

afterEach(cleanup);

describe('carried-over queue model', () => {
  it('separates earlier-day Sales, oldest first, and keeps today in its order', () => {
    const today = sale();
    const list = [
      carried('b', '2026-12-03', 1),
      today,
      carried('a', '2026-12-01', 3),
      // Not OPEN: never part of the earlier-day section.
      sale({ id: 'done', status: 'FINALIZED', carriedOver: true }),
    ];
    const { carriedOver, today: rest } = splitCarriedOver(list);
    expect(carriedOver.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(rest.map((entry) => entry.id)).toEqual(['sale-today', 'done']);
  });

  it('treats a queue from an older Runtime (no carry-over fields) as today', () => {
    const { carriedOver, today } = splitCarriedOver([sale()]);
    expect(carriedOver).toEqual([]);
    expect(today).toHaveLength(1);
    expect(
      carriedOverRemainder({ items: [sale()] } as unknown as OperationalQueuePage, 'loc-1'),
    ).toBe(0);
  });

  it('counts what Runtime counted beyond the Sales it returned at the location', () => {
    const page = {
      items: [
        carried('a', '2026-12-01', 3),
        carried('b', '2026-12-02', 2, { operationalState: 'IN_PROGRESS' }),
        carried('elsewhere', '2026-12-02', 2, { sellingLocationId: 'loc-2' }),
      ],
      unfinishedCarryOverTotals: { 'loc-1': 105, 'loc-2': 1 },
    } as unknown as OperationalQueuePage;
    expect(carriedOverRemainder(page, 'loc-1')).toBe(103);
    expect(carriedOverRemainder(page, 'loc-2')).toBe(0);
  });

  it('labels each payment state and flags the last day and the overdue paid Sale', () => {
    const notice = (
      paymentState: SalePaymentState,
      ageDays: number,
      autoVoidOn = null as string | null,
    ) => carriedOverNotice(carried('x', '2026-11-28', ageDays, { paymentState, autoVoidOn }));
    expect(notice('PAID', 2).paymentLabel).toBe('Already paid');
    expect(notice('PARTIALLY_PAID', 2).paymentLabel).toBe('Paid in part');
    expect(notice('PAYMENT_PENDING', 2).paymentLabel).toBe('Awaiting payment');
    expect(notice('UNPAID', 2, '2026-12-05').paymentLabel).toBe('Not paid yet');

    expect(notice('UNPAID', 5, '2026-12-05').autoVoidLastDay).toBe(false);
    expect(notice('UNPAID', 6, '2026-12-05').autoVoidLastDay).toBe(true);

    expect(notice('PAID', 6).overdue).toBe(false);
    expect(notice('PAID', 7).overdue).toBe(true);
    expect(notice('PARTIALLY_PAID', 9).overdue).toBe(true);
    expect(notice('PAYMENT_PENDING', 7).overdue).toBe(true);
    expect(notice('UNPAID', 7, '2026-12-05').overdue).toBe(false);
  });
});

function renderCard(value: Sale, onCancel = vi.fn()) {
  const { container } = render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <ReferenceQueueCard
        sale={value}
        status="QUEUED"
        locale="id-ID"
        issues={[]}
        onStartWork={noop}
        onAdjust={noop}
        canAdjust
        onPay={noop}
        onCancel={onCancel}
        onView={noop}
        onViewReceipt={noop}
        onSendReceipt={noop}
      />
    </DeploymentBootstrapProvider>,
  );
  return within(container);
}

describe('carried-over queue card', () => {
  it('shows age, Runtime payment state and the auto-void date as text', () => {
    const card = renderCard(carried('a', '2026-12-02', 2, { autoVoidOn: '2026-12-09' }));
    expect(card.getByText('2 hari lalu')).toBeTruthy();
    expect(card.getByText('Belum dibayar')).toBeTruthy();
    expect(card.getByText(/Batal otomatis 09\/12\/2026/)).toBeTruthy();
  });

  it('emphasizes the auto-void date on the last day', () => {
    const card = renderCard(carried('a', '2026-11-28', 6, { autoVoidOn: '2026-12-05' }));
    const line = card.getByText(/Batal otomatis 05\/12\/2026/);
    expect(line.className).toContain('color-danger');
  });

  it.each([
    ['PAID', 'Sudah dibayar'],
    ['PARTIALLY_PAID', 'Dibayar sebagian'],
    ['PAYMENT_PENDING', 'Menunggu pembayaran'],
  ] as const)('warns when a %s Sale is past 7 days, without auto-void', (paymentState, label) => {
    const card = renderCard(carried('a', '2026-11-25', 9, { paymentState, autoVoidOn: null }));
    expect(card.getByText(label)).toBeTruthy();
    expect(card.getByText('Lewat 7 hari, perlu diselesaikan')).toBeTruthy();
    expect(card.queryByText(/Batal otomatis/)).toBeNull();
  });

  it('keeps the existing actions on a carried-over card', () => {
    const onCancel = vi.fn();
    const value = carried('a', '2026-12-02', 2);
    const card = renderCard(value, onCancel);
    fireEvent.click(card.getByRole('button', { name: /Tindakan untuk|Actions for/ }));
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Batal' }));
    expect(onCancel).toHaveBeenCalledWith(value);
  });

  it('shows no carry-over lines for a Sale of today', () => {
    const card = renderCard(sale());
    expect(card.queryByText(/hari lalu/)).toBeNull();
  });
});

describe('carried-over queue section', () => {
  function renderBoard(list: QueueSale[], carriedOverRemaining = 0) {
    const groups: Record<QueueStatus, QueueSale[]> = {
      QUEUED: list,
      PROGRESS: [],
      COMPLETED: [],
      CANCELED: [],
    };
    const { container } = render(
      <DeploymentBootstrapProvider config={bootstrap}>
        <ReferenceQueueBoard
          open
          onOpenChange={noop}
          active="QUEUED"
          onChangeTab={noop}
          groups={groups}
          issues={{}}
          locale="id-ID"
          onStartWork={noop}
          onAdjust={noop}
          canAdjust={() => true}
          onPay={noop}
          onCancel={noop}
          onView={noop}
          onViewReceipt={noop}
          canReadCompleted
          onSendReceipt={noop}
          receiptDeliveries={{}}
          onEditCustomer={noop}
          onResume={noop}
          canRefundCancel={false}
          carriedOverRemaining={carriedOverRemaining}
        />
      </DeploymentBootstrapProvider>,
    );
    return within(container);
  }

  it('lists earlier-day Sales in their own counted section before today', () => {
    const board = renderBoard(
      [sale(), carried('b', '2026-12-03', 1), carried('a', '2026-12-01', 3)],
      4,
    );
    const section = within(board.getByRole('region', { name: 'Dari hari sebelumnya' }));
    expect(section.getByText('Dari hari sebelumnya (2)')).toBeTruthy();
    const numbers = section.getAllByText(/^TRX-[ab]$/).map((node) => node.textContent);
    expect(numbers).toEqual(['TRX-a', 'TRX-b']);
    expect(section.getByText(/dan 4 lainnya/)).toBeTruthy();
    expect(section.getByText(/Buka riwayat transaksi/)).toBeTruthy();
    expect(board.getByText('Hari ini (1)')).toBeTruthy();
  });

  it('shows no section when nothing is carried over', () => {
    const board = renderBoard([sale()]);
    expect(board.queryByText(/Dari hari sebelumnya/)).toBeNull();
    expect(board.queryByText(/Hari ini/)).toBeNull();
  });
});
