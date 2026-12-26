import { DBadge, DButton, DDialog, DSkeleton, useToast } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Info, RotateCcw, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { RecordDialogTitle, RecordInfoTile } from '../../../shared/ui/record-dialog';
import {
  RecordCard,
  RecordDetailBody,
  RecordFact,
  RecordSummaryCard,
  RecordTimeline,
} from '../../../shared/ui/record-detail';
import type { Sale, TransactionHistoryApi } from '../api/transaction-history-api';
import { useTransactionHistoryLocalization } from '../localization/use-transaction-history-localization';
import {
  transactionActionErrorKey,
  transactionActions,
  type ReverseBlock,
} from '../model/transaction-actions';
import { discountBreakdown } from '../model/transaction-adjustments';
import { membershipPresentation } from '../model/transaction-loyalty';
import { paymentSummary, transactionStatusSummary } from '../model/transaction-summary';
import { transactionEvents } from '../model/transaction-timeline';
import { TransactionFinancialSummary } from './transaction-financial-summary';
import { eventSteps, TransactionHistoryDialog } from './transaction-history-dialog';
import { TransactionItemsSection } from './transaction-items-section';
import { TransactionMembershipSection } from './transaction-membership-section';
import { TransactionPaymentsSection } from './transaction-payments-section';
import { SummaryBadge } from './transaction-presentation';
import { TransactionPaymentCorrectionDialog } from './transaction-payment-correction-dialog';
import { TransactionRefundDialog } from './transaction-refund-dialog';
import { TransactionReverseDialog } from './transaction-reverse-dialog';

export const transactionDetailKeys = {
  detail: (id: string | null) => ['transaction-history-detail', id] as const,
};

const REVERSE_BLOCK_COPY: Record<ReverseBlock, string> = {
  PAYMENT_PENDING: 'Resolve the pending payment before reversing this transaction.',
  REFUND_REQUIRED:
    'Money that was really received must be refunded before this transaction can be reversed. A payment entered by mistake cannot be removed here yet.',
};

/** Latest events shown in the detail; the rest open from "View all history". */
const RECENT_EVENT_COUNT = 3;

type ActionDialog = 'refund' | 'reverse' | 'correct' | null;

/**
 * Visibility (`open`) is separate from the selected transaction (`saleId`): the last transaction
 * stays rendered while the dialog fades out, and a newly selected one never shows another's data.
 */
