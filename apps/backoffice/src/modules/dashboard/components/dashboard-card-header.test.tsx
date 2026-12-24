import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../dashboard-i18n', () => ({
  useDashboardI18n: () => ({ locale: 'id', text: () => 'Lihat semua' }),
}));

import { useSeeAllLink } from './dashboard-card-header';

function Harness({ href }: { href?: string }) {
  return <div>{useSeeAllLink(href)}</div>;
}

function renderLink(href?: string) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Harness {...(href ? { href } : {})} />} />
        <Route path="/reports/transactions" element={<p>Laporan transaksi</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('useSeeAllLink', () => {
  afterEach(cleanup);

  it('opens the report when the user can open it', () => {
    renderLink('/reports/transactions');

    fireEvent.click(screen.getByRole('button', { name: 'Lihat semua' }));

    expect(screen.getByText('Laporan transaksi')).toBeTruthy();
  });

  it('shows nothing when there is no report to open', () => {
    renderLink();

    expect(screen.queryByRole('button')).toBeNull();
  });
});
