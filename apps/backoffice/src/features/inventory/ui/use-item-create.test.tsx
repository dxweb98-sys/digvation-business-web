import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { StockRow } from '../api/stock-ledger-api';
import { DDialog } from '@digvation/ui';
import { emptyLine, DocumentLines, type LineDraft } from './document-lines';
import { useItemCreate } from './use-item-create';

const fakes = vi.hoisted(() => ({
  listStock: vi.fn(),
  listItems: vi.fn(),
  toast: vi.fn(),
  setQueryData: vi.fn(),
  access: { canCreateTrackedProduct: true },
}));

vi.mock('@digvation/ui', async (original) => ({
  ...(await original<object>()),
  useToast: () => ({ showToast: fakes.toast }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ setQueryData: fakes.setQueryData, invalidateQueries: vi.fn() }),
}));
vi.mock('../../../auth/backoffice-auth-context', () => ({ isSessionExpiredError: () => false }));
vi.mock('../../catalog/item-editor/api/use-catalog-item-dialog-access', () => ({
  useCatalogItemDialogAccess: () => ({ ...fakes.access, api: { listItems: fakes.listItems } }),
}));
vi.mock('../../catalog/item-editor/ui/catalog-item-quick-create', () => ({
  CatalogItemQuickCreate: (props: {
    initialName: string;
    onCreated: (item: { id: string }) => void;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={props.initialName}>
      <button onClick={() => props.onCreated({ id: 'new' })}>saved</button>
      <button onClick={props.onClose}>cancel</button>
    </div>
  ),
}));
vi.mock('./stock-page', () => ({ stockKeys: { all: ['s'], list: (id: string) => ['s', id] } }));
vi.mock('./stock-ui', () => ({
  useStockScreen: () => ({
    ledger: { listStock: fakes.listStock },
    money: (value: string) => value,
    locale: 'en',
    copy: (key: string, values?: Record<string, string>) =>
      key.replace(/\{(\w+)\}/g, (_, name: string) => values?.[name] ?? ''),
  }),
}));

const row = (id: string, name: string, variant: string | null = null) =>
  ({
    stockProfileId: 'p-' + id + (variant ?? ''),
    catalogItemId: id,
    catalogVariantId: variant,
    itemName: name,
    variantName: variant,
    quantity: '0',
    baseUnit: 'pcs',
  }) as unknown as StockRow;

function Form() {
  const [items, setItems] = useState([row('old', 'Kopi')]);
  const [lines, setLines] = useState<LineDraft[]>(() => [{ ...emptyLine(), quantity: '7' }]);
  const itemCreate = useItemCreate('loc', items);
  fakes.setQueryData.mockImplementation((_key, value: { items: StockRow[] }) =>
    setItems(value.items),
  );
  return (
    <>
      <DocumentLines
        lines={lines}
        items={items}
        profiles={new Map()}
        priced
        onChange={setLines}
        onCreate={itemCreate.create}
      />
      <output>
        {lines.length}:{lines[0]!.catalogItemId ?? '-'}:{lines[0]!.stockProfileId ?? '-'}:
        {lines[0]!.quantity}
      </output>
      {itemCreate.dialog}
    </>
  );
}

const search = async (text: string) => {
  fireEvent.click(screen.getByRole('combobox'));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: text } });
};
const create = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Create item/ }));
  });
const state = () => document.querySelector('output')!.textContent;

beforeEach(() => {
  fakes.access.canCreateTrackedProduct = true;
  fakes.listItems.mockReset().mockResolvedValue({ items: [], total: 0 });
  fakes.listStock.mockReset().mockResolvedValue({ items: [row('old', 'Kopi'), row('new', 'Teh')] });
  fakes.toast.mockReset();
});
afterEach(cleanup);

it('creates from an empty search, reads the stock again and selects it on the same row', async () => {
  render(<Form />);
  await search('Teh');
  await create();
  expect(screen.getByRole('dialog', { name: 'Teh' })).toBeTruthy();
  expect(state()).toBe('1:-:-:7');
  await act(async () => {
    fireEvent.click(screen.getByText('saved'));
  });
  expect(fakes.listStock).toHaveBeenCalledWith('loc');
  expect(state()).toBe('1:new:p-new:7');
});

it('keeps the draft on cancel', async () => {
  render(<Form />);
  await search('Teh');
  await create();
  fireEvent.click(screen.getByText('cancel'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(state()).toBe('1:-:-:7');
  expect(fakes.listStock).not.toHaveBeenCalled();
});

it('opens from the keyboard without writing the typed text into the line', async () => {
  render(<Form />);
  await search('Teh');
  await act(async () => {
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
  });
  expect(screen.getByRole('dialog', { name: 'Teh' })).toBeTruthy();
  expect(state()).toBe('1:-:-:7');
});

it('asks before creating a name Catalog already holds, and creates only when confirmed', async () => {
  fakes.listItems.mockResolvedValue({ items: [{ id: 'u', name: 'teh' }], total: 1 });
  render(<Form />);
  await search('Teh');
  await create();
  expect(screen.getByText('An item with this name already exists')).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Teh' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create another item' }));
  expect(screen.getByRole('dialog', { name: 'Teh' })).toBeTruthy();
  expect(state()).toBe('1:-:-:7');
});

it('finds the same name beyond the first search page', async () => {
  fakes.listItems.mockImplementation(async ({ offset }: { offset: number }) => ({
    items:
      offset === 100
        ? [{ id: 'u', name: 'Teh' }]
        : Array.from({ length: 100 }, (_, i) => ({ id: String(i), name: 'Teh ' + i })),
    total: 101,
  }));
  render(<Form />);
  await search('Teh');
  await create();
  expect(fakes.listItems).toHaveBeenCalledTimes(2);
  expect(screen.getByText('An item with this name already exists')).toBeTruthy();
});

it('opens nothing when Catalog cannot be checked', async () => {
  fakes.listItems.mockRejectedValue(new Error('down'));
  render(<Form />);
  await search('Teh');
  await create();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(fakes.toast).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Catalog could not be checked. Try again.' }),
  );
});

it('offers no creation without permission', async () => {
  fakes.access.canCreateTrackedProduct = false;
  render(<Form />);
  await search('Teh');
  expect(screen.queryByRole('button', { name: /Create item/ })).toBeNull();
  expect(screen.getByText('No matching items')).toBeTruthy();
});

it.each([
  [['S'], '1:new:p-newS:7'],
  [['S', 'M'], '1:new:-:7'],
])('selects the only variant and leaves several to the user (%s)', async (variants, expected) => {
  fakes.listStock.mockResolvedValue({
    items: [row('old', 'Kopi'), ...variants.map((variant) => row('new', 'Teh', variant))],
  });
  render(<Form />);
  await search('Teh');
  await create();
  await act(async () => {
    fireEvent.click(screen.getByText('saved'));
  });
  expect(state()).toBe(expected);
});

it('closes only the item list on Escape, not the form around it', async () => {
  const onClose = vi.fn();
  render(
    <DDialog open onClose={onClose} title="Order">
      <Form />
    </DDialog>,
  );
  await search('Teh');
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
});
