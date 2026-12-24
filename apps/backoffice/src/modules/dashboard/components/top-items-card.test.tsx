import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@digvation/ui', () => ({
  DChartFrame: ({
    title,
    empty,
    children,
  }: {
    title: ReactNode;
    empty?: ReactNode;
    children?: ReactNode;
  }) => (
    <section>
      <h2>{title}</h2>
      {empty ?? children}
    </section>
  ),
  DBarList: ({
    items,
    highlightLabel,
  }: {
    items: Array<{ id: string; label: string }>;
    highlightLabel: string;
  }) => (
    <div>
      <span>{highlightLabel}</span>
      {items.map((item) => (
        <span key={item.id}>{item.label}</span>
      ))}
    </div>
  ),
}));

vi.mock('./dashboard-card-header', () => ({ useSeeAllLink: () => undefined }));

import { TopItemsCard } from './top-items-card';

afterEach(cleanup);

const props = {
  title: 'Layanan terlaris',
  highlightLabel: 'Terlaris',
  formatCompact: (value: number) => `c${value}`,
};

describe('TopItemsCard', () => {
  it('lists the items under the highlight label', () => {
    render(<TopItemsCard {...props} items={[{ id: 'a', label: 'Hair coloring', value: 10 }]} />);
    expect(screen.getByText('Terlaris')).toBeTruthy();
    expect(screen.getByText('Hair coloring')).toBeTruthy();
  });

  it('keeps the list drawn, with no figures, when there are no items', () => {
    render(<TopItemsCard {...props} items={[]} />);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('Tidak ada data')).toBeNull();
  });
});
