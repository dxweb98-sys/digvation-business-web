import { DButton } from '@digvation-labs/ui';
import { BadgePercent, Pencil, PlayCircle, ShoppingBag, UserPlus } from 'lucide-react';
import { useOperationalLocalization } from '../../../../app/localization/operational-localization';
import { additionWork, saleLineAdditions, saleLineBase } from '../model/sale-line-additions';
import { saleLineWorkStatus } from '../../queue/model/queued-sale-work';
import { correctionSourceOf } from '../../adjustment/model/sale-adjustment-access';
import { additionDiscountNote, lineDiscountRows } from '../model/sale-presentation';
import { AdditionDiscountNote } from './addition-discount-note';
import type { Employee, Sale, SaleLine } from '../model/cashier-transaction.types';
import {
  SaleDetailSection,
  SaleLineAdditions,
  SaleLineItem,
  SaleLineItemList,
  StatusPill,
} from './sale-detail-presentation';
import { serviceWorkUnitCount } from '../../performer/model/service-work-units';
import { servicePerformerSummary } from '../../performer/model/service-performer-summary';
import { type QueueStatus, queueStatus } from '../../queue/model/queue-status';
import { employeeAssignmentIssues } from '../../queue/model/workflow-issues';
import { money, formatDurationMinutes, quantity } from '../model/sale-display';
import { pointQuantity } from '../model/sale-points';
import { DiscountDetailsContent, DiscountInfoTooltip } from './discount-details';
import { ServicePerformers } from '../../performer/ui/service-performer-credits';
import { formatPercent } from '../../performer/model/service-performer-allocation';
import { createDecimal } from '@digvation/pos-money';

/** The line status a transaction state already implies, so it is not repeated per item. */
const impliedLineWorkStatus: Partial<Record<QueueStatus, string>> = {
  QUEUED: 'WAITING',
  PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELED',
};

const fulfillmentTone: Record<string, 'neutral' | 'brand' | 'success' | 'warning' | 'danger'> = {
  WAITING: 'warning',
  IN_PROGRESS: 'brand',
  COMPLETED: 'success',
  CANCELED: 'danger',
};

type OrderLineProps = {
  sale: Sale;
  line: SaleLine;
  employees: readonly Employee[];
  locale: string;
  isMutating: boolean;
  onAssign: (line: SaleLine) => void;
  /** Opens who performs one selected addition of a Service line; omitted where it cannot change. */
  onAssignAddition?: ((line: SaleLine, additionId: string) => void) | undefined;
  onStartLineWork: (line: SaleLine) => void;
  onConfigureService?: (line: SaleLine) => void;
};

