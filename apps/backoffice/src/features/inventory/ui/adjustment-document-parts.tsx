import {
  DBadge,
  DDataTable,
  DInfoNote,
  type InfoNoteVariant,
  type TableColumn,
} from '@digvation/ui';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, MapPin } from 'lucide-react';
import { useSyncExternalStore, type ReactNode } from 'react';

import { RecordInfoTile } from '../../../shared/ui/record-dialog';
import type { StockDocument, StockDocumentLine } from '../api/stock-ledger-api';
import { quantityText } from '../model/stock-quantity';
import { useReasonText } from './adjustment-items';
import { documentKeys } from './stock-document-dialogs';
import { stockKeys } from './stock-page';
import { DocStatus, useStockScreen } from './stock-ui';

export function adjustmentStatus(doc: Pick<StockDocument, 'status' | 'confirmationState'>) {
  if (doc.status === 'POSTED') return 'SAVED';
  return doc.confirmationState === 'READY' ? 'READY' : doc.status;
}

export const reviewKey = (id: string) => [...documentKeys.all, 'review', id] as const;

export function useRefreshStock() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: documentKeys.all }),
      queryClient.invalidateQueries({ queryKey: stockKeys.all }),
    ]);
}

/** The approved dialog width. */
export const WIDE_DIALOG = 'max-w-[640px] sm:max-w-[640px]';

const NOTICE_TONE: Partial<Record<InfoNoteVariant, string>> = {
  info: 'bg-[color-mix(in_srgb,var(--color-brand)_7%,transparent)] [&_*]:text-[color-mix(in_srgb,var(--color-brand)_70%,black)]!',
  warning:
    'bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] [&_*]:text-[color-mix(in_srgb,var(--color-warning)_55%,black)]!',
  danger:
    'bg-[color-mix(in_srgb,var(--color-danger)_7%,transparent)] [&_*]:text-[color-mix(in_srgb,var(--color-danger)_75%,black)]!',
};

/** The flat tinted note of the approved boards: no icon, no outline. */
export function Notice({
  variant,
  title,
  children,
}: {
  variant: 'info' | 'warning' | 'danger';
  title?: string;
  children?: ReactNode;
}) {
  return (
    <DInfoNote
      variant={variant}
      {...(title ? { title } : {})}
      className={`rounded-xl border-0 p-4 [&>div:first-child]:hidden! [&_p]:text-sm [&>div>p]:text-sm! ${NOTICE_TONE[variant]}`}
    >
      {children}
    </DInfoNote>
  );
}

/**
 * Why an adjustment cannot be confirmed yet and what resolves it, worded by what the reader
 * may do: record stock with a cost price, only confirm, or only look.
 */
export function CostPriceNotice({
  names,
  openingDocuments = [],
  others = false,
  saved = false,
}: {
  names: string;
  /** Opening balances of these items that still wait for their price. */
  openingDocuments?: readonly string[];
  /** Other items lack a cost price and have no waiting opening balance. */
  others?: boolean;
  /** The draft was just saved. */
  saved?: boolean;
}) {
  const { copy, can } = useStockScreen();
  const mayAdjust = can('adjustStock');
  const title = copy('Cost price of {name} is not available yet.', { name: names });
  const [action, outcome] = !mayAdjust
    ? [
        copy(
          'Ask someone with the permission to record the opening balance or a goods receipt with a cost price.',
        ),
        copy(
          'Stock has not changed. Someone with the permission still has to confirm this adjustment.',
        ),
      ]
    : can('receiveStock')
      ? [
          copy(
            'Record the opening balance or a goods receipt with a cost price for that item, then review this adjustment again.',
          ),
          copy('Stock has not changed. This adjustment still needs to be confirmed.'),
        ]
      : [
          copy(
            'Ask someone with the permission to record the opening balance or a goods receipt with a cost price.',
          ),
          copy(
            'Stock has not changed. Review and confirm this adjustment once the cost price is available.',
          ),
        ];
  return (
    <Notice
      variant={saved ? 'info' : 'warning'}
      title={saved ? `${copy('Changes saved.')} ${title}` : title}
    >
      {openingDocuments.length ? (
        <p>
          {copy(
            'Opening balance {number} is still waiting for a price. After it is posted, review the adjusted quantity again.',
            { number: openingDocuments.join(', ') },
          )}
        </p>
      ) : null}
      {!openingDocuments.length || others ? <p>{action}</p> : null}
      <p>
        {openingDocuments.length
          ? copy('This adjustment has not changed stock and still needs to be confirmed.')
          : outcome}
      </p>
    </Notice>
  );
}

/** "19 December 2026"; a timestamp is read in the business timezone, a date as it is. */
export function useLongDate() {
  const { locale, businessTimezone } = useStockScreen();
  return (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: value.length > 10 ? businessTimezone : 'UTC',
    }).format(new Date(value.length > 10 ? value : `${value}T00:00:00Z`));
}

/** Number, status, who recorded it, and the date and location of one adjustment. */
export function AdjustmentHead({
  doc,
  note = true,
}: {
  doc: StockDocument;
  /** The edit form shows the note as a field instead. */
  note?: boolean;
}) {
  const { copy, formatTime } = useStockScreen();
  const longDate = useLongDate();
  const time = formatTime(doc.createdAt);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] p-4">
      <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold text-[var(--color-text)]">{doc.number}</span>
          <DocStatus value={adjustmentStatus(doc)} />
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">
          {doc.createdBy.display
            ? copy('Recorded by {name} at {time}', { name: doc.createdBy.display, time })
            : copy('Recorded at {time}', { time })}
        </p>
        {note && doc.note ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            {copy('Note: {note}', { note: doc.note })}
          </p>
        ) : null}
      </div>
      <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
        <RecordInfoTile
          summary
          icon={<CalendarDays className="size-4" aria-hidden />}
          label={copy('Adjustment date')}
          value={doc.documentDate ? longDate(doc.documentDate) : null}
        />
        <RecordInfoTile
          summary
          icon={<MapPin className="size-4" aria-hidden />}
          label={copy('Location')}
          value={doc.sellingLocationName}
        />
      </div>
    </div>
  );
}