export function TransactionDetailDialog({
  open,
  saleId,
  initialSale,
  api,
  permissions,
  onClose,
  onChanged,
}: {
  open: boolean;
  saleId: string | null;
  /** The list row of the selected transaction, rendered while its detail refreshes. */
  initialSale?: Sale | undefined;
  api: Pick<TransactionHistoryApi, 'get' | 'refundPayment' | 'reverse'> &
    Partial<Pick<TransactionHistoryApi, 'correctPayments' | 'paymentRoutes'>>;
  permissions: { refund: boolean; reverse: boolean; correct?: boolean };
  onClose: () => void;
  onChanged: () => void;
}) {
  const { copy } = useTransactionHistoryLocalization();
  const { showToast } = useToast();
  const [action, setAction] = useState<ActionDialog>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  // A new session per opening resets the action dialog form without remounting it on close.
  const [actionSession, setActionSession] = useState(0);
  const detail = useQuery({
    queryKey: transactionDetailKeys.detail(saleId),
    queryFn: () => api.get(saleId!),
    enabled: open && Boolean(saleId),
    ...(initialSale && initialSale.id === saleId
      ? { initialData: initialSale, initialDataUpdatedAt: 0 }
      : {}),
  });
  const sale = detail.data && detail.data.id === saleId ? detail.data : undefined;
  const actions = sale ? transactionActions(sale, permissions) : null;
  const reverseHintId = `reverse-hint-${saleId ?? 'none'}`;
  // Payment routes the correction may attribute money to; only fetched when the dialog is opened.
  const correctionRoutes = useQuery({
    queryKey: ['transaction-correction-routes', sale?.sellingLocationId, sale?.currency],
    queryFn: () => api.paymentRoutes!(sale!.sellingLocationId, sale!.currency),
    enabled:
      (action === 'correct' || action === 'refund' || action === 'reverse') &&
      Boolean(sale) &&
      Boolean(api.paymentRoutes),
  });

  const openAction = (next: Exclude<ActionDialog, null>) => {
    setActionSession((session) => session + 1);
    setAction(next);
  };
  const close = () => {
    setAction(null);
    setHistoryOpen(false);
    onClose();
  };

  /** Runs one command; resolves `null` on success, else the localized message to show. */
  const run = async (command: () => Promise<unknown>, success: string, fallback: string) => {
    try {
      await command();
      await detail.refetch();
      onChanged();
      setAction(null);
      showToast({ variant: 'success', title: copy(success) });
      return null;
    } catch (error) {
      if (isSessionExpiredError(error)) return null;
      return copy(transactionActionErrorKey(normalizeBackofficeApiError(error, '').code, fallback));
    }
  };

  return (
    <DDialog
      open={open}
      onClose={close}
      ariaLabel={copy('Transaction details')}
      // A nested refund/reversal dialog owns Escape and outside clicks while it is open.
      closeOnEscape={action === null && !historyOpen}
      closeOnOverlay={action === null && !historyOpen}
      size="lg"
      title={<RecordDialogTitle title={copy('Transaction details')} />}
      footer={
        <div className="space-y-2.5">
          {actions?.reverseBlock ? (
            <p
              id={reverseHintId}
              className="flex items-start gap-1.5 text-xs text-[var(--color-text-muted)] sm:justify-end"
            >
              <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              <span>{copy(REVERSE_BLOCK_COPY[actions.reverseBlock])}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DButton variant="secondary" onClick={close}>
              {copy('Close')}
            </DButton>
            {actions && (actions.canRefund || actions.showReverse) ? (
              <div className="flex flex-wrap justify-end gap-2">
                {actions.canRefund ? (
                  <DButton
                    variant={actions.canReverse ? 'secondary' : 'primary'}
                    leftIcon={<Undo2 aria-hidden="true" className="size-4" />}
                    onClick={() => openAction('refund')}
                  >
                    {copy('Refund')}
                  </DButton>
                ) : null}
                {actions.showReverse ? (
                  <DButton
                    variant="danger"
                    leftIcon={<RotateCcw aria-hidden="true" className="size-4" />}
                    disabled={!actions.canReverse}
                    aria-describedby={actions.reverseBlock ? reverseHintId : undefined}
                    onClick={() => openAction('reverse')}
                  >
                    {copy('Reverse transaction')}
                  </DButton>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      }
    >
      {sale ? (
        <TransactionDetailBody
          sale={sale}
          onCorrectPayment={
            actions?.canCorrect && api.correctPayments ? () => openAction('correct') : undefined
          }
          onShowHistory={() => setHistoryOpen(true)}
        />
      ) : detail.isError ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-[var(--color-text-muted)]">
            {copy('Could not load transaction details.')}
          </p>
          <DButton
            variant="secondary"
            onClick={() => void detail.refetch()}
            loading={detail.isFetching}
          >
            {copy('Try again')}
          </DButton>
        </div>
      ) : (
        <TransactionDetailSkeleton label={copy('Loading transaction details...')} />
      )}
      {sale && actions ? (
        <>
          <TransactionHistoryDialog
            open={historyOpen}
            sale={sale}
            onClose={() => setHistoryOpen(false)}
          />
          <TransactionRefundDialog
            key={`refund-${actionSession}`}
            open={action === 'refund'}
            refundable={actions.refundable}
            routes={correctionRoutes.data ?? []}
            routesLoading={correctionRoutes.isLoading}
            onClose={() => setAction(null)}
            onRefund={(paymentId, amount, reason, payout) =>
              run(
                () => api.refundPayment(sale.id, paymentId, sale.version, amount, reason, payout),
                'Payment refunded.',
                'Could not refund this payment.',
              )
            }
          />
          {api.correctPayments ? (
            <TransactionPaymentCorrectionDialog
              key={`correct-${actionSession}`}
              open={action === 'correct'}
              sale={sale}
              routes={correctionRoutes.data ?? []}
              onClose={() => setAction(null)}
              onCorrect={(request, key) =>
                run(
                  () => api.correctPayments!(sale.id, request, key),
                  'Payment correction saved.',
                  'Could not save the payment correction.',
                )
              }
            />
          ) : null}
          <TransactionReverseDialog
            key={`reverse-${actionSession}`}
            open={action === 'reverse'}
            refundAmount={actions.reverseRefundAmount}
            currency={sale.currency}
            routes={correctionRoutes.data ?? []}
            routesLoading={correctionRoutes.isLoading}
            onClose={() => setAction(null)}
            onReverse={(reason, payout) =>
              run(
                () => api.reverse(sale.id, sale.version, reason, payout),
                'Transaction reversed.',
                'Could not reverse this transaction.',
              )
            }
          />
        </>
      ) : null}
    </DDialog>
  );
}

/** Holds the dialog near its loaded size so opening never jumps from a one-line message. */
function TransactionDetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      <DSkeleton height={96} rounded="lg" />
      <DSkeleton height={220} rounded="lg" />
      <div className="grid gap-4 lg:grid-cols-2">
        <DSkeleton height={180} rounded="lg" />
        <DSkeleton height={180} rounded="lg" />
      </div>
    </div>
  );
}

function TransactionDetailBody({
  sale,
  onCorrectPayment,
  onShowHistory,
}: {
  sale: Sale;
  /** Opens the payment correction; omitted unless the viewer may correct this Sale. */
  onCorrectPayment?: (() => void) | undefined;
  onShowHistory: () => void;
}) {
  const { copy, formatDate, formatMoney, formatQuantity } = useTransactionHistoryLocalization();
  const dateTime = (value: string) =>
    formatDate(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });
  const breakdown = discountBreakdown(sale);
  const membership = membershipPresentation(sale);
  const events = transactionEvents(sale);
  const recent = events.slice(-RECENT_EVENT_COUNT);
  const code = <span>{sale.saleNumber}</span>;

  return (
    <RecordDetailBody>
      <RecordSummaryCard
        ariaLabel={sale.saleNumber}
        badge={<SummaryBadge summary={transactionStatusSummary(sale)} />}
        title={sale.invoiceNumber ? <span>{sale.invoiceNumber}</span> : code}
        subtitle={
          <>
            {dateTime(sale.createdAt)}
            {sale.completedOnDifferentBusinessDate && sale.finalizedAt ? (
              <>
                {' · '}
                {copy('Completed on')} {dateTime(sale.finalizedAt)}
              </>
            ) : null}
            {sale.invoiceNumber ? (
              <>
                {' · '}
                {copy('Code')} {code}
              </>
            ) : null}
          </>
        }
        asideLabel={copy('Total')}
        asideValue={formatMoney(sale.totalAmount, sale.currency)}
        person={
          sale.customer
            ? {
                label: copy('Customer'),
                name: sale.customer.name,
                trailing:
                  sale.customer.type === 'MEMBER' ? (
                    <DBadge variant="info">{copy('Member')}</DBadge>
                  ) : null,
              }
            : undefined
        }
      />

      <TransactionItemsSection
        sale={sale}
        adjustmentsByLine={breakdown.byLine}
        footer={
          <div className="border-t border-[var(--color-border)]">
            <TransactionFinancialSummary
              sale={sale}
              copy={copy}
              formatMoney={formatMoney}
              formatQuantity={formatQuantity}
              breakdown={breakdown}
            />
          </div>
        }
      />

      <TransactionPaymentsSection sale={sale} onCorrectPayment={onCorrectPayment} />

      {membership ? (
        <TransactionMembershipSection membership={membership} currency={sale.currency} />
      ) : null}

      {sale.reversal ? (
        <RecordCard title={copy('Transaction cancellation')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <RecordInfoTile label={copy('Reason')} value={sale.reversal.reason} />
            <RecordInfoTile
              label={copy('Cancelled on')}
              value={dateTime(sale.reversal.reversedAt)}
            />
            <RecordInfoTile label={copy('Cancelled by')} value={sale.reversal.reversedBy ?? '-'} />
            {/* Cancelling the Sale and returning money are separate facts; show what really happened. */}
            <RecordInfoTile
              label={copy('Money returned to the customer')}
              value={copy(reversalRefundOutcome(sale))}
            />
          </div>
        </RecordCard>
      ) : null}

      <RecordCard title={copy('Details')} ariaLabel={copy('Details')}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <RecordFact label={copy('Transaction number')}>
            <span className="font-mono">{sale.saleNumber}</span>
          </RecordFact>
          {sale.invoiceNumber ? (
            <RecordFact label={copy('Invoice')}>
              <span className="font-mono">{sale.invoiceNumber}</span>
            </RecordFact>
          ) : null}
          <RecordFact label={copy('Created on')}>{dateTime(sale.createdAt)}</RecordFact>
          {sale.finalizedAt ? (
            <RecordFact label={copy('Completed on')}>{dateTime(sale.finalizedAt)}</RecordFact>
          ) : null}
          {sale.promotionCode ? (
            <RecordFact label={copy('Promotion code')}>
              <span className="font-mono">{sale.promotionCode}</span>
            </RecordFact>
          ) : null}
        </dl>
      </RecordCard>

      <RecordCard title={copy('History')} flush aside={`${events.length} ${copy('events count')}`}>
        <div className="p-4 pb-2">
          <RecordTimeline steps={eventSteps(recent, copy, formatMoney, sale.currency, dateTime)} />
        </div>
        {events.length > recent.length ? (
          <button
            type="button"
            onClick={onShowHistory}
            className="w-full border-t border-[var(--color-border)] px-4 py-3 text-center text-[13px] font-semibold text-[var(--color-brand)] hover:underline"
          >
            {copy('View all history')}
          </button>
        ) : null}
      </RecordCard>
    </RecordDetailBody>
  );
}

/** The refund outcome of a cancelled-after-completion Sale, from the recorded payment facts only. */
function reversalRefundOutcome(sale: Sale): string {
  const { kind } = paymentSummary(sale);
  return kind === 'REFUNDED'
    ? 'Fully refunded'
    : kind === 'PARTIALLY_REFUNDED'
      ? 'Partly refunded'
      : 'No refund recorded';
}
