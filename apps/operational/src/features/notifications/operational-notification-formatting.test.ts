import { describe, expect, it } from 'vitest';

import {
  notificationContext,
  notificationSeverityLabel,
  notificationTitle,
} from './operational-notification-bell';

const notification = {
  id: 'notification-1',
  category: 'FINANCE' as const,
  type: 'EXPENSE_APPROVED' as const,
  severity: 'WARNING' as const,
  displayData: {
    amount: '125000.00',
    currency: 'IDR',
    sellingLocationName: 'Kemang',
  },
  resourceType: 'expense',
  resourceId: 'expense-1',
  sellingLocationId: 'location-1',
  actionPath: '/expenses',
  createdAt: '2026-10-18T05:00:00.000Z',
  readAt: null,
};

describe('Operational notification formatting', () => {
  it('renders localized title, contextual IDR amount, and severity instead of notification enums', () => {
    expect(notificationTitle('id-ID', notification)).toBe('Pengeluaran disetujui');
    expect(
      notificationContext('id-ID', notification, (amount, currency) => `${currency} ${amount}`),
    ).toBe('IDR 125000.00 di Kemang telah disetujui.');
    expect(notificationSeverityLabel('id-ID', notification.severity)).toBe('Perlu perhatian');
  });
});

describe('Operational notification formatting for unfinished Sales', () => {
  const money = (amount: string, currency: string) => `${currency} ${amount}`;

  it('describes a paid Sale left unfinished', () => {
    const overdue = {
      ...notification,
      category: 'TRANSACTION' as const,
      type: 'SALE_UNFINISHED_PAID_OVERDUE' as const,
      displayData: {
        saleNumber: 'TRX-20261126-000004',
        businessDate: '2026-11-26',
        ageDays: 8,
        paymentState: 'PAID',
      },
      actionPath: '/transactions',
    };
    expect(notificationTitle('id-ID', overdue)).toBe('Transaksi dibayar belum diselesaikan');
    expect(notificationContext('id-ID', overdue, money)).toBe(
      'Transaksi TRX-20261126-000004 sudah dibayar tetapi belum diselesaikan selama 8 hari.',
    );
  });

  it('summarizes Sales voided automatically', () => {
    const summary = {
      ...notification,
      category: 'TRANSACTION' as const,
      type: 'SALE_AUTO_VOIDED_SUMMARY' as const,
      displayData: { count: 3, businessDate: '2026-12-04', sellingLocationName: 'Kemang' },
      actionPath: '/transactions',
    };
    expect(notificationTitle('id-ID', summary)).toBe('Transaksi dibatalkan otomatis');
    expect(notificationContext('id-ID', summary, money)).toBe(
      '3 transaksi belum dibayar dibatalkan otomatis di Kemang.',
    );
    // Runtime currently sends no location name: the sentence stays whole without it.
    expect(notificationContext('id-ID', { ...summary, displayData: { count: 3 } }, money)).toBe(
      '3 transaksi belum dibayar dibatalkan otomatis.',
    );
  });
});

describe('Inventory stock alert formatting', () => {
  it('shows stock, item and location without exposing enums or navigating to an unavailable module', () => {
    const low = {
      ...notification,
      category: 'INVENTORY' as const,
      type: 'STOCK_LOW' as const,
      displayData: {
        itemName: 'Warna',
        variantName: 'Merah',
        locationName: 'Kemang',
        quantity: '2.0000',
        unit: 'g',
      },
    };
    expect(notificationTitle('id-ID', low)).toBe('Stok menipis');
    expect(notificationContext('id-ID', low, () => '')).toContain('Warna · Merah di Kemang');
    expect(notificationTitle('en-US', { ...low, type: 'STOCK_NEGATIVE' })).toBe('Stock below zero');
  });
});