function ReferenceTransactionOrderLine({
  sale,
  line,
  employees,
  locale,
  isMutating,
  onAssign,
  onAssignAddition,
  onStartLineWork,
  onConfigureService,
}: OrderLineProps) {
  const { copy, label } = useOperationalLocalization();
  const status = queueStatus(sale);
  const format = (amount: string) => money(amount, locale);
  const isTrackedService =
    line.itemTypeSnapshot === 'SERVICE' &&
    line.fulfillmentBehaviorSnapshot === 'TRACKED' &&
    line.fulfillment !== null;
  const requiresEmployeeAttribution =
    line.employeeAssignmentModeSnapshot !== 'NONE' || line.allowEmployeeContributionSnapshot;
  const attributed = isTrackedService && requiresEmployeeAttribution;
  const plannedUnits = line.workUnits?.length ?? 0;
  const needsAttention =
    attributed &&
    (employeeAssignmentIssues(line, locale).length > 0 ||
      (plannedUnits > 0 && plannedUnits !== serviceWorkUnitCount(line)));
  const durationLabel = formatDurationMinutes(line.defaultDurationMinutesSnapshot, locale);
  const workSummary = attributed ? servicePerformerSummary(line, employees, locale) : null;
  const editable = attributed && status === 'PROGRESS';
  // Who performs an addition can change while its Service's own work can.
  const additionsEditable =
    editable &&
    onAssignAddition !== undefined &&
    (line.fulfillment?.status === 'WAITING' || line.fulfillment?.status === 'IN_PROGRESS');
  // The transaction's own state already says "in progress"; a line only
  // repeats it when it differs (waiting, completed, canceled).
  const showWorkStatus =
    saleLineWorkStatus(line) !== null &&
    saleLineWorkStatus(line) !== (status ? impliedLineWorkStatus[status] : undefined);
  // The transaction is already IN_PROGRESS, but this specific tracked
  // Service has not been started yet: it needs its own explicit action.
  const canStartLineWork =
    status === 'PROGRESS' &&
    line.itemTypeSnapshot === 'SERVICE' &&
    line.fulfillmentBehaviorSnapshot === 'TRACKED' &&
    line.fulfillment?.status === 'WAITING';
  const additions = saleLineAdditions(line);
  const lineBase = saleLineBase(line, additions);
  return (
    <SaleLineItem
      name={line.itemNameSnapshot}
      variant={
        [
          line.variantNameSnapshot,
          line.soldByEmployeeNameSnapshot
            ? `${copy('Sold by')} ${line.soldByEmployeeNameSnapshot}`
            : null,
        ]
          .filter(Boolean)
          .join(' · ') || null
      }
      pricing={`${quantity(line.quantity)} × ${format(line.effectiveUnitPrice)}`}
      amount={format(line.grossAmount)}
      discountsHeading={copy('Discounts and promotions')}
      discounts={lineDiscountRows(sale, line, copy('Discount')).map((row) => ({
        id: row.id,
        title: row.title,
        note: row.note,
        amount: format(row.amount),
        info: (
          <DiscountInfoTooltip
            label={copy('Discount details')}
            content={<DiscountDetailsContent details={row.details} locale={locale} />}
          />
        ),
      }))}
      usage={
        additions.length ? (
          <SaleLineAdditions
            heading={copy('Additional items')}
            baseLabel={copy('Item price')}
            base={{
              pricing: `${quantity(line.quantity)} × ${format(lineBase.unitPrice)}`,
              amount: format(lineBase.amount),
            }}
            rows={additions.map((addition) => {
              const work = additionWork(addition, line, employees, copy('Employee unavailable'));
              return {
                id: addition.id,
                name: addition.name,
                pricing: `${quantity(addition.quantity)} × ${format(addition.unitPrice)}`,
                amount: format(addition.amount),
                work: work
                  ? {
                      label: copy('Performed by'),
                      value:
                        work.state === 'UNDECIDED'
                          ? copy('Not decided yet')
                          : work.match === 'SAME_EMPLOYEES'
                            ? // Same people, split differently: the shares say how.
                              work.shares
                                .map(
                                  (share) =>
                                    `${share.name} ${formatPercent(
                                      createDecimal(share.shareRate)
                                        .times(10000)
                                        .round()
                                        .toNumber(),
                                      locale,
                                    )}%`,
                                )
                                .join(' · ')
                            : work.names.length
                              ? work.names.join(', ')
                              : copy('Main service performer not chosen yet'),
                      missing: work.names.length === 0,
                      inheritedLabel:
                        work.state === 'SERVICE'
                          ? copy('Follows main service')
                          : work.match === 'SAME'
                            ? copy('Same as main service')
                            : work.match === 'SAME_EMPLOYEES'
                              ? copy('Same employees, different shares')
                              : null,
                      action: additionsEditable ? (
                        work.state === 'UNDECIDED' ? (
                          <DButton
                            size="sm"
                            variant="soft"
                            disabled={isMutating}
                            leftIcon={<UserPlus className="size-3.5" aria-hidden="true" />}
                            aria-label={`${copy('Choose employee')}: ${addition.name}`}
                            className="h-7 px-2"
                            onClick={() => onAssignAddition!(line, addition.id)}
                          >
                            {copy('Choose employee')}
                          </DButton>
                        ) : (
                          <DButton
                            size="icon"
                            variant="ghost"
                            disabled={isMutating}
                            title={copy('Change employee')}
                            aria-label={`${copy('Change employee')}: ${addition.name}`}
                            className="-my-1 -mr-1.5 size-8 text-[var(--color-text-muted)]"
                            onClick={() => onAssignAddition!(line, addition.id)}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </DButton>
                        )
                      ) : null,
                    }
                  : null,
                soldBy: addition.soldByName
                  ? { label: copy('Sold by'), value: addition.soldByName }
                  : null,
              };
            })}
            footer={
              <AdditionDiscountNote kind={additionDiscountNote(sale, line)} className="mt-2" />
            }
          />
        ) : null
      }
      earning={
        line.loyaltyEarning
          ? `${
              line.loyaltyEarning.state === 'FINALIZED'
                ? `${copy('Points earned')}: `
                : `${copy('Point preview')}: `
            }+${pointQuantity(line.loyaltyEarning.pointsEarned, locale)} ${copy('points')}`
          : null
      }
      context={
        showWorkStatus || line.workLineage || correctionSourceOf(sale, line) || durationLabel ? (
          <>
            {showWorkStatus ? (
              <StatusPill tone={fulfillmentTone[saleLineWorkStatus(line)!] ?? 'neutral'}>
                {label(saleLineWorkStatus(line)!)}
              </StatusPill>
            ) : null}
            {line.workLineage ? (
              <span>Pekerjaan tercatat pada {line.workLineage.sourceItemName}</span>
            ) : null}
            {correctionSourceOf(sale, line) ? (
              <span>Koreksi dari {correctionSourceOf(sale, line)!.itemNameSnapshot}</span>
            ) : null}
            {durationLabel ? <span>{durationLabel}</span> : null}
          </>
        ) : null
      }
      detail={
        workSummary ? (
          <ServicePerformers
            itemName={line.itemNameSnapshot}
            summary={workSummary}
            needsAttention={needsAttention}
            editable={editable}
            disabled={isMutating}
            onEdit={() => onAssign(line)}
          />
        ) : null
      }
      action={
        <div className="flex flex-wrap gap-2">
        {onConfigureService && line.itemTypeSnapshot === 'SERVICE' && sale.status === 'OPEN' ? (
          <DButton size="sm" variant="secondary" disabled={isMutating} onClick={() => onConfigureService(line)}>
            {copy('Transaction item')}
          </DButton>
        ) : null}
        {canStartLineWork ? (
          <DButton
            size="sm"
            variant="secondary"
            className="h-7 px-2.5 text-[11px]"
            leftIcon={<PlayCircle className="size-3.5" />}
            loading={isMutating}
            onClick={() => onStartLineWork(line)}
          >
            {copy('Start work')}
          </DButton>
        ) : null}
        </div>
      }
    />
  );
}

