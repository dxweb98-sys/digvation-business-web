import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PerformerShares } from './transaction-items-section';
import { renderWithProviders } from './transaction-history-test-harness';

vi.mock('../../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ session: { access: { permissions: [] } } }),
  isSessionExpiredError: () => false,
}));

const share = (name: string, percent: number) => ({ name, percent }) as never;
const many = [share('Dewi Lestari', 30), share('Citra Ayu', 40), share('Rina Kartika', 30)];

afterEach(cleanup);

describe('PerformerShares', () => {
  it('lists two performers inline', () => {
    renderWithProviders(<PerformerShares shares={[share('Citra Ayu', 60), share('Dewi', 40)]} />);
    expect(screen.getByText(/Citra Ayu/)).toBeTruthy();
    expect(screen.getByText(/Dewi/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names the biggest share and opens the rest from a badge', async () => {
    renderWithProviders(<PerformerShares shares={many} />);
    expect(screen.getByText('Citra Ayu')).toBeTruthy();
    expect(screen.queryByText('Rina Kartika')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText('Rina Kartika')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('is plain text in the folded summary', () => {
    renderWithProviders(<PerformerShares shares={many} summary />);
    expect(screen.getByText(/\+2/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
