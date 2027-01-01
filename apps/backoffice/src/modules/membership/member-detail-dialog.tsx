import {
  DButton,
  DDataTable,
  DDialog,
  DInfoNote,
  DSkeleton,
  type TableColumn,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { Image as ImageIcon, Pencil } from 'lucide-react';

import { RecordPanel } from '../../shared/ui/record-dialog';
import type { Ledger, Member, MembersApi } from './members-api';
import { membershipCopy } from './membership-copy';
import { MemberStatusBadge } from './membership-surfaces';
import { toNationalMemberPhone } from './member-phone';

export const memberQueryKeys = {
  all: ['memberships'] as const,
  detail: (id: string) => ['memberships', 'detail', id] as const,
  balance: (id: string) => ['memberships', 'balance', id] as const,
  history: (id: string) => ['memberships', 'history', id] as const,
};

/**
 * Read-only Member detail. Loyalty balance and history are read only with Loyalty permission and
 * are shown exactly as Runtime returns them.
 */
export function MemberDetailDialog({
  memberId,
  api,
  canViewLoyalty,
  canEdit,
  canAdjustPoints = false,
  formatDateTime,
  onEdit,
  onAdjustPoints,
  onClose,
}: {
  memberId: string;
  api: Pick<MembersApi, 'get' | 'balance' | 'history'>;
  canViewLoyalty: boolean;
  canEdit: boolean;
  /** Loyalty Points capability plus loyalty:configure; Runtime enforces it regardless. */
  canAdjustPoints?: boolean;
  formatDateTime: (value: string) => string;
  onEdit: (member: Member) => void;
  onAdjustPoints?: (member: Member) => void;
  onClose: () => void;
}) {
  const copy = membershipCopy();
  const detail = useQuery({
    queryKey: memberQueryKeys.detail(memberId),
    queryFn: () => api.get(memberId),
  });
  const balance = useQuery({
    queryKey: memberQueryKeys.balance(memberId),
    queryFn: () => api.balance(memberId),
    enabled: canViewLoyalty,
  });
  const history = useQuery({
    queryKey: memberQueryKeys.history(memberId),
    queryFn: () => api.history(memberId),
    enabled: canViewLoyalty,
  });
  const member = detail.data;

  const columns: TableColumn<Ledger>[] = [
    {
      key: 'type',
      label: copy.historyType,
      render: (entry) =>
        entry.type === 'Opening balance'
          ? copy.ledgerOpeningBalance
          : entry.type === 'Imported points'
            ? copy.ledgerImportPoints
            : entry.type === 'Manual adjustment'
              ? copy.ledgerManualAdjustment
              : entry.type === 'Points expired'
                ? copy.ledgerPointExpiry
                : entry.type,
    },
    {
      key: 'createdAt',
      label: copy.historyDate,
      render: (entry) =>
        entry.effectiveAt
          ? `${formatDateTime(entry.effectiveAt)} ${entry.effectiveTimezone ?? ''}`
          : formatDateTime(entry.createdAt),
    },
    { key: 'reason', label: copy.ledgerReason, render: (entry) => entry.reason || '-' },
    {
      key: 'pointsDelta',
      label: copy.historyPoints,
      render: (entry) =>
        entry.pointsDelta.startsWith('-') ? entry.pointsDelta : `+${entry.pointsDelta}`,
    },
    { key: 'balanceAfter', label: copy.balanceAfter, render: (entry) => entry.balanceAfter },
  ];

  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      title={copy.detailTitle}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {canAdjustPoints && onAdjustPoints && member ? (
            <DButton variant="outline" onClick={() => onAdjustPoints(member)}>
              {copy.adjustPoints}
            </DButton>
          ) : null}
          <DButton variant="outline" onClick={onClose}>
            {copy.close}
          </DButton>
          {canEdit && member ? (
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(member)}>
              {copy.editCustomer}
            </DButton>
          ) : null}
        </div>
      }
    >
      {member ? (
        <div className="space-y-5">
          <RecordPanel className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="grid size-20 shrink-0 place-items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                  <ImageIcon aria-hidden="true" className="size-8 text-[var(--color-text-muted)]" />
                </div>
                <div className="min-w-0">
                  <span className="rounded-md bg-[var(--color-brand)]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-brand)]">
                    {member.memberNumber}
                  </span>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-xl font-semibold tracking-tight text-[var(--color-text)]">
                      {member.customer.name}
                    </h2>
                    <MemberStatusBadge status={member.status} />
                  </div>
                  <p className="mt-1 text-sm text-[var(--color-text)]">
                    {toNationalMemberPhone(member.customer.phoneE164)}
                  </p>
                </div>
              </div>
              {canViewLoyalty ? (
                <div className="flex min-w-[9.5rem] flex-col items-center rounded-2xl border border-[var(--color-brand)]/20 bg-[var(--color-brand)]/[0.07] px-4 py-3 text-center">
                  <p className="text-xs text-[var(--color-text-muted)]">{copy.pointBalance}</p>
                  <p className="text-3xl font-bold tabular-nums tracking-tight text-[var(--color-brand)]">
                    {balance.data ? balance.data.pointsBalance : '-'}
                  </p>
                </div>
              ) : null}
            </div>
          </RecordPanel>

          {canViewLoyalty ? (
            <RecordPanel padded={false}>
              <div className="border-b border-[var(--color-border)] px-4 pt-2">
                <div role="tablist" aria-label={copy.pointHistory} className="flex">
                  <button
                    type="button"
                    role="tab"
                    aria-selected="true"
                    className="border-b-2 border-[var(--color-brand)] px-3 py-2 text-sm font-medium text-[var(--color-brand)]"
                  >
                    {copy.pointHistory}
                  </button>
                </div>
              </div>
              <div role="tabpanel" aria-label={copy.pointHistory} className="p-3">
                {history.isError ? (
                  <div role="alert" className="space-y-3">
                    <DInfoNote variant="danger" title={copy.historyError}>
                      {copy.historyErrorHint}
                    </DInfoNote>
                    <DButton variant="outline" onClick={() => void history.refetch()}>
                      {copy.retry}
                    </DButton>
                  </div>
                ) : (
                  <DDataTable
                    columns={columns}
                    data={history.data ?? []}
                    loading={history.isLoading}
                    rowKey="id"
                    emptyMessage={copy.noPointHistory}
                  />
                )}
              </div>
            </RecordPanel>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3" aria-label={copy.loadingDetail}>
          <DSkeleton className="h-20 w-full" />
          <DSkeleton className="h-32 w-full" />
        </div>
      )}
    </DDialog>
  );
}
