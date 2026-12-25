import {
  DButton,
  DDatePicker,
  DDialog,
  DInput,
  DSelect,
  DSkeleton,
  DToggle,
  useToast,
} from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import { useFormState } from '../../shared/forms/use-form-state';
import {
  createEmployeePayload,
  employeeEditorForm,
  serviceEligibilityBlocker,
  serviceEligibilityBlockerCopy,
  updateEmployeePayload,
} from './employee-editor-model';
import type { EmployeeDetail, EmployeePosition, EmployeesApi } from './employees-api';
import { useWorkforceLocalization } from './workforce-localization';
import { WorkforcePanel, WorkforcePanelHeader } from './workforce-surfaces';

export function EmployeeEditorDialog({
  employee,
  isLoading,
  isError,
  api,
  onClose,
  onSaved,
}: {
  /** `null` creates an employee; otherwise the loaded employee is edited. */
  employee: EmployeeDetail | null | undefined;
  isLoading: boolean;
  isError: boolean;
  api: EmployeesApi;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { copy } = useWorkforceLocalization();
  const { showToast } = useToast();
  const fresh = employee === null;
  const { values: form, setField } = useFormState(() => employeeEditorForm(employee));

  const positions = useQuery({
    queryKey: ['employees', 'positions', 'editor'],
    queryFn: () => api.listPositions({ limit: 100, offset: 0 }),
  });
  const positionList = positions.data?.items ?? [];
  const selectedPosition = positionList.find((position) => position.id === form.positionId);

  const save = async () => {
    if (!form.displayName.trim()) return;
    try {
      if (fresh) await api.create(createEmployeePayload(form));
      else if (employee) await api.update(employee, updateEmployeePayload(employee, form));
      onSaved();
      showToast({
        variant: 'success',
        title: fresh ? copy('Employee added.') : copy('Employee updated.'),
      });
      onClose();
    } catch (error) {
      if (!isSessionExpiredError(error))
        handleEmployeeMutationError(error, onSaved, copy, showToast, onClose);
    }
  };

  // Draft preview of the same gates Runtime applies once saved; the saved verdict stays Runtime's.
  const serviceBlocker = serviceEligibilityBlocker({
    status: form.status,
    servicePerformerEligible: form.servicePerformerEligible,
    position: form.positionId ? (selectedPosition ?? employee?.position ?? null) : null,
  });

  const positionOptions = positionList.map((position: EmployeePosition) => ({
    value: position.id,
    label: `${position.name}${position.status === 'INACTIVE' ? ` · ${copy('Inactive')}` : ''}`,
    disabled: position.status === 'INACTIVE',
  }));

  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      title={fresh ? copy('Add employee') : copy('Edit employee')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Cancel')}
          </DButton>
          <DButton
            disabled={isLoading || isError || !form.displayName.trim()}
            onClick={() => void save()}
          >
            {copy('Save')}
          </DButton>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-4">
          <DSkeleton className="h-40 w-full" />
          <DSkeleton className="h-32 w-full" />
        </div>
      ) : isError ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          {copy('Could not load employee details.')}
        </p>
      ) : (
        <div className="space-y-5">
          <WorkforcePanel ariaLabel={copy('Employee data')}>
            <WorkforcePanelHeader title={copy('Employee data')} />
            <div className="space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <DInput
                  label={copy('Employee code')}
                  value={form.code}
                  onChange={(value) => setField('code', value)}
                  disabled={!fresh}
                  placeholder={fresh ? copy('Automatic') : undefined}
                />
                <DInput
                  label={copy('Display name')}
                  value={form.displayName}
                  onChange={(value) => setField('displayName', value)}
                  placeholder={copy('For example, Ari Pratama')}
                  autoFocus
                />
                <DSelect
                  label={copy('Position')}
                  value={form.positionId || null}
                  onValueChange={(value) =>
                    setField('positionId', value == null ? '' : String(value))
                  }
                  options={positionOptions}
                  loading={positions.isLoading}
                  searchable
                  clearable
                  placeholder={copy('Select position')}
                />
                <DDatePicker
                  label={copy('Join date')}
                  value={form.joinedOn}
                  onChange={(value) => setField('joinedOn', value ?? '')}
                  onClear={() => setField('joinedOn', '')}
                  clearable
                  variant="date"
                  placeholder={copy('Select join date')}
                />
              </div>
              {fresh ? null : (
                <div className="border-t border-[var(--color-border)]">
                  <EligibilityRow
                    checked={form.status === 'ACTIVE'}
                    onChange={(checked) => setField('status', checked ? 'ACTIVE' : 'INACTIVE')}
                    title={copy('Active employee')}
                    hint={copy(
                      'Inactive: not shown in Service performer and Product seller selection.',
                    )}
                  />
                  {form.status !== employee?.status ? (
                    <DInput
                      label={copy('Reason')}
                      value={form.statusReason}
                      onChange={(value) => setField('statusReason', value)}
                      hint={copy('Reason is optional and will be recorded in employee history.')}
                      placeholder={copy('Optional reason for this status change')}
                    />
                  ) : null}
                </div>
              )}
            </div>
          </WorkforcePanel>

          <WorkforcePanel ariaLabel={copy('Work eligibility')}>
            <WorkforcePanelHeader title={copy('Work eligibility')} />
            <div className="px-5">
              <EligibilityRow
                checked={form.servicePerformerEligible}
                onChange={(checked) => setField('servicePerformerEligible', checked)}
                title={copy('Eligible as Service performer')}
                hint={copy(
                  'The employee can be assigned to service work when the position allows it.',
                )}
                footer={
                  <p
                    className={`mt-1 text-xs ${
                      serviceBlocker
                        ? 'text-[var(--color-text-muted)]'
                        : 'text-[var(--color-success)]'
                    }`}
                  >
                    {serviceBlocker
                      ? `${copy('Not shown in Operational Service performer selection.')} ${copy(
                          serviceEligibilityBlockerCopy[serviceBlocker],
                        )}`
                      : copy('Shown in Operational Service performer selection.')}
                  </p>
                }
              />
              <EligibilityRow
                checked={form.productSalesEligible}
                onChange={(checked) => setField('productSalesEligible', checked)}
                title={copy('Eligible for Product sales attribution')}
                hint={copy('The employee can be chosen as the seller of a Product in a sale.')}
              />
            </div>
          </WorkforcePanel>
        </div>
      )}
    </DDialog>
  );
}

/** Copy on the left, toggle on the right; rows are divided like Catalog item settings. */
function EligibilityRow({
  checked,
  onChange,
  title,
  hint,
  footer,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  hint: string;
  footer?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-[var(--color-border)] py-4 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-[var(--color-text)]">{title}</p>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{hint}</p>
        {footer}
      </div>
      <DToggle checked={checked} onChange={onChange} ariaLabel={title} />
    </div>
  );
}

export function handleEmployeeMutationError(
  error: unknown,
  refresh: () => void,
  copy: (value: string) => string,
  showToast: (input: { variant: 'danger' | 'warning'; title: string }) => void,
  onConflict?: () => void,
) {
  const normalized = normalizeBackofficeApiError(error, copy('Could not save employee.'));
  if (normalized.code === 'VERSION_CONFLICT') {
    refresh();
    onConflict?.();
    showToast({
      variant: 'warning',
      title: copy(
        'Employee data changed. The latest data has been loaded; review it before trying again.',
      ),
    });
    return;
  }
  showToast({ variant: 'danger', title: normalized.safeMessage });
}
