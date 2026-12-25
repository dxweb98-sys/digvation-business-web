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
  DDonutChart: ({
    segments,
    total,
  }: {
    segments: Array<{ id: string; label: string; valueLabel?: string }>;
    total?: { label: string; value: number | string; format?(value: number): string };
  }) => (
    <div data-testid="donut">
      <span>{`${total?.label} ${typeof total?.value === 'number' ? total.format?.(total.value) : total?.value}`}</span>
      {segments.map((segment) => (
        <span key={segment.id}>{`${segment.label} ${segment.valueLabel}`}</span>
      ))}
    </div>
  ),
}));

vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (value: string) => value }),
}));

vi.mock('../dashboard-i18n', () => ({
  useDashboardI18n: () => ({ text: (key: string) => (key === 'total' ? 'Total' : key) }),
}));

vi.mock('./dashboard-card-header', () => ({ useSeeAllLink: () => undefined }));

import { PaymentMixCard } from './payment-mix-card';

afterEach(cleanup);

const props = {
  title: 'Komposisi pembayaran',
  formatValue: (value: number) => `Rp ${value}`,
  formatCompact: (value: number) => `c${value}`,
};

describe('PaymentMixCard', () => {
  it('draws every payment method largest first with the total in the ring', () => {
    render(
      <PaymentMixCard
        {...props}
        points={[
          { label: 'Transfer bank', value: '15400.0000' },
          { label: 'Tunai', value: '84600.0000' },
        ]}
      />,
    );

    const spans = Array.from(screen.getByTestId('donut').querySelectorAll('span')).map(
      (span) => span.textContent,
    );
    expect(spans).toEqual(['Total c100000', 'Tunai c84600', 'Transfer bank c15400']);
  });

  it('keeps the ring drawn, with no figures, when nothing was paid', () => {
    render(<PaymentMixCard {...props} points={[]} />);
    expect(screen.getByTestId('donut').textContent).toContain('Total -');
  });
});
