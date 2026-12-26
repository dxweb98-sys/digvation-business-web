import { DButton, DDialog } from '@digvation/ui';

import {
  RecordDetailSection,
  RecordFact,
  RecordPerson,
  RecordStatTile,
  RecordStatTiles,
  RecordStatusBanner,
  RecordTimeline,
  type RecordDetailTone,
  type RecordTimelineStep,
} from '../../../shared/ui/record-detail';
import type { Expense } from '../api/expense-api';
import { useExpensesLocalization } from '../localization/use-expenses-localization';
import { actorDisplayName, expenseCategoryLabel, expenseDescription } from '../model/expense-model';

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
      size="md"
      title={copy('Expense details')}
      footer={
        <div className="flex justify-end">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-6">
        <RecordStatusBanner
          tone={tone}
          title={copy(
            expense.status === 'PENDING'
              ? 'Awaiting approval'
              : expense.status === 'APPROVED'
                ? 'Approved'
                : 'Rejected',
          )}
          detail={
            decidedAt
              ? `${fill('By {name}', decider)}, ${decisionTime}`
              : fill('Expense requested by', requester)
          }
          {...(expense.rejectedAt && expense.rejectionNote?.trim()
            ? { note: expense.rejectionNote.trim() }
            : {})}
        />

        <h2 className="text-xl font-bold text-[var(--color-text)]">
          {expenseCategoryLabel(expense.categoryCode, labels)}
        </h2>

        <RecordStatTiles>
          <RecordStatTile
            label={copy('Amount')}
            value={formatMoney(expense.amount, expense.currency)}
          />
          <RecordStatTile
            label={copy('Date')}
            value={formatDate(new Date(expense.occurredAt), { dateStyle: 'medium' })}
          />
          <RecordStatTile label={copy('Source account')} value={expense.financialAccountName} />
        </RecordStatTiles>

        <RecordDetailSection title={copy('Expense details section')}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <RecordFact label={copy('Requested by')}>
              <RecordPerson name={requester} />
            </RecordFact>
            {decidedAt ? (
              <RecordFact label={copy(expense.approvedAt ? 'Approved by' : 'Rejected by')}>
                <RecordPerson name={decider} />
              </RecordFact>
            ) : null}
            {multiLocation ? (
              <RecordFact label={copy('Location')}>{expense.sellingLocationName}</RecordFact>
            ) : null}
            <RecordFact label={copy('Description')} wide>
              {expenseDescription(expense.note)}
            </RecordFact>
          </dl>
        </RecordDetailSection>

        <RecordDetailSection title={copy('Expense history')}>
          <RecordTimeline steps={steps} />
        </RecordDetailSection>
      </div>
    </DDialog>
  );
}
