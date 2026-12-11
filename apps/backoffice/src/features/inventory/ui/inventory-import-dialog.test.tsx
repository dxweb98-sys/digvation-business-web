import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InventoryImportDialog } from './inventory-import-dialog';

const mocks = vi.hoisted(() => ({
  importFile: vi.fn(),
  importTemplate: vi.fn(),
  allowed: new Set<string>(),
}));

vi.mock('./stock-ui', () => ({
  useStockScreen: () => ({
    inventory: { importFile: mocks.importFile, importTemplate: mocks.importTemplate },
    can: (action: string) => mocks.allowed.has(action),
    canReadCost: false,
    locale: 'en',
    locationId: 'loc',
    locations: [{ id: 'loc', name: 'Main' }],
    locationName: () => 'Main',
    copy: (key: string, params?: Record<string, string | number>) =>
      key.replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? name)),
  }),
}));
vi.mock('../../../app/localization/backoffice-localization', () => ({
  useBackofficeLocalization: () => ({ copy: (key: string) => key }),
}));

const result = {
  records: [
    { key: 'ready', rows: [2], status: 'READY', errors: [], warnings: [] },
    {
      key: 'duplicate',
      rows: [3],
      status: 'REJECTED',
      errors: [
        { row: 3, column: 'item_code', code: 'DUPLICATE', message: 'Already has opening balance' },
      ],
      warnings: [],
    },
  ],
  ready: 1,
  rejected: 1,
  imported: 0,
  unknown: 0,
  notProcessed: 0,
};

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InventoryImportDialog onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  mocks.allowed = new Set(['receiveStock']);
  mocks.importFile.mockReset();
  mocks.importTemplate.mockReset();
});
afterEach(cleanup);

describe('inventory spreadsheet import', () => {
  it('offers only permitted kinds, previews rejected rows, and imports ready records', async () => {
    mocks.importFile.mockResolvedValueOnce(result).mockResolvedValueOnce({
      ...result,
      ready: 0,
      imported: 1,
      records: [{ ...result.records[0], status: 'IMPORTED' }, result.records[1]],
    });
    show();
    expect(screen.getByLabelText(/Opening balances/)).toBeTruthy();
    expect(screen.queryByLabelText(/Stock profiles/)).toBeNull();
    expect(screen.getByText('You cannot enter prices without cost permission.')).toBeTruthy();
    const file = new File(['data'], 'opening.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Drop an .xlsx or .csv file here, or click to choose'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check file' }));
    expect((await screen.findAllByText(/Already has opening balance/)).length).toBeGreaterThan(0);
    expect(mocks.importFile).toHaveBeenCalledWith('opening', file, false, 'loc', false);
    fireEvent.click(screen.getByRole('button', { name: 'Import 1 rows' }));
    await waitFor(() =>
      expect(mocks.importFile).toHaveBeenCalledWith('opening', file, true, 'loc', false),
    );
    await screen.findByText(/ready - Imported/);
  });

  it('does not allow an immediate retry when the commit result is unknown', async () => {
    mocks.importFile.mockResolvedValueOnce(result).mockRejectedValueOnce(new Error('network'));
    show();
    fireEvent.change(screen.getByLabelText('Drop an .xlsx or .csv file here, or click to choose'), {
      target: { files: [new File(['data'], 'opening.csv')] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check file' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Import 1 rows' }));
    await screen.findByText('The import result is unknown. Check the records before retrying.');
    expect(
      (screen.getByRole('button', { name: 'Import 1 rows' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('downloads the template in the active language', async () => {
    mocks.importTemplate.mockResolvedValue(new Blob(['template']));
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:template');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickLink = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Download template' }));
    await waitFor(() => expect(mocks.importTemplate).toHaveBeenCalledWith('opening', 'en', 'loc'));
    expect(clickLink).toHaveBeenCalled();
    create.mockRestore();
    revoke.mockRestore();
    clickLink.mockRestore();
  });

  it('warns and asks for confirmation before importing records for another location', async () => {
    mocks.importFile
      .mockResolvedValueOnce({ ...result, locationMismatches: [{ row: 2, code: 'OTHER' }] })
      .mockResolvedValueOnce({ ...result, ready: 0, imported: 1 });
    show();
    const file = new File(['data'], 'opening.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByLabelText('Drop an .xlsx or .csv file here, or click to choose'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check file' }));
    await screen.findByText(/2 \(OTHER\)/);
    fireEvent.click(screen.getByRole('button', { name: 'Import 1 rows' }));
    expect(mocks.importFile).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Import ready records' }));
    await waitFor(() =>
      expect(mocks.importFile).toHaveBeenCalledWith('opening', file, true, 'loc', true),
    );
  });
});
