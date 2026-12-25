import { DButton, DDialog } from '@digvation/ui';
import { Building2, Coins, Hash, Landmark, Pencil, UserRound } from 'lucide-react';

import { RecordInfoTile, RecordPanel } from '../../../shared/ui/record-dialog';
import type { FinancialAccount } from '../api/financial-accounts-api';
import { useFinancialAccountsLocalization } from '../localization/use-financial-accounts-localization';
import { ACCOUNT_TYPE_LABELS, destinationFieldCopy } from '../model/financial-account-model';
import { FinancialSectionTitle } from './financial-accounts-shared';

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
  const { copy } = useFinancialAccountsLocalization();
  if (!account) return null;
  const destination = destinationFieldCopy(account.type);
  const typeLabel = copy(ACCOUNT_TYPE_LABELS[account.type]);
  const iconClass = 'size-3.5';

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
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(account)}>
              {copy('Edit account')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <FinancialSectionTitle>{copy('Account information')}</FinancialSectionTitle>
          <div className="mt-4 space-y-3">
            <RecordInfoTile
              label={copy('Account name')}
              icon={<Building2 className={iconClass} aria-hidden="true" />}
              value={account.name}
            />
            <RecordInfoTile
              label={copy('Account code')}
              icon={<Hash className={iconClass} aria-hidden="true" />}
              value={account.code}
              mono
            />
            <RecordInfoTile
              label={copy('Account type')}
              icon={<Landmark className={iconClass} aria-hidden="true" />}
              value={typeLabel}
            />
            <RecordInfoTile
              label={copy('Currency')}
              icon={<Coins className={iconClass} aria-hidden="true" />}
              value={account.currency}
            />
          </div>
        </RecordPanel>

        <RecordPanel>
          <FinancialSectionTitle>
            {copy(destination ? destination.section : 'Destination details')}
          </FinancialSectionTitle>
          {destination ? (
            <div className="mt-4 space-y-3">
              <RecordInfoTile
                label={copy(destination.institution)}
                icon={<Building2 className={iconClass} aria-hidden="true" />}
                value={account.institutionName}
              />
              <RecordInfoTile
                label={copy(destination.reference)}
                icon={<Hash className={iconClass} aria-hidden="true" />}
                value={account.accountReference}
                mono
              />
              <RecordInfoTile
                label={copy(destination.holder)}
                icon={<UserRound className={iconClass} aria-hidden="true" />}
                value={account.accountHolderName}
              />
            </div>
          ) : (
            <p className="mt-3 text-sm text-[var(--color-text-muted)]">
              {copy('Cash is held on site. No bank or provider details are needed.')}
            </p>
          )}
        </RecordPanel>
      </div>
    </DDialog>
  );
}
