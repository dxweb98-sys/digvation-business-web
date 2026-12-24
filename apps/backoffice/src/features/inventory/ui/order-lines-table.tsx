import type { ReactNode } from 'react';

export interface OrderLinesColumn {
  key: string;
  label: string;
  align?: 'right';
}

/** The lines of a purchase order as a plain table: item first, then one cell per column. */
export function OrderLinesTable({
  caption,
  columns,
  rows,
  toolbar,
}: {
  caption: string;
  /** Actions that sit in a strip on top of the table, inside the same card. */
  toolbar?: ReactNode;
  columns: OrderLinesColumn[];
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)]">
      {toolbar ? <div className="flex justify-end p-3">{toolbar}</div> : null}
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-[var(--color-surface-muted)]/60 text-xs text-[var(--color-text-muted)]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-4 py-3 font-medium ${column.align === 'right' ? 'text-right' : 'text-left'}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-border)]">
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, index) => (
                <td
                  key={columns[index]!.key}
                  className={`px-4 py-3 align-middle ${columns[index]!.align === 'right' ? 'text-right tabular-nums' : ''}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
