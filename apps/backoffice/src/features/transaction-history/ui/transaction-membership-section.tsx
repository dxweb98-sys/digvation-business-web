import { DInfoNote } from '@digvation/ui';

import { RecordCard, RecordFact } from '../../../shared/ui/record-detail';
import { useTransactionHistoryLocalization } from '../localization/use-transaction-history-localization';
import type { MembershipPresentation } from '../model/transaction-loyalty';

/** Member and point facts of the transaction; rendered only for a member Sale. */
export function TransactionMembershipSection({
  membership,
  currency,
}: {
  membership: MembershipPresentation;
  currency: string;
}) {
  const { copy, formatMoney, formatQuantity } = useTransactionHistoryLocalization();
  const points = (value: string) => `${formatQuantity(value)} ${copy('points')}`;
  const { earned } = membership;
  const muted = (text: string) => (
    <span className="font-normal text-[var(--color-text-muted)]">{text}</span>
  );

  return (
    <RecordCard title={copy('Membership & points')}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <RecordFact label={copy('Member')} wide>
          {membership.memberName}
        </RecordFact>
        <RecordFact label={copy('Points used')}>
          {membership.redeemed ? points(membership.redeemed.points) : muted(copy('Not used'))}
        </RecordFact>
        {membership.redeemed ? (
          <RecordFact label={copy('Redemption value')}>
            <span className="text-[var(--color-danger)]">
              −{formatMoney(membership.redeemed.amount, currency)}
            </span>
          </RecordFact>
        ) : null}
        <RecordFact
          label={copy(earned.kind === 'ESTIMATED' ? 'Estimated points' : 'Points earned')}
        >
          {earned.kind === 'NONE' ? muted(copy('No points earned')) : points(earned.points)}
        </RecordFact>
        {membership.balanceAfter ? (
          <RecordFact label={copy('Balance after transaction')}>
            {points(membership.balanceAfter)}
          </RecordFact>
        ) : null}
      </dl>
      {earned.kind === 'ESTIMATED' ? (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          {copy('Final points are recorded when the transaction is completed.')}
        </p>
      ) : null}
      {membership.reversed ? (
        <DInfoNote variant="warning" className="mt-3">
          {copy(
            'This transaction was reversed; the points it earned and used have been compensated.',
          )}
        </DInfoNote>
      ) : null}
    </RecordCard>
  );
}
