import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DocumentLines, emptyLine, linesComplete, type LineDraft } from './document-lines';

vi.mock('./stock-ui', () => ({
  useStockScreen: () => ({
    copy: (key: string, values?: Record<string, string>) =>
      key.replace(/\{(\w+)\}/g, (_, name: string) => values?.[name] ?? ''),
    money: (value: string) => value,
    locale: 'en',
  }),
}));

function Editor({ priced = true }) {
  const [lines, setLines] = useState<LineDraft[]>(() => [
    { ...emptyLine(), stockProfileId: 'a', quantity: '2', price: '10', confirmed: true },
    { ...emptyLine(), stockProfileId: 'b', quantity: '3', price: priced ? '5' : '' },
  ]);
  return (
    <>
      <DocumentLines
        lines={lines}
        items={[]}
        profiles={new Map()}
        priced={priced}
        onChange={setLines}
      />
      <button disabled={!linesComplete(lines, priced)}>Save</button>
    </>
  );
}

describe('Stock document confirmation', () => {
  afterEach(cleanup);

  it('excludes valid drafts and edited rows until confirmed or restored', () => {
    render(<Editor />);
    const save = screen.getByText('Save');
    expect(save).toHaveProperty('disabled', true);
    expect(screen.getByText('Total of filled rows 20')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Confirm item'));
    expect(save).toHaveProperty('disabled', false);
    expect(screen.getByText('Total of filled rows 35')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Edit item')[0]!);
    expect(save).toHaveProperty('disabled', true);
    expect(screen.getByText('Total of filled rows 15')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '4' } });
    expect(screen.getByText('Total of filled rows 15')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Cancel'));
    expect(save).toHaveProperty('disabled', false);
    expect(screen.getByText('Total of filled rows 35')).toBeTruthy();
    fireEvent.click(screen.getByText('Add item'));
    expect(save).toHaveProperty('disabled', true);
    expect(screen.getByLabelText('Confirm item')).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByLabelText('Cancel'));
    expect(save).toHaveProperty('disabled', false);
  });

  it('recalculates on confirmation and removal and blocks an empty document', () => {
    render(<Editor />);
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '4' } });
    fireEvent.click(screen.getByLabelText('Confirm item'));
    expect(screen.getByText('Total of filled rows 40')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Remove item')[0]!);
    expect(screen.getByText('Total of filled rows 20')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Remove item'));
    expect(screen.getByText('Total of filled rows 0')).toBeTruthy();
    expect(screen.getByText('Save')).toHaveProperty('disabled', true);
    expect(linesComplete([], true)).toBe(false);
  });

  it('requires confirmation without requiring or displaying prices for unpriced rows', () => {
    render(<Editor priced={false} />);
    expect(screen.queryByText(/Total of filled rows/)).toBeNull();
    expect(screen.queryByLabelText('Price per unit')).toBeNull();
    expect(screen.getByText('Save')).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByLabelText('Confirm item'));
    expect(screen.getByText('Save')).toHaveProperty('disabled', false);
  });
});
