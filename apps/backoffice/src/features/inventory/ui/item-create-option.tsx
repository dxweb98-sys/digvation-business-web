import { DButton } from '@digvation/ui';
import type { KeyboardEvent } from 'react';

import type { StockRow } from '../api/stock-ledger-api';

/** Opens item creation; `choose` receives the stock rows of the item that was created. */
export type CreateItem = (name: string, choose: (rows: readonly StockRow[]) => void) => void;

/** The row to select for a new item: the item itself, or its only variant. */
export const createdRow = (rows: readonly StockRow[]) =>
  rows.find((row) => !row.catalogVariantId) ?? (rows.length === 1 ? rows[0] : undefined);

/**
 * Around an item autocomplete: Escape closes its list only. Without this the same key also closes the
 * dialog behind it and the draft is lost.
 */
export const keepEscapeInField = {
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === 'Escape') event.stopPropagation();
  },
};

/**
 * Empty-result behaviour of an item autocomplete. With `create`, no match offers creation (click or
 * Enter). DAutocomplete then also reports the typed text to `onChange`, so callers ignore values
 * that are not an item id.
 */
export function itemCreateProps(
  copy: (key: string, values?: Record<string, string>) => string,
  create: ((name: string) => void) | undefined,
) {
  if (!create) return { renderEmpty: () => copy('No matching items') };
  return {
    allowCreate: true,
    onCreateOption: create,
    renderCreateOption: (query: string, select: () => void) => (
      <div className="space-y-2 px-3 py-4 text-center">
        <p className="text-sm text-[var(--color-text-muted)]">{copy('No matching items')}</p>
        <DButton
          variant="outline"
          size="sm"
          className="max-w-full"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            select();
          }}
        >
          <span className="truncate">{copy('Create item “{name}”', { name: query.trim() })}</span>
        </DButton>
      </div>
    ),
  };
}
