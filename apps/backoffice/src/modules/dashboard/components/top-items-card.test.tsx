import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@digvation/ui', () => ({
  DCard: ({ children }: { children: ReactNode }) => <section>{children}</section>,
  DBarList: ({
    items,
    highlightLabel,
    empty,
  }: {
    items: Array<{ id: string; label: string }>;
    highlightLabel: string;
    empty: ReactNode;
  }) => (
    <div>
      <span>{highlightLabel}</span>
      {items.length ? items.map((item) => <span key={item.id}>{item.label}</span>) : empty}
    </div>
  ),
}));

vi.mock('./dashboard-card-header', () => ({
  DashboardCardHeader: ({ title }: { title: string }) => <h2>{title}</h2>,
}));

import { TopItemsCard } from './top-items-card';

afterEach(cleanup);

const props = {
  title: 'Layanan terlaris',
  emptyMessage: 'Tidak ada data',
  highlightLabel: 'Terlaris',
  formatCompact: (value: number) => `c${value}`,
};

describe('TopItemsCard', () => {
  it('lists the items under the highlight label', () => {
    render(<TopItemsCard {...props} items={[{ id: 'a', label: 'Hair coloring', value: 10 }]} />);
    expect(screen.getByText('Terlaris')).toBeTruthy();
    expect(screen.getByText('Hair coloring')).toBeTruthy();
  });

  it('shows the empty message without items', () => {
    render(<TopItemsCard {...props} items={[]} />);
    expect(screen.getByText('Tidak ada data')).toBeTruthy();
  });
});
