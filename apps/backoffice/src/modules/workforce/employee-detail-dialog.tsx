import { DButton, DDataTable, DDialog, DSkeleton, type TableColumn } from '@digvation/ui';
import { Clock, Pencil, Scissors, ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  serviceEligibilityBlocker,
  serviceEligibilityBlockerCopy,
  type ServiceEligibilityBlocker,
} from './employee-editor-model';
import type { Employee, EmployeeDetail, EmployeeStatusHistoryEntry } from './employees-api';
import { useWorkforceLocalization } from './workforce-localization';
import { EmployeeIdentity, WorkforcePanel } from './workforce-surfaces';

export function EmployeeDetailDialog({
  open,
  employee,
  isLoading,
  isError,
  onClose,
  onEdit,
}: {
  open: boolean;
  employee: EmployeeDetail | undefined;
  isLoading: boolean;
  isError: boolean;
  onClose: () => void;
  /** Offered only to users who may update employees. */
  onEdit?: (employee: Employee) => void;
}) {
  const { copy, formatDate } = useWorkforceLocalization();
  const blocker = employee ? serviceEligibilityBlocker(employee) : null;
  const canPerformServices = Boolean(employee?.canPerformServices) && blocker === null;

  return (
    <DDialog
      open={open}
      onClose={onClose}
      size="xl"
      ariaLabel={copy('Employee details')}
      title={copy('Employee details')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {employee && onEdit ? (
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(employee)}>
              {copy('Edit employee')}
            </DButton>
          ) : null}
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-4">
          <DSkeleton className="h-36 w-full" />
          <DSkeleton className="h-44 w-full" />
        </div>
      ) : isError ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          {copy('Could not load employee details.')}
        </p>
      ) : (
        employee && (
          <div className="space-y-5">
            <WorkforcePanel className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-5">
                <EmployeeIdentity employee={employee} size="lg" />
                <div className="flex flex-col sm:items-end sm:text-right">
                  <p className="text-xs text-[var(--color-text-muted)]">{copy('Joined')}</p>
                  <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
                    {formatJoinedOn(employee.joinedOn, formatDate, copy)}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 divide-x divide-[var(--color-border)] border-t border-[var(--color-border)] pt-4">
                <DetailFact
                  label={copy('Service assignment')}
                  icon={<Scissors className="size-3.5" aria-hidden="true" />}
                  value={copy(
                    canPerformServices ? 'Can perform services' : 'Cannot perform services',
                  )}
                  note={
                    !canPerformServices && blocker
                      ? copy(serviceEligibilityBlockerCopy[blocker as ServiceEligibilityBlocker])
                      : undefined
                  }
                />
                <DetailFact
                  label={copy('Product sales')}
                  icon={<ShoppingBag className="size-3.5" aria-hidden="true" />}
                  value={copy(
                    employee.canSellProducts ? 'Can sell products' : 'Cannot sell products',
                  )}
                />
                <DetailFact
                  label={copy('Tenure')}
                  icon={<Clock className="size-3.5" aria-hidden="true" />}
                  value={formatTenure(employee.joinedOn, copy)}
                />
              </div>
            </WorkforcePanel>

            <WorkforcePanel>
              <div className="border-b border-[var(--color-border)] px-4 pt-3">
                <div role="tablist" aria-label={copy('Employee details')} className="flex">
                  <button
                    type="button"
                    role="tab"
                    aria-selected="true"
                    className="border-b-2 border-[var(--color-brand)] px-3 py-2 text-sm font-medium text-[var(--color-brand)]"
                  >
                    {copy('Lifecycle history')}
                  </button>
                </div>
              </div>
              <div role="tabpanel" aria-label={copy('Lifecycle history')} className="p-4">
                <LifecycleHistory employee={employee} copy={copy} formatDate={formatDate} />
              </div>
            </WorkforcePanel>
          </div>
        )
      )}
    </DDialog>
  );
}

function DetailFact({
  label,
  value,
  icon,
  note,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  note?: string | undefined;
}) {
  return (
    <div className="min-w-0 px-4 first:pl-0">
      <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 break-words text-sm font-semibold text-[var(--color-text)]">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{note}</p> : null}
    </div>
  );
}

