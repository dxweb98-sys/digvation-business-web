import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../dashboard-i18n', () => ({
  useDashboardI18n: () => ({ locale: 'id', text: () => 'Lihat semua' }),
}));

import { DashboardCardHeader } from './dashboard-card-header';

function renderHeader(props: { actionHref?: string; subtitle?: string }) {
  return render(
    <MemoryRouter>
      <DashboardCardHeader title="Transaksi terakhir" {...props} />
    </MemoryRouter>,
  );
}

describe('DashboardCardHeader', () => {
  afterEach(cleanup);

  it('shows the title and subtitle without a leading icon tile', () => {
    const { container } = renderHeader({ subtitle: 'Terbaru' });

    expect(screen.getByRole('heading', { name: 'Transaksi terakhir' })).toBeTruthy();
    expect(screen.getByText('Terbaru')).toBeTruthy();
    expect(container.querySelector('svg')).toBeNull();
  });

  it('links "Lihat semua" to the report when the user can open it', () => {
    renderHeader({ actionHref: '/reports/transactions' });

    expect(screen.getByRole('link', { name: 'Lihat semua' }).getAttribute('href')).toBe(
      '/reports/transactions',
    );
  });

  it('hides the action when there is no report to open', () => {
    renderHeader({});

    expect(screen.queryByRole('link')).toBeNull();
  });
});
