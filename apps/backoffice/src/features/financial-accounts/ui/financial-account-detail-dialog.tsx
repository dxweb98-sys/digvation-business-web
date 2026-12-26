import { DButton, DDialog } from '@digvation/ui';
import { Pencil } from 'lucide-react';

import {
  RecordDetailSection,
  RecordFact,
  RecordStatTile,
  RecordStatTiles,
  RecordStatusBanner,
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

  return (
    <DDialog
      open
      onClose={onClose}
      size="md"
      title={copy('Financial account details')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canUpdate ? (
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(account)}>
              {copy('Edit account')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-6">
        <RecordStatusBanner
          tone={active ? 'success' : 'neutral'}
          title={copy(active ? 'Active' : 'Inactive')}
          detail={copy(active ? 'Can receive payments' : 'Cannot receive payments')}
        />

        <h2 className="text-xl font-bold text-[var(--color-text)]">{account.name}</h2>

        <RecordStatTiles>
          <RecordStatTile label={copy('Account code')} value={account.code ?? '-'} />
          <RecordStatTile
            label={copy('Account type')}
            value={copy(ACCOUNT_TYPE_LABELS[account.type])}
          />
          <RecordStatTile label={copy('Currency')} value={account.currency} />
        </RecordStatTiles>

        <RecordDetailSection
          title={copy(destination ? destination.section : 'Destination details')}
        >
          {destination ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <RecordFact label={copy(destination.institution)}>
                {account.institutionName ?? '-'}
              </RecordFact>
              <RecordFact label={copy(destination.reference)}>
                {account.accountReference ?? '-'}
              </RecordFact>
              <RecordFact label={copy(destination.holder)} wide>
                {account.accountHolderName ?? '-'}
              </RecordFact>
            </dl>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">
              {copy('Cash is held on site. No bank or provider details are needed.')}
            </p>
          )}
        </RecordDetailSection>

        <RecordDetailSection title={copy('Account history')}>
          <RecordTimeline
            steps={[
              { tone: 'neutral', title: copy('Account created'), detail: stamp(account.createdAt) },
              { tone: 'brand', title: copy('Last updated'), detail: stamp(account.updatedAt) },
            ]}
          />
        </RecordDetailSection>
      </div>
    </DDialog>
  );
}
