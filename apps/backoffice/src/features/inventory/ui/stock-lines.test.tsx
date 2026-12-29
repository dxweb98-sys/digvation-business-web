import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { StockRow } from '../api/stock-ledger-api';
import type { StockProfile } from '../api/inventory-api';
import { emptyLine, linesComplete, type LineDraft } from './document-lines';
import { StockLines } from './stock-lines';

vi.mock('./stock-ui', () => ({
  useStockScreen: () => ({
    locale: 'id',
    money: (v: string) => 'Rp' + v,
    copy: (k: string, v: Record<string, string> = {}) =>
      k.replace(/\{(\w+)\}/g, (_, name: string) => v[name] ?? ''),
  }),
}));
const items = ['a', 'b'].map(
  (id) =>
    ({
      stockProfileId: id,
      catalogItemId: id,
      itemName: 'Item ' + id,
      quantity: '5',
      baseUnit: 'pcs',
    }) as StockRow,
);
const profiles = new Map(
  items.map((r) => [
    r.stockProfileId,
    { measureType: 'COUNT', baseUnit: 'pcs', units: [] } as unknown as StockProfile,
  ]),
);
function Editor({ priced = true, opening = true }: { opening?: boolean; priced?: boolean }) {
  const [lines, setLines] = useState<LineDraft[]>(() => [
    {
      ...emptyLine(),
      catalogItemId: 'a',
      stockProfileId: 'a',
      quantity: '2',
      price: '5000',
      confirmed: true,
    },
  ]);
  const [draft, setDraft] = useState<LineDraft | null>(null);
  return (
    <>
      <StockLines
        {...{ lines, items, profiles, priced, draft, setDraft }}
        opening={opening}
        loading={false}
        failed={false}
        onChange={setLines}
      />
      <button disabled={!!draft || !linesComplete(lines, priced)}>Post</button>
      <output>{lines.map((l) => l.key).join(',')}</output>
    </>
  );
}
afterEach(cleanup);
const totalBox = () => screen.getByText('Total of filled rows').parentElement!.parentElement!;
const click = (name: string) => fireEvent.click(screen.getAllByRole('button', { name })[0]!);
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
it.each([true, false])('separates stock details from subtotal for opening=%s', (opening) => {
  render(<Editor opening={opening} />);
  click('Edit item');
  expect(screen.getByText('2 pcs × Rp5000')).toBeTruthy();
  click('Calculation details');
  expect(screen.getByText(opening ? 'Opening stock quantity' : 'Quantity received')).toBeTruthy();
  expect(screen.getByText('2 pcs × 1 pcs')).toBeTruthy();
  expect(screen.getByText('Rp10000 ÷ 2 pcs')).toBeTruthy();
  expect(screen.getByText('Rp5000/pcs')).toBeTruthy();
  click('Calculation details');
  expect(screen.getByText('2 pcs × Rp5000')).toBeTruthy();
});

it('restores opening totals on cancel and replaces the same line only on save', () => {
  render(<Editor />);
  expect(document.querySelector('[data-ds-component="data-table"]')).toBeTruthy();
  const key = document.querySelector('output')!.textContent;
  click('Edit item');
  expect(totalBox().textContent).toContain('Rp0');
  expect(screen.getByText('Post')).toHaveProperty('disabled', true);
  fill('Quantity', '4');
  click('Cancel');
  expect(totalBox().textContent).toContain('Rp10000');
  click('Edit item');
  fill('Quantity', '4');
  click('Save changes');
  expect(totalBox().textContent).toContain('Rp20000');
  expect(document.querySelector('output')!.textContent).toBe(key);
  expect(screen.getByText('Post')).toHaveProperty('disabled', false);
});
it('keeps receipt content during exit and starts the next item with a clean draft', () => {
  render(<Editor opening={false} />);
  click('Add item');
  expect(screen.getByText('Select an item to see its SKU and variant.')).toBeTruthy();
  expect(screen.getByText('Select a unit')).toBeTruthy();
  const details = screen.getByRole('button', { name: 'Calculation details' });
  expect(details.closest('[data-accordion-variant="separated"]')).toBeTruthy();
  expect(details).toHaveProperty('disabled', true);
  expect(details.getAttribute('aria-expanded')).toBe('false');
  fill('Quantity', '7');
  click('Cancel');
  expect(screen.getByLabelText('Quantity')).toHaveProperty('value', '7');
  expect(screen.getByText('Post')).toHaveProperty('disabled', false);
  click('Add item');
  expect(screen.getByLabelText('Quantity')).toHaveProperty('value', '');
});

it('preserves invalid input and keeps restricted amounts out of both dialogs', () => {
  render(<Editor priced={false} />);
  click('Add item');
  fill('Quantity', '7');
  click('Add this item');
  expect(screen.getByLabelText('Quantity')).toHaveProperty('value', '7');
  expect(screen.getByText('Choose an item.')).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/Rp|Subtotal|Opening unit cost/);
});
it('appends once, resets the draft and prevents submitting it again', () => {
  render(<Editor />);
  click('Add item');
  fireEvent.focus(screen.getByLabelText('Item'));
  fireEvent.click(screen.getByText('Item b'));
  fill('Quantity', '3');
  for (const amount of ['5000', '125000', '1500000', '12500000', '125000000']) {
    fill('Opening cost per pcs', amount);
    expect(screen.getByText('Rp' + Number(amount) * 3)).toBeTruthy();
  }
  click('Add and continue');
  expect(screen.getByLabelText('Quantity')).toHaveProperty('value', '');
  click('Add and continue');
  expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
  expect(totalBox().textContent).toContain('Rp375010000');
});

it('adds an unpriced line and restores focusable actions without a second append', () => {
  render(<Editor priced={false} />);
  click('Add item');
  const details = screen.getByRole('button', { name: 'Calculation details' });
  expect(details).toHaveProperty('disabled', true);
  expect(details.getAttribute('aria-expanded')).toBe('false');
  fireEvent.focus(screen.getByLabelText('Item'));
  fireEvent.click(screen.getByText('Item b'));
  fill('Quantity', '1.25');
  click('Add this item');
  expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
  expect(screen.getByText('Post')).toHaveProperty('disabled', false);
  expect(screen.queryByText('Subtotal')).toBeNull();
});
