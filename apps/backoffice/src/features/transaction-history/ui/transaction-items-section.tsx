import { DBadge, DDropdown, DTooltip } from '@digvation/ui';
import { ChevronDown, Info } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { RecordCard } from '../../../shared/ui/record-detail';
import type { Sale, SaleAdjustment } from '../api/transaction-history-api';
import { useTransactionHistoryLocalization } from '../localization/use-transaction-history-localization';
import {
  ADJUSTMENT_SCOPE_LABELS,
  ADJUSTMENT_SOURCE_LABELS,
} from '../model/transaction-adjustments';
import {
  retiredSaleLines,
  transactionItems,
  type PerformerShare,
  type TransactionItemPresentation,
  type WorkUnitPresentation,
} from '../model/transaction-lines';
import { fulfillmentStatusSummary, workSummary } from '../model/transaction-summary';
import { SummaryBadge } from './transaction-presentation';

export function TransactionItemsSection({
  sale,
  adjustmentsByLine,
  footer,
}: {
  sale: Sale;
  adjustmentsByLine: ReadonlyMap<string, SaleAdjustment[]>;
  /** The charges that make up the billed total, shown under the items. */
  footer?: ReactNode;
}) {
  const pointsAllocated = Boolean(sale.loyaltyRedemption);
  const { copy } = useTransactionHistoryLocalization();
  const items = transactionItems(sale);
  const retired = retiredSaleLines(sale);
  const work = workSummary(sale);
  // With one tracked line its own state is the section state; badge each line only when they differ.
  const trackedCount = items.filter((item) => item.line.fulfillment).length;

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <RecordCard
        bare
        title={copy('Order')}
        ariaLabel={copy('Transaction items')}
        flush
        lead={work.kind === 'NONE' ? null : <SummaryBadge summary={work} />}
        aside={`${items.length} ${copy('items count')}`}
      >
        <div
          className={`${ITEM_GRID} border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2 text-xs text-[var(--color-text-muted)]`}
        >
          <span aria-hidden="true" />
          <span>{copy('Items')}</span>
          <span className="text-right">{copy('Quantity')}</span>
          <span className="text-right">{copy('Subtotal')}</span>
        </div>
        <div>
          <ul className="divide-y divide-[var(--color-border)]">
            {items.map((item) => (
              <TransactionItem
                key={item.line.id}
                item={item}
                currency={sale.currency}
                showWorkState={trackedCount > 1}
                adjustments={adjustmentsByLine.get(item.line.id) ?? []}
                pointsAllocated={pointsAllocated}
              />
            ))}
          </ul>
          {retired.length ? (
            <div className="m-4 rounded-xl border border-dashed border-[var(--color-border)] p-3.5">
              <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                {copy('Removed or corrected items')}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {copy('Not part of the billed total.')}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-[var(--color-text-muted)]">
                {retired.map((line) => (
                  <RetiredLine key={line.id} line={line} />
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </RecordCard>
      {footer}
    </div>
  );
}

/** Chevron, name, quantity and subtotal share one grid, so the header and every row line up. */
const ITEM_GRID = 'grid grid-cols-[1.25rem_minmax(0,1fr)_3.5rem_6.5rem] items-start gap-x-3';

function RetiredLine({ line }: { line: Sale['lines'][number] }) {
  const { formatQuantity } = useTransactionHistoryLocalization();
  return (
    <li className="flex justify-between gap-3">
      <span className="min-w-0 break-words line-through">
        {line.itemNameSnapshot}
        {line.variantNameSnapshot ? ` · ${line.variantNameSnapshot}` : ''}
      </span>
      <span className="shrink-0 tabular-nums">{formatQuantity(line.quantity)}×</span>
    </li>
  );
}

/** Smoothly opens and closes its content; closed content is hidden from focus and readers. */
function Collapse({ open, id, children }: { open: boolean; id: string; children: ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function ChevronToggle({
  open,
  controls,
  label,
  onToggle,
}: {
  open: boolean;
  controls: string;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className="-m-2 flex size-9 shrink-0 items-center justify-center rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
    >
      <ChevronDown
        aria-hidden="true"
        className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${
          open ? 'rotate-180' : ''
        }`}
      />
    </button>
  );
}

const SHARES_INLINE_LIMIT = 2;

/** The biggest share first, so the lead performer is the one named when the rest are folded away. */
const byLargestShare = (shares: readonly PerformerShare[]) =>
  [...shares].sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1));

function ShareLead({ share }: { share: PerformerShare }) {
  const { copy } = useTransactionHistoryLocalization();
  return (
    <>
      {share.name ?? copy('Unknown employee')}
      {share.percent === null ? null : (
        <span className="ml-1.5 text-[11px] text-[var(--color-text-muted)]">{share.percent}%</span>
      )}
    </>
  );
}

/**
 * Names with their share in bold when the work is split, e.g. "Citra Ayu 60% · Dewi Lestari 40%".
 * Past two performers only the lead is named: `summary` ends with a plain "+N others", otherwise
 * a small badge opens the full list.
 */
export function PerformerShares({
  shares,
  summary = false,
}: {
  shares: readonly PerformerShare[];
  summary?: boolean;
}) {
  const { copy } = useTransactionHistoryLocalization();
  if (!shares.length)
    return <span className="text-[var(--color-text-muted)]">{copy('Not assigned')}</span>;
  if (shares.length <= SHARES_INLINE_LIMIT)
    return (
      <span className="break-words">
        {shares.map((share, index) => (
          <span key={index}>
            {index ? ' · ' : ''}
            {share.name ?? copy('Unknown employee')}
            {share.percent === null ? null : (
              <strong className="font-semibold"> {share.percent}%</strong>
            )}
          </span>
        ))}
      </span>
    );
  const [lead, ...others] = byLargestShare(shares);
  // A long tail reads better as a bare count than as "+123 others".
  const more = others.length > 9 ? `+${others.length}` : `+${others.length} ${copy('others')}`;
  if (summary)
    return (
      <span>
        <ShareLead share={lead!} />
        <span className="ml-1.5 text-[11px]">{more}</span>
      </span>
    );
  return (
    <span className="inline-flex flex-wrap items-center">
      <ShareLead share={lead!} />
      <DDropdown
        placement="bottom-start"
        contentRole="dialog"
        contentPadding={false}
        minWidth={240}
        trigger={() => (
          <button
            type="button"
            aria-label={`${copy('Worked by')}: ${shares.length} ${copy('people')}`}
            className="ml-2 inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-1.5 py-px text-[10px] font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
          >
            {more}
            <Info aria-hidden="true" className="size-2.5" />
          </button>
        )}
      >
        <div className="w-60 overflow-hidden text-sm">
          <div className="flex items-center justify-between bg-[var(--color-surface-muted)] px-4 py-3 text-xs">
            <span className="font-semibold text-[var(--color-text)]">{copy('Worked by')}</span>
            <span className="text-[var(--color-text-muted)]">
              {shares.length} {copy('people')}
            </span>
          </div>
          <ul className="max-h-60 divide-y divide-[var(--color-border)] overflow-y-auto border-t border-[var(--color-border)]">
            {[lead!, ...others].map((share, index) => (
              <li key={index} className="flex items-center gap-2 px-4 py-3">
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full ${
                    index ? 'bg-[var(--color-text-muted)]/40' : 'bg-[var(--color-brand)]'
                  }`}
                />
                <span className="min-w-0 flex-1 break-words text-[var(--color-text)]">
                  {share.name ?? copy('Unknown employee')}
                </span>
                {share.percent === null ? null : (
                  <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
                    {share.percent}%
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </DDropdown>
    </span>
  );
}

/** A quiet label, a thin divider, then the value: "Worked by | Citra Ayu". */
function LabeledLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center text-sm text-[var(--color-text)]">
      <span className="mr-2.5 border-r border-[var(--color-border)] pr-2.5 text-xs text-[var(--color-text-muted)]">
        {label}
      </span>
      {children}
    </p>
  );
}

function WorkedBy({ children }: { children: ReactNode }) {
  const { copy } = useTransactionHistoryLocalization();
  return <LabeledLine label={copy('Worked by')}>{children}</LabeledLine>;
}

function AdditionsList({
  item,
  currency,
}: {
  item: TransactionItemPresentation;
  currency: string;
}) {
  const { copy, formatMoney, formatQuantity } = useTransactionHistoryLocalization();
  // A reconciled price breakdown states each addition's amount for the whole line.
  const additions = item.priceBreakdown
    ? item.priceBreakdown.additions.map((addition) => ({
        ...addition,
        amount: addition.lineAmount,
      }))
    : item.additionalComponents.map((component) => ({
        ...component,
        amount: component.chargedAmount,
      }));
  if (!additions.length) return null;
  return (
    <section aria-label={copy('Additions')} className="mt-3">
      <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]">
        <h4>{copy('Additions')}</h4>
        <span aria-hidden="true" className="h-px flex-1 bg-[var(--color-border)]" />
      </div>
      <ul className="ml-1 mt-2 space-y-3 border-l border-[var(--color-border)] pl-3">
        {additions.map((addition) => {
          return (
            <li key={addition.id}>
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-words text-sm">
                  <span className="font-semibold text-[var(--color-text)]">{addition.name}</span>
                  {addition.variant ? (
                    <span className="text-[var(--color-text-muted)]"> · {addition.variant}</span>
                  ) : null}
                  <span className="ml-1.5 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {formatQuantity(addition.quantity)}×
                  </span>
                </p>
                <p
                  className={`shrink-0 text-sm tabular-nums ${
                    addition.amount ? 'text-[var(--color-text)]' : 'text-[var(--color-success)]'
                  }`}
                >
                  {addition.amount
                    ? `+${formatMoney(addition.amount, currency)}`
                    : copy('Included')}
                </p>
              </div>
              <WorkedBy>
                <PerformerShares shares={addition.shares} />
              </WorkedBy>
              {addition.soldBy ? (
                <LabeledLine label={copy('Sold by')}>{addition.soldBy}</LabeledLine>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function UnitBlock({
  unit,
  defaultOpen,
  children,
}: {
  unit: WorkUnitPresentation;
  defaultOpen: boolean;
  children?: ReactNode;
}) {
  const { copy } = useTransactionHistoryLocalization();
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  const label = `${copy('Unit')} ${unit.unitNumber}`;
  return (
    <div className={defaultOpen ? '' : 'border-t border-[var(--color-border)]'}>
      <div className="flex cursor-pointer items-center gap-2 py-3" onClick={() => setOpen(!open)}>
        <ChevronToggle
          open={open}
          controls={contentId}
          label={label}
          onToggle={() => setOpen(!open)}
        />
        <p className="min-w-0 text-sm">
          <span className="font-semibold text-[var(--color-text)]">{label}</span>
          {open ? null : (
            <span className="ml-2.5 border-l border-[var(--color-border)] pl-2.5 text-[var(--color-text-muted)]">
              <PerformerShares shares={unit.shares} summary />
            </span>
          )}
        </p>
      </div>
      <Collapse open={open} id={contentId}>
        <div className="pb-3 pl-7">
          <WorkedBy>
            <PerformerShares shares={unit.shares} />
          </WorkedBy>
          {children}
        </div>
      </Collapse>
    </div>
  );
}

function ItemDetail({ item, currency }: { item: TransactionItemPresentation; currency: string }) {
  const { copy } = useTransactionHistoryLocalization();
  const additions = (item.priceBreakdown?.additions ?? item.additionalComponents).length > 0;
  // Runtime does not say which unit an addition belongs to: with one unit it sits inside it.
  const singleUnit = item.workUnits.length === 1;
  return (
    <div className="ml-[0.625rem] border-l border-[var(--color-border)] pl-4">
      {item.isService ? (
        <>
          {item.workUnits.map((unit, index) => (
            <UnitBlock key={unit.unitNumber} unit={unit} defaultOpen={index === 0}>
              {singleUnit ? <AdditionsList item={item} currency={currency} /> : null}
            </UnitBlock>
          ))}
          {!singleUnit && additions ? (
            <div className="border-t border-[var(--color-border)] pb-3">
              <AdditionsList item={item} currency={currency} />
            </div>
          ) : null}
          {!item.workUnits.length && additions ? (
            <AdditionsList item={item} currency={currency} />
          ) : null}
        </>
      ) : (
        <>
          {item.soldBy ? (
            <div className="py-3">
              <LabeledLine label={copy('Sold by')}>{item.soldBy}</LabeledLine>
            </div>
          ) : null}
          <AdditionsList item={item} currency={currency} />
        </>
      )}
    </div>
  );
}

function DiscountBadges({
  adjustments,
  itemName,
  currency,
}: {
  adjustments: readonly SaleAdjustment[];
  itemName: string;
  currency: string;
}) {
  const { copy, formatMoney } = useTransactionHistoryLocalization();
  return (
    <>
      {adjustments.map((adjustment) => {
        const source = copy(ADJUSTMENT_SOURCE_LABELS[adjustment.source]);
        return (
          <DTooltip
            key={adjustment.id}
            placement="bottom"
            content={
              <span className="block space-y-0.5 text-left">
                <span className="block font-semibold">{adjustment.label}</span>
                <span className="block tabular-nums">
                  {copy('Deduction')} −{formatMoney(adjustment.actualAmount, currency)}
                </span>
                <span className="block opacity-80">
                  {adjustment.scope === 'ITEM'
                    ? `${copy('Applies to')} ${itemName}`
                    : copy(ADJUSTMENT_SCOPE_LABELS[adjustment.scope])}
                  {adjustment.label.trim().toLowerCase() === source.toLowerCase()
                    ? ''
                    : ` · ${source}`}
                </span>
                {adjustment.reason?.trim() ? (
                  <span className="block opacity-80">
                    {copy('Reason')}: {adjustment.reason.trim()}
                  </span>
                ) : null}
              </span>
            }
          >
            <span
              onClick={(event) => event.stopPropagation()}
              tabIndex={0}
              className="inline-flex rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
            >
              <DBadge variant="danger">
                {adjustment.label}
                <Info aria-hidden="true" className="ml-1 size-3" />
              </DBadge>
            </span>
          </DTooltip>
        );
      })}
    </>
  );
}

function TransactionItem({
  item,
  currency,
  showWorkState,
  adjustments,
  pointsAllocated,
}: {
  item: TransactionItemPresentation;
  currency: string;
  showWorkState: boolean;
  adjustments: readonly SaleAdjustment[];
  pointsAllocated: boolean;
}) {
  const { copy, formatMoney, formatQuantity } = useTransactionHistoryLocalization();
  const { line } = item;
  const detailId = useId();
  const hasDetail = item.isService
    ? item.workUnits.length > 0 ||
      item.additionalComponents.length > 0 ||
      Boolean(item.priceBreakdown)
    : Boolean(item.soldBy) || item.additionalComponents.length > 0;
  const [open, setOpen] = useState(true);
  const lineAmount = line.grossAmount ?? line.totalAmount;
  // Runtime's discounted base equals "after item discounts" only when nothing else was allocated.
  const itemNet =
    adjustments.length &&
    !pointsAllocated &&
    line.discountedCustomerBaseAmount &&
    !/[1-9]/.test(line.orderDiscountAllocationAmount ?? '0')
      ? line.discountedCustomerBaseAmount
      : null;

  return (
    <li>
      <div
        className={`${ITEM_GRID} px-4 py-4 ${hasDetail ? 'cursor-pointer' : ''}`}
        onClick={hasDetail ? () => setOpen(!open) : undefined}
      >
        {hasDetail ? (
          <ChevronToggle
            open={open}
            controls={detailId}
            label={line.itemNameSnapshot}
            onToggle={() => setOpen(!open)}
          />
        ) : (
          <span aria-hidden="true" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="break-words text-sm font-semibold leading-snug text-[var(--color-text)]">
              {line.itemNameSnapshot}
            </p>
            <DBadge variant="outline">{copy(item.isService ? 'Service' : 'Product')}</DBadge>
            {showWorkState && line.fulfillment ? (
              <SummaryBadge summary={fulfillmentStatusSummary(line.fulfillment.status)} />
            ) : null}
            <DiscountBadges
              adjustments={adjustments}
              itemName={line.itemNameSnapshot}
              currency={currency}
            />
          </div>
          {line.variantNameSnapshot ? (
            <p className="mt-0.5 break-words text-sm text-[var(--color-text-muted)]">
              {line.variantNameSnapshot}
            </p>
          ) : null}
        </div>
        <p className="text-right text-sm tabular-nums text-[var(--color-text-muted)]">
          {formatQuantity(line.quantity)}×
        </p>
        {lineAmount ? (
          <div className="text-right tabular-nums">
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {formatMoney(itemNet ?? lineAmount, currency)}
            </p>
            {itemNet ? (
              <p className="text-xs text-[var(--color-text-muted)] line-through">
                {formatMoney(lineAmount, currency)}
              </p>
            ) : null}
          </div>
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      {hasDetail ? (
        <Collapse open={open} id={detailId}>
          <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] pb-1 pl-[1.625rem] pr-4">
            <ItemDetail item={item} currency={currency} />
          </div>
        </Collapse>
      ) : null}
    </li>
  );
}
