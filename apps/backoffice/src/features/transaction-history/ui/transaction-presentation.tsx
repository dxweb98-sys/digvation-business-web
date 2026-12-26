import { DBadge } from '@digvation/ui';

import { useTransactionHistoryLocalization } from '../localization/use-transaction-history-localization';
import type { TransactionSummary } from '../model/transaction-summary';

/** One business-facing state as a single badge. */
export function SummaryBadge({ summary }: { summary: TransactionSummary<string> }) {
  const { copy } = useTransactionHistoryLocalization();
  return (
    <DBadge variant={summary.variant}>
      <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 rounded-full bg-current" />
      {copy(summary.label)}
    </DBadge>
  );
}
