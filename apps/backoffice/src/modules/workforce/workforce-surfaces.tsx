import { DBadge } from '@digvation/ui';
import { Briefcase, Image as ImageIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  serviceEligibilityBlocker,
  serviceEligibilityBlockerCopy,
  type ServiceEligibilityBlocker,
} from './employee-editor-model';
import type { Employee } from './employees-api';
import { useWorkforceLocalization } from './workforce-localization';

/* Workforce-owned composition in the accepted Backoffice dialog language (see Catalog). */

export function WorkforcePanel({
  children,
  ariaLabel,
  className = '',
}: {
  children: ReactNode;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

export function WorkforcePanelHeader({
  title,
  description,
}: {
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="border-b border-[var(--color-border)] px-5 py-4">
      <h3 className="text-sm font-bold text-[var(--color-text)]">{title}</h3>
      {description ? (
        <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
      ) : null}
    </div>
  );
}

/** Photo tile, code, name with status and position: the identity block of Detail and the status dialog. */
export function EmployeeIdentity({
  employee,
  size = 'md',
}: {
  employee: Pick<Employee, 'code' | 'displayName' | 'status' | 'position'>;
  size?: 'md' | 'lg';
}) {
  const { copy } = useWorkforceLocalization();
  const large = size === 'lg';
  return (
    <div className="flex min-w-0 items-center gap-4">
      <div
        className={`grid shrink-0 place-items-center border border-[var(--color-border)] bg-[var(--color-surface-muted)] ${
          large ? 'size-20 rounded-2xl' : 'size-14 rounded-xl'
        }`}
      >
        <ImageIcon
          aria-hidden="true"
          className={`text-[var(--color-text-muted)] ${large ? 'size-8' : 'size-6'}`}
        />
      </div>
      <div className="min-w-0">
        <span className="rounded-md bg-[var(--color-brand)]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-brand)]">
          {employee.code}
        </span>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <h2
            className={`break-words font-semibold tracking-tight text-[var(--color-text)] ${
              large ? 'text-xl' : 'text-lg'
            }`}
          >
            {employee.displayName}
          </h2>
          <EmployeeStatusBadge status={employee.status} />
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <Briefcase className="size-3.5" aria-hidden="true" />
          <span className="min-w-0 break-words">
            {employee.position?.name ?? copy('Position not set')}
          </span>
        </p>
      </div>
    </div>
  );
}

export function EmployeeStatusBadge({ status }: { status: Employee['status'] }) {
  const { copy } = useWorkforceLocalization();
  return (
    <DBadge variant={status === 'ACTIVE' ? 'success' : 'secondary'}>
      {copy(status === 'ACTIVE' ? 'Active' : 'Inactive')}
    </DBadge>
  );
}

/**
 * Whether the employee appears in Operational Service performer selection, with the blocking gate
 * when not. Saved employees are judged by Runtime's canPerformServices.
 */
export function ServiceEligibilityStatus({
  employee,
  compact = false,
}: {
  employee: Pick<
    Employee,
    'status' | 'servicePerformerEligible' | 'position' | 'canPerformServices'
  >;
  compact?: boolean;
}) {
  const { copy } = useWorkforceLocalization();
  const blocker = serviceEligibilityBlocker(employee);
  const eligible = employee.canPerformServices && blocker === null;
  return (
    <div className="min-w-0">
      <DBadge variant={eligible ? 'success' : 'secondary'}>
        {copy(eligible ? 'Can perform services' : 'Cannot perform services')}
      </DBadge>
      {!eligible && blocker && !compact ? (
        <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
          {copy(serviceEligibilityBlockerCopy[blocker as ServiceEligibilityBlocker])}
        </p>
      ) : null}
    </div>
  );
}
