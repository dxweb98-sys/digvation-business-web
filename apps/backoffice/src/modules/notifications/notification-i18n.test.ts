import { describe, expect, it } from 'vitest';

import type { BusinessNotification } from './notification-api';
import { notificationContext, notificationTitle, safeNotificationPath } from './notification-i18n';

const base: BusinessNotification = {
  id: 'notification-1',
  category: 'TRANSACTION',
  type: 'SALE_UNFINISHED_PAID_OVERDUE',
  severity: 'WARNING',
  displayData: {},
  resourceType: 'SALE',
  resourceId: 'sale-1',
  sellingLocationId: 'location-1',
  actionPath: '/transactions',
  createdAt: '2026-12-04T01:00:00.000Z',
  readAt: null,
};
const money = (amount: string, currency: string) => `${currency} ${amount}`;

describe('Backoffice notifications for unfinished Sales', () => {
  it('describes a paid Sale left unfinished and links to transactions', () => {
    const overdue = {
      ...base,
      displayData: {
        saleNumber: 'TRX-20261126-000004',
        businessDate: '2026-11-26',
        ageDays: 8,
        paymentState: 'PAID',
      },
    };
    expect(notificationTitle('id', overdue)).toBe('Transaksi dibayar belum diselesaikan');
    expect(notificationContext('id', overdue, money)).toBe(
      'Transaksi TRX-20261126-000004 sudah dibayar tetapi belum diselesaikan selama 8 hari.',
    );
    expect(safeNotificationPath(overdue.actionPath)).toBe('/transactions');
  });

  it('summarizes Sales voided automatically, with the location when Runtime names it', () => {
    const summary: BusinessNotification = {
      ...base,
      type: 'SALE_AUTO_VOIDED_SUMMARY',
      severity: 'INFO',
      resourceType: null,
      resourceId: null,
      displayData: { count: 3, businessDate: '2026-12-04' },
    };
    expect(notificationTitle('id', summary)).toBe('Transaksi dibatalkan otomatis');
    expect(notificationContext('id', summary, money)).toBe(
      '3 transaksi belum dibayar dibatalkan otomatis.',
    );
    expect(
      notificationContext(
        'id',
        { ...summary, displayData: { ...summary.displayData, sellingLocationName: 'Kemang' } },
        money,
      ),
    ).toBe('3 transaksi belum dibayar dibatalkan otomatis di Kemang.');
  });
});

it('formats an inventory alert with its variant and the permitted Inventory path', () => {
  const alert: BusinessNotification = {
    ...base,
    category: 'INVENTORY',
    type: 'STOCK_LOW',
    actionPath: '/inventory',
    displayData: { itemName: 'Warna', variantName: 'Merah', locationName: 'Kemang', quantity: '2', unit: 'g' },
  };
  expect(notificationContext('id', alert, money)).toContain('Warna · Merah di Kemang');
  expect(safeNotificationPath(alert.actionPath)).toBe('/inventory/stock');
  expect(safeNotificationPath('/inventory/stock?redirect=https://example.com')).toBeNull();
});