/** The read-only Order section: every active Sale line with its pricing, work and discounts. */

const orderActionClassName =
  'inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--color-border)] px-2 py-1 text-xs font-semibold text-[var(--color-brand)] transition-colors hover:bg-[var(--color-brand)]/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]/30 disabled:cursor-not-allowed disabled:opacity-50';
export function ReferenceTransactionOrder({
  sale,
  activeLines,
  employees,
  locale,
  isMutating,
  onAssign,
  onAssignAddition,
  onStartLineWork,
  onConfigureService,
  onAdjustOrder,
  onDiscount,
}: Omit<OrderLineProps, 'line'> & {
  activeLines: readonly SaleLine[];
  /** Opens the shared Adjust Order editor; omitted when the Sale may not be adjusted. */
  onAdjustOrder?: () => void;
  /** Opens "Diskon & promo"; omitted unless the session may discount this queued Sale. */
  onDiscount?: () => void;
}) {
  const { copy } = useOperationalLocalization();
  return (
    <SaleDetailSection
      title={copy('Order')}
      icon={<ShoppingBag className="size-4" />}
      aside={`${activeLines.length} ${copy('items')}`}
      action={
        onAdjustOrder || onDiscount ? (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {onDiscount ? (
              <button
                type="button"
                onClick={onDiscount}
                disabled={isMutating}
                className={orderActionClassName}
              >
                <BadgePercent className="size-3" aria-hidden="true" />
                {copy('Discounts & promotions')}
              </button>
            ) : null}
            {onAdjustOrder ? (
              <button
                type="button"
                onClick={onAdjustOrder}
                disabled={isMutating}
                className={orderActionClassName}
              >
                <Pencil className="size-3" aria-hidden="true" />
                {copy('Adjust order')}
              </button>
            ) : null}
          </div>
        ) : null
      }
    >
      <SaleLineItemList>
        {activeLines.map((line) => (
          <ReferenceTransactionOrderLine
            key={line.id}
            sale={sale}
            line={line}
            employees={employees}
            locale={locale}
            isMutating={isMutating}
            onAssign={onAssign}
            onAssignAddition={onAssignAddition}
            onStartLineWork={onStartLineWork}
            {...(onConfigureService ? { onConfigureService } : {})}
          />
        ))}
      </SaleLineItemList>
    </SaleDetailSection>
  );
}
