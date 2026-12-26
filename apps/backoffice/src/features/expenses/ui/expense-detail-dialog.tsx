import { DButton, DDialog } from '@digvation/ui';

import {
  RecordCard,
  RecordDetailBody,
  RecordFact,
  RecordStatusBadge,
  RecordSummaryCard,
  RecordTimeline,
  type RecordDetailTone,
  type RecordTimelineStep,
} from '../../../shared/ui/record-detail';
import type { Expense } from '../api/expense-api';
import { useExpensesLocalization } from '../localization/use-expenses-localization';
import {
  actorDisplayName,
  expenseCategoryLabel,
  expenseDescription,
  expenseStatusBadgeVariant,
  expenseStatusLabel,
} from '../model/expense-model';

export function ExpenseDetailDialog({
  expense,
  multiLocation,
  onClose,
}: {
  expense: Expense | null;
  multiLocation: boolean;
  onClose: () => void;
}) {
  const { copy, labels, formatDate, formatMoney } = useExpensesLocalization();
  if (!expense) return null;

  const fill = (key: string, name: string) => copy(key).replace('{name}', name);
  const notSet = copy('Not set');
  const requester = actorDisplayName(expense.createdBy, notSet);
  const decidedAt = expense.approvedAt ?? expense.rejectedAt;
  const decider = actorDisplayName(
    expense.approvedAt ? expense.approvedBy : expense.rejectedBy,
    notSet,
  );
  const decisionTime = decidedAt
    ? formatDate(new Date(decidedAt), { dateStyle: 'medium', timeStyle: 'short' })
    : undefined;
  const tone: RecordDetailTone =
    expense.status === 'APPROVED'
      ? 'success'
      : expense.status === 'REJECTED'
        ? 'danger'
        : 'warning';

  const steps: RecordTimelineStep[] = [
    { tone: 'neutral', title: fill('Expense requested by', requester) },
  ];
  if (decidedAt)
    steps.push({
      tone,
      title: fill(expense.approvedAt ? 'Expense approved by' : 'Expense rejected by', decider),
      detail: decisionTime,
    });

  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      title={copy('Expense details')}
      footer={
        <div className="flex justify-end">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
        </div>
      }
    >
      <RecordDetailBody>
        <RecordSummaryCard
          ariaLabel={copy('Expense details')}
          badge={
            <RecordStatusBadge variant={expenseStatusBadgeVariant(expense.status)}>
              {expenseStatusLabel(expense.status, copy)}
            </RecordStatusBadge>
          }
          title={expenseCategoryLabel(expense.categoryCode, labels)}
          subtitle={[
            formatDate(new Date(expense.occurredAt), { dateStyle: 'medium' }),
            multiLocation ? expense.sellingLocationName : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          asideLabel={copy('Amount')}
          asideValue={formatMoney(expense.amount, expense.currency)}
          person={{ label: copy('Requested by'), name: requester }}
        />

        <RecordCard title={copy('Expense details section')}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <RecordFact label={copy('Source account')}>{expense.financialAccountName}</RecordFact>
            {decidedAt ? (
              <RecordFact label={copy(expense.approvedAt ? 'Approved by' : 'Rejected by')}>
                {decider}
              </RecordFact>
            ) : null}
            <RecordFact label={copy('Description')} wide>
              {expenseDescription(expense.note)}
            </RecordFact>
            {expense.rejectedAt && expense.rejectionNote?.trim() ? (
              <RecordFact label={copy('Rejection note')} wide>
                {expense.rejectionNote.trim()}
              </RecordFact>
            ) : null}
          </dl>
        </RecordCard>

        <RecordCard
          title={copy('Expense history')}
          aside={`${steps.length} ${copy('events count')}`}
        >
          <RecordTimeline steps={steps} />
        </RecordCard>
      </RecordDetailBody>
    </DDialog>
  );
}