function LifecycleHistory({
  employee,
  copy,
  formatDate,
}: {
  employee: EmployeeDetail;
  copy: (value: string) => string;
  formatDate: (value: Date, options?: Intl.DateTimeFormatOptions) => string;
}) {
  const events = lifecycleEvents(employee).sort((left, right) =>
    left.occurredAt.localeCompare(right.occurredAt),
  );
  const columns: TableColumn<LifecycleEvent>[] = [
    {
      key: 'event',
      label: copy('Event'),
      render: (event) =>
        copy(
          event.event === 'JOINED'
            ? 'Joined'
            : event.event === 'DEACTIVATED'
              ? 'Deactivated'
              : 'Reactivated',
        ),
    },
    {
      key: 'occurredAt',
      label: copy('Date / Time'),
      render: (event) =>
        formatDate(new Date(event.occurredAt), {
          dateStyle: 'medium',
          timeStyle: event.event === 'JOINED' ? undefined : 'short',
        }),
    },
    {
      key: 'reason',
      label: copy('Reason'),
      render: (event) => event.reason ?? copy('Not set'),
    },
    {
      key: 'actor',
      label: copy('Changed by'),
      render: (event) =>
        event.actorDisplayName ?? copy(event.actorKind === 'machine' ? 'System' : 'Not set'),
    },
  ];
  return (
    <DDataTable
      columns={columns}
      data={events}
      rowKey="id"
      emptyMessage={copy('No employee history is available.')}
    />
  );
}

interface LifecycleEvent {
  id: string;
  event: 'JOINED' | 'DEACTIVATED' | 'REACTIVATED';
  occurredAt: string;
  reason: string | null;
  actorId: string | null;
  actorKind: string | null;
  actorDisplayName: string | null;
}

function lifecycleEvents(employee: EmployeeDetail): LifecycleEvent[] {
  const joined = employee.joinedOn
    ? [
        {
          id: `joined-${employee.id}`,
          event: 'JOINED' as const,
          occurredAt: `${employee.joinedOn}T00:00:00`,
          reason: null,
          actorId: null,
          actorKind: null,
          actorDisplayName: null,
        },
      ]
    : [];
  return [...joined, ...employee.statusHistory.map(historyEvent)];
}

export function historyEvent(entry: EmployeeStatusHistoryEntry): LifecycleEvent {
  return {
    id: entry.id,
    event: entry.newStatus === 'INACTIVE' ? 'DEACTIVATED' : 'REACTIVATED',
    occurredAt: entry.transitionedAt,
    reason: entry.reason,
    actorId: entry.actorId,
    actorKind: entry.actorKind,
    actorDisplayName: entry.actor?.displayName ?? null,
  };
}

function formatJoinedOn(
  joinedOn: string | null,
  formatDate: (value: Date, options?: Intl.DateTimeFormatOptions) => string,
  copy: (value: string) => string,
) {
  return joinedOn
    ? formatDate(new Date(`${joinedOn}T00:00:00`), { dateStyle: 'medium' })
    : copy('Not set');
}

function formatTenure(joinedOn: string | null, copy: (value: string) => string) {
  if (!joinedOn) return copy('Not set');
  const [year = 0, month = 0, day = 0] = joinedOn.split('-').map(Number);
  const joined = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (joined > today) return copy('Not set');
  let years = today.getFullYear() - joined.getFullYear();
  let cursor = addCalendarMonths(joined, years * 12);
  if (cursor > today) {
    years -= 1;
    cursor = addCalendarMonths(joined, years * 12);
  }
  let months =
    (today.getFullYear() - cursor.getFullYear()) * 12 + today.getMonth() - cursor.getMonth();
  cursor = addCalendarMonths(cursor, months);
  if (cursor > today) {
    months -= 1;
    cursor = addCalendarMonths(cursor, months);
  }
  const days = Math.round((today.getTime() - cursor.getTime()) / 86_400_000);
  const parts = [
    years && `${years} ${copy(years === 1 ? 'year' : 'years')}`,
    months && `${months} ${copy(months === 1 ? 'month' : 'months')}`,
  ].filter(Boolean);
  if (parts.length === 0 && days) return `${days} ${copy(days === 1 ? 'day' : 'days')}`;
  return parts.join(' ') || `0 ${copy('days')}`;
}

function addCalendarMonths(date: Date, months: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  return new Date(
    target.getFullYear(),
    target.getMonth(),
    Math.min(date.getDate(), new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()),
  );
}
