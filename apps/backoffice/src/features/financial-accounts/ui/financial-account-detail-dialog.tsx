import { DButton, DDialog } from '@digvation/ui';

import {
  RecordCard,
  RecordDetailBody,
  RecordFact,
  RecordStatusBadge,
  RecordSummaryCard,
  RecordTimeline,
} from '../../../shared/ui/record-detail';
import type { FinancialAccount } from '../api/financial-accounts-api';
import { useFinancialAccountsLocalization } from '../localization/use-financial-accounts-localization';
import { ACCOUNT_TYPE_LABELS, destinationFieldCopy } from '../model/financial-account-model';

export function FinancialAccountDetailDialog({
  account,
  canUpdate,
  onClose,
  onEdit,
}: {
  account: FinancialAccount | null;
  canUpdate: boolean;
  onClose: () => void;
  onEdit: (account: FinancialAccount) => void;
}) {
  const { copy, formatDate } = useFinancialAccountsLocalization();
  if (!account) return null;
  const destination = destinationFieldCopy(account.type);
  const active = account.status === 'ACTIVE';
  const stamp = (value: string) =>
    formatDate(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });
  const steps = [
    { tone: 'neutral', title: copy('Account created'), detail: stamp(account.createdAt) },
    { tone: 'success', title: copy('Last updated'), detail: stamp(account.updatedAt) },
  ] as const;

  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      title={copy('Financial account details')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canUpdate ? (
            <DButton onClick={() => onEdit(account)}>{copy('Edit account')}</DButton>
          ) : null}
        </div>
      }
    >
      <RecordDetailBody>
        <RecordSummaryCard
          ariaLabel={account.name}
          badge={
            <RecordStatusBadge variant={active ? 'success' : 'secondary'}>
              {copy(active ? 'Active' : 'Inactive')}
            </RecordStatusBadge>
          }
          title={account.name}
          subtitle={[account.code, copy(ACCOUNT_TYPE_LABELS[account.type])]
            .filter(Boolean)
            .join(' · ')}
          asideLabel={copy('Currency')}
          asideValue={account.currency}
          person={
            destination && account.accountHolderName
              ? { label: copy(destination.holder), name: account.accountHolderName }
              : undefined
          }
        />

        <RecordCard title={copy(destination ? destination.section : 'Destination details')}>
          {destination ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <RecordFact label={copy(destination.institution)}>
                {account.institutionName ?? '-'}
              </RecordFact>
              <RecordFact label={copy(destination.reference)}>
                {account.accountReference ?? '-'}
              </RecordFact>
              <RecordFact label={copy('Account code')}>{account.code ?? '-'}</RecordFact>
            </dl>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">
              {copy('Cash is held on site. No bank or provider details are needed.')}
            </p>
          )}
        </RecordCard>

        <RecordCard
          title={copy('Account history')}
          aside={`${steps.length} ${copy('events count')}`}
        >
          <RecordTimeline steps={steps} />
        </RecordCard>
      </RecordDetailBody>
    </DDialog>
  );
}
