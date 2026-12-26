import { DButton, DDialog } from '@digvation/ui';

import type { RecordTimelineStep } from '../../../shared/ui/record-detail';
import { useTransactionHistoryLocalization } from '../localization/use-transaction-history-localization';
import { transactionEvents, type TransactionEvent } from '../model/transaction-timeline';
import type { Sale } from '../api/transaction-history-api';

/** Timeline steps of transaction events: name (with money moved) and when, by whom. */
export function eventSteps(
  events: readonly TransactionEvent[],
  copy: (key: string) => string,
  formatMoney: (amount: string, currency: string) => string,
  currency: string,
  dateTime: (value: string) => string,
): RecordTimelineStep[] {
  return events.map((event) => ({
    tone: event.tone,
    title: event.amount
      ? `${copy(event.title)} ${formatMoney(event.amount, currency)}`
      : copy(event.title),
    detail: [dateTime(event.at), event.actor].filter(Boolean).join(' · '),
  }));
}

/** Every event of one transaction, opened from the detail's History summary. */
export function TransactionHistoryDialog({
  open,
  sale,
  onClose,
}: {
  open: boolean;
  sale: Sale;
  onClose: () => void;
}) {
  const { copy, formatDate, formatMoney } = useTransactionHistoryLocalization();
  const events = transactionEvents(sale);

  return (
    <DDialog
      open={open}
      onClose={onClose}
      size="md"
      title={copy('Transaction history')}
      description={`${events.length} ${copy('events count')}`}
      footer={
        <div className="flex justify-end">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
        </div>
      }
    >
      <ol>
        {events.map((event, index) => {
          const at = new Date(event.at);
          const last = index === events.length - 1;
          return (
            <li key={index} className="flex gap-4">
              <div className="w-24 shrink-0 pt-0.5 text-xs leading-5 tabular-nums text-[var(--color-text-muted)]">
                <p>{formatDate(at, { dateStyle: 'medium' })}</p>
                <p>{formatDate(at, { timeStyle: 'short' })}</p>
              </div>
              <div aria-hidden="true" className="flex w-2.5 shrink-0 flex-col items-center pt-2">
                <span
                  className={`size-2.5 rounded-full ${
                    last ? 'bg-[var(--color-brand)]' : 'bg-[var(--color-text-muted)]/40'
                  }`}
                />
                {last ? null : <span className="mt-1.5 w-px flex-1 bg-[var(--color-border)]" />}
              </div>
              <div className={`min-w-0 ${last ? '' : 'pb-7'}`}>
                <p className="text-sm font-semibold leading-6 text-[var(--color-text)]">
                  {event.amount
                    ? `${copy(event.title)} ${formatMoney(event.amount, sale.currency)}`
                    : copy(event.title)}
                </p>
                {event.actor ? (
                  <p className="text-xs leading-5 text-[var(--color-text-muted)]">{event.actor}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </DDialog>
  );
}
