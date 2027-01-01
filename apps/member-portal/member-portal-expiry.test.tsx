import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PointRow } from './member-portal-views';

afterEach(cleanup);

describe('expired points in the member history', () => {
  it('names the expiry, its amount and when it took effect', () => {
    render(
      <ul>
        <PointRow
          entry={{
            id: 'e',
            type: 'POINT_EXPIRY',
            pointsDelta: '-100.5000',
            balanceAfter: '20.0000',
            reference: null,
            createdAt: '2027-01-01T03:00:00.000Z',
            effectiveAt: '2026-12-31T17:00:00.000Z',
            effectiveTimezone: 'Asia/Jakarta',
          }}
        />
      </ul>,
    );
    const row = screen.getByRole('listitem').textContent;
    expect(row).toContain('Poin hangus');
    expect(row).toContain('-100,5');
    expect(row).toContain('Berlaku 1 Jan 2027, 00.00 (Asia/Jakarta)');
  });
});

describe('a manual adjustment in the member history', () => {
  it('is named in Indonesian and claims no transaction', () => {
    render(
      <ul>
        <PointRow
          entry={{
            id: 'm',
            type: 'MANUAL_ADJUSTMENT',
            pointsDelta: '-30.0000',
            balanceAfter: '90.0000',
            reference: null,
            createdAt: '2027-01-01T01:00:00.000Z',
          }}
        />
      </ul>,
    );
    const row = screen.getByRole('listitem').textContent;
    expect(row).toContain('Penyesuaian poin');
    expect(row).not.toContain('MANUAL_ADJUSTMENT');
    expect(row).not.toContain('Transaksi');
  });
});