export interface LineFigures {
  before: string;
  after: string;
  /** Shown instead of the resulting stock: the line cannot be posted as it is. */
  problem?: { text: string; tone: 'warning' | 'danger' } | undefined;
}

/** Item, reason, stock before, change, and stock after, one row per line. */
const PHONE_QUERY = '(max-width: 639px)';
function usePhone() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(PHONE_QUERY);
      query?.addEventListener('change', onChange);
      return () => query?.removeEventListener('change', onChange);
    },
    () => window.matchMedia?.(PHONE_QUERY).matches ?? false,
  );
}

/** Item, reason, stock before, change, and stock after, one row per line. */
export function AdjustmentLinesTable({
  lines,
  figures,
  beforeLabel,
  check,
  headerActions,
}: {
  lines: StockDocumentLine[];
  /** Base unit quantities of one line. */
  figures: (line: StockDocumentLine) => LineFigures;
  beforeLabel: string;
  /** The review marks the lines that need a check. */
  check?: ((line: StockDocumentLine) => ReactNode) | undefined;
  headerActions?: ReactNode;
}) {
  const { copy, locale } = useStockScreen();
  const reasonText = useReasonText();
  const amount = (value: string, unit: string) => quantityText(value, unit, locale);
  const phone = usePhone();
  const columns: TableColumn<StockDocumentLine>[] = [
    {
      key: 'itemName',
      label: copy('Item'),
      render: (line) => (
        <div className="min-w-0 whitespace-normal [overflow-wrap:anywhere]">
          <span className="block font-medium text-[var(--color-text)]">{line.itemName}</span>
          <span className="block text-xs text-[var(--color-text-muted)]">
            {[line.itemCode, line.variantName].filter(Boolean).join(' · ')}
          </span>
        </div>
      ),
    },
    {
      key: 'reason',
      label: copy('Reason'),
      render: (line) => (
        <span className="block min-w-24 whitespace-normal [overflow-wrap:anywhere]">
          {reasonText(line.reason)}
        </span>
      ),
    },
    {
      key: 'stockBefore',
      label: beforeLabel,
      render: (line) => (
        <span className="whitespace-nowrap tabular-nums">
          {amount(figures(line).before, line.baseUnit)}
        </span>
      ),
    },
    {
      key: 'baseQuantity',
      label: copy('Adjustment'),
      render: (line) => (
        <DBadge
          variant={line.direction === 'IN' ? 'success' : 'danger'}
          className="whitespace-nowrap tabular-nums"
        >
          {line.direction === 'IN' ? '+' : '−'}
          {amount(line.baseQuantity, line.baseUnit)}
        </DBadge>
      ),
    },
    {
      key: 'stockAfter',
      label: copy('Ending stock'),
      render: (line) => {
        const { after, problem } = figures(line);
        return problem ? (
          <strong
            className={`font-semibold ${problem.tone === 'danger' ? 'text-[var(--color-danger)]' : 'text-[var(--color-warning)]'}`}
          >
            {problem.text}
          </strong>
        ) : (
          <strong className="font-semibold whitespace-nowrap tabular-nums">
            {amount(after, line.baseUnit)}
          </strong>
        );
      },
    },
    ...(check ? [{ key: 'id', label: copy('Check'), render: check }] : []),
  ];
  const table = (
    // Same header layout as the editable list: the title starts at the left edge.
    <div className="adjustment-items">
      <DDataTable
        columns={columns}
        data={lines}
        rowKey="id"
        headerActions={
          <div
            data-adjustment-header
            className="flex w-full flex-wrap items-center justify-between gap-3"
          >
            {headerActions ?? (
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {copy('{count} items', { count: lines.length })}
              </p>
            )}
          </div>
        }
      />
    </div>
  );
  // One layout at a time, so the header action exists only once.
  const phoneList = (
    <div className="rounded-2xl border border-[var(--color-border)]">
      <div className="border-b border-[var(--color-border)] p-4">
        {headerActions ?? (
          <p className="text-sm font-semibold text-[var(--color-text)]">
            {copy('{count} items', { count: lines.length })}
          </p>
        )}
      </div>
      <ul className="divide-y divide-[var(--color-border)]">
        {lines.map((line) => (
          <li key={line.id} className="space-y-2 p-4 text-sm [overflow-wrap:anywhere]">
            <div>
              <p className="font-semibold text-[var(--color-text)]">{line.itemName}</p>
              <p className="flex flex-wrap gap-x-4 text-xs text-[var(--color-text-muted)]">
                <span>{[line.itemCode, line.variantName].filter(Boolean).join(' · ')}</span>
                <span className="text-[var(--color-text)]">{reasonText(line.reason)}</span>
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-2">
              {columns.slice(2).map((column) => (
                <div key={String(column.key)} className="min-w-0">
                  <dt className="text-xs text-[var(--color-text-muted)]">{column.label}</dt>
                  <dd className="mt-1">
                    {typeof column.render === 'function'
                      ? (column.render as (row: StockDocumentLine) => ReactNode)(line)
                      : null}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
  return phone ? phoneList : table;
}
