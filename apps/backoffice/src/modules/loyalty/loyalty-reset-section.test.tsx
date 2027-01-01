import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../features/financial-accounts/ui/financial-accounts-test-harness';
import type { LoyaltyApi, LoyaltyResetSchedule } from './loyalty-api';
import { LoyaltyResetSection } from './loyalty-reset-section';

vi.mock('../../auth/backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ status: 'authenticated', session: null }),
  isSessionExpiredError: () => false,
}));

afterEach(cleanup);

const never: LoyaltyResetSchedule = {
  resetIntervalMonths: null,
  firstResetDate: null,
  resetTime: null,
  nextResetDate: null,
  businessTimezone: 'Asia/Jakarta',
  resetEligible: true,
  changesAllowed: true,
  revision: 0,
};
const yearly: LoyaltyResetSchedule = {
  ...never,
  resetIntervalMonths: 12,
  firstResetDate: '2028-01-01',
  resetTime: '14:30',
  nextResetDate: '2028-01-01',
  revision: 1,
};

function renderSection(schedule: LoyaltyResetSchedule) {
  const api = {
    getResetSchedule: vi.fn().mockResolvedValue(schedule),
    listResetScheduleHistory: vi.fn().mockResolvedValue([]),
    updateResetSchedule: vi.fn().mockResolvedValue(schedule),
    listResetRuns: vi.fn().mockResolvedValue([]),
    previewReset: vi.fn().mockResolvedValue({
      timezone: 'Asia/Jakarta',
      pastDue: true,
      cutoffs: [{ cutoffDate: '2027-01-01', resetTime: '00:00', cutoffAt: '2026-12-31T17:00:00Z' }],
      affectedMemberCount: 2,
      totalExpiredPoints: '170.0000',
      remainingPoints: '40.0000',
      fingerprint: 'f1',
      expiresAt: '2027-01-01T01:00:00Z',
    }),
    runReset: vi.fn().mockResolvedValue([]),
  };
  renderWithProviders(<LoyaltyResetSection api={api as unknown as LoyaltyApi} />);
  return api;
}

const openDialog = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Ubah jadwal' }));
  return within(await screen.findByRole('dialog', { name: 'Reset poin berkala' }));
};

describe('Loyalty point reset schedule', () => {
  it('shows Never and says that the reset runs by itself', async () => {
    renderSection(never);

    expect(await screen.findByText('Tidak pernah')).toBeTruthy();
    expect(screen.getByText(/Reset berjalan otomatis/)).toBeTruthy();
  });

  it('shows the interval and the next reset date', async () => {
    renderSection(yearly);

    expect(await screen.findByText('Setiap 12 bulan')).toBeTruthy();
    expect(screen.getByText('Reset berikutnya')).toBeTruthy();
    expect(screen.getByText('14.30 Asia/Jakarta')).toBeTruthy();
  });

  it('offers no change to a business the reset is not available for', async () => {
    renderSection({ ...never, resetEligible: false });

    expect(await screen.findByText('Reset poin belum tersedia untuk bisnis ini.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ubah jadwal' })).toBeNull();
  });

  it('shows a configured schedule read-only while changes are not allowed', async () => {
    renderSection({ ...yearly, changesAllowed: false });

    expect(await screen.findByText('Setiap 12 bulan')).toBeTruthy();
    expect(screen.getByText('14.30 Asia/Jakarta')).toBeTruthy();
    expect(screen.getByText(/Jadwal belum bisa diubah/)).toBeTruthy();
    expect(screen.queryByText(/Reset berjalan otomatis/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ubah jadwal' })).toBeNull();
  });

  it('shows the impact before saving and saves exactly what was reviewed', async () => {
    const api = renderSection(yearly);
    const dialog = await openDialog();

    expect(dialog.queryByRole('button', { name: 'Simpan' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Tinjau dampak' }));
    expect(await dialog.findByText('170')).toBeTruthy();
    const save = dialog.getByRole('button', { name: 'Simpan' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(save);

    await waitFor(() =>
      expect(api.updateResetSchedule).toHaveBeenCalledWith({
        expectedRevision: 1,
        resetIntervalMonths: 12,
        firstResetDate: '2028-01-01',
        resetTime: '14:30',
        previewFingerprint: 'f1',
        previewExpiresAt: '2027-01-01T01:00:00Z',
        confirmPastCutoff: true,
      }),
    );
  });

  it('offers the Owner to run an overdue reset after acknowledging it', async () => {
    const api = renderSection({ ...yearly, ownerActionAllowed: true });

    fireEvent.click(await screen.findByRole('button', { name: 'Jalankan reset sekarang' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Jalankan reset sekarang' }));
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(dialog.getByRole('button', { name: 'Jalankan reset' }));

    await waitFor(() =>
      expect(api.runReset).toHaveBeenCalledWith({
        idempotencyKey: expect.any(String),
        previewFingerprint: 'f1',
        expiresAt: '2027-01-01T01:00:00Z',
        acknowledged: true,
      }),
    );
  });

  it('hides run-now from anyone who is not the Owner', async () => {
    renderSection(yearly);

    await screen.findByText('Setiap 12 bulan');
    expect(screen.queryByRole('button', { name: 'Jalankan reset sekarang' })).toBeNull();
  });
});
