import { useRuntime } from '@digvation/business-runtime';
import {
  DBadge,
  DButton,
  DConnectionError,
  DDataTable,
  DDialog,
  DInfoNote,
  DInput,
  DSelectFilter,
  type TableColumn,
} from '@digvation/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Image as ImageIcon, Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { canAccessBackoffice, canPerformBackofficeAction } from '../../../auth/backoffice-access';
import { useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import { useListQuery } from '../../../shared/query/use-list-query';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import { useFormState } from '../../../shared/forms/use-form-state';
import { RecordDialogFooter, RecordPanel } from '../../../shared/ui/record-dialog';
import { CustomersApi, type Customer, type CustomerTransaction } from '../api/customers-api';
import { customerQueryKeys, customerQueryScope } from '../api/customer-query-keys';
import { customerCopy } from '../localization/customer-copy';
import {
  sanitizeNationalMemberPhone,
  toCanonicalMemberPhone,
  toNationalMemberPhone,
} from '../../../modules/membership/member-phone';

function useCustomerLocalization() {
  const base = useBackofficeLocalization();
  return { ...base, text: (key: keyof typeof customerCopy) => customerCopy[key][base.locale] };
}

export function CustomersPage() {
  const { session, createApiClient } = useBackofficeAuth();
  const { apiBaseUrl } = useRuntime();
  const { text } = useCustomerLocalization();
  const api = useMemo(
    () => new CustomersApi(createApiClient(apiBaseUrl)),
    [apiBaseUrl, createApiClient],
  );
  const pagination = usePaginationState();
  const filters = useFormState<{ q: string; status: '' | Customer['status'] }>({
    q: '',
    status: '',
  });
  const [selected, setSelected] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [selectionScope, setSelectionScope] = useState('');
  const scope = customerQueryScope(session);
  const scopeIdentity = JSON.stringify(scope);
  const client = useQueryClient();
  const canMembership = Boolean(session && canAccessBackoffice(session, 'memberships'));
  const canEdit = Boolean(session && canPerformBackofficeAction(session, 'manageCustomer'));
  const customers = useListQuery({
    queryKey: customerQueryKeys.list(scope, filters.values, canMembership),
    pagination,
    queryFn: (page) =>
      api.list({
        ...page!,
        ...(filters.values.q ? { q: filters.values.q } : {}),
        ...(filters.values.status ? { status: filters.values.status } : {}),
      }),
    enabled: Boolean(session),
  });
  const columns: TableColumn<Customer>[] = [
    {
      key: 'name',
      label: text('Name'),
      render: (customer) => <span className="font-medium">{customer.name}</span>,
    },
    { key: 'phoneE164', label: text('Phone') },
    ...(canMembership
      ? [
          {
            key: 'membership',
            label: text('Type'),
            render: (customer: Customer) => (
              <DBadge variant={customer.membership ? 'success' : 'secondary'}>
                {customer.membership ? text('Member') : text('Regular')}
              </DBadge>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      label: text('Status'),
      render: (customer) => <CustomerStatus status={customer.status} />,
    },
  ];
  return (
    <BackofficePage>
      <BackofficePageHeader title={text('Customers')} description={text('description')} />
      {/* Same rhythm as the other directory pages: header, then the list section. */}
      <section className="mt-6">
        {customers.isError ? (
          <DConnectionError
            title={text('LoadError')}
            onRetry={() => void customers.refetch()}
            isRetrying={customers.isFetching}
          />
        ) : (
          <DDataTable
            columns={columns}
            data={customers.data?.items ?? []}
            loading={customers.isLoading}
            rowKey="id"
            searchable
            searchPlaceholder={text('search')}
            searchValue={filters.values.q}
            onSearchChange={(q) => {
              filters.setField('q', q);
              pagination.resetPage();
            }}
            filters={
              <DSelectFilter
                label={text('Status')}
                value={filters.values.status || null}
                clearable
                onChange={(value) => {
                  filters.setField('status', (value ?? '') as '' | Customer['status']);
                  pagination.resetPage();
                }}
                options={[
                  { value: 'ACTIVE', label: text('Active') },
                  { value: 'INACTIVE', label: text('Inactive') },
                ]}
              />
            }
            emptyMessage={
              filters.values.q || filters.values.status ? text('NoResults') : text('NoCustomers')
            }
            pagination={{
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: customers.data?.total ?? 0,
            }}
            onPageChange={pagination.setPage}
            onRowClick={(customer) => {
              setSelectionScope(scopeIdentity);
              setSelected(customer);
            }}
            onPageSizeChange={pagination.setPageSize}
            actions={[
              {
                label: text('Detail'),
                icon: <Eye className="size-4" />,
                onClick: (customer) => {
                  setSelectionScope(scopeIdentity);
                  setSelected(customer);
                },
              },
              {
                label: text('Edit'),
                icon: <Pencil className="size-4" />,
                onClick: (customer) => {
                  setSelectionScope(scopeIdentity);
                  setEditing(customer);
                },
                show: () => canEdit,
              },
            ]}
          />
        )}
      </section>
      {selected && selectionScope === scopeIdentity ? (
        <CustomerDetailDialog
          customer={selected}
          scope={scope}
          api={api}
          canEdit={canEdit}
          canMembership={canMembership}
          onClose={() => setSelected(null)}
          onEdit={(customer) => {
            setSelected(null);
            setEditing(customer);
          }}
        />
      ) : null}
      {editing && canEdit && selectionScope === scopeIdentity ? (
        <CustomerEditDialog
          key={editing.id}
          customer={editing}
          api={api}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void client.invalidateQueries({ queryKey: ['customers'] });
            void client.invalidateQueries({ queryKey: ['memberships'] });
          }}
        />
      ) : null}
    </BackofficePage>
  );
}

function CustomerStatus({ status }: { status: Customer['status'] }) {
  const { text } = useCustomerLocalization();
  return (
    <DBadge variant={status === 'ACTIVE' ? 'success' : 'secondary'}>
      {text(status === 'ACTIVE' ? 'Active' : 'Inactive')}
    </DBadge>
  );
}

function CustomerDetailDialog({
  customer,
  scope,
  api,
  canEdit,
  canMembership,
  onClose,
  onEdit,
}: {
  customer: Customer;
  scope: readonly string[];
  api: CustomersApi;
  canEdit: boolean;
  canMembership: boolean;
  onClose: () => void;
  onEdit: (customer: Customer) => void;
}) {
  const { text, formatMoney, formatDateTime } = useCustomerLocalization();
  const navigate = useNavigate();
  const detail = useQuery({
    queryKey: customerQueryKeys.detail(scope, customer.id, canMembership),
    queryFn: () => api.detail(customer.id),
  });
  const profile = detail.data?.customer ?? customer;
  const membership = canMembership ? detail.data?.membership : undefined;
  const columns: TableColumn<CustomerTransaction>[] = [
    {
      key: 'saleNumber',
      label: text('TransactionNumber'),
      render: (sale) => <span className="font-medium">{sale.saleNumber ?? sale.saleId}</span>,
    },
    {
      key: 'finalizedAt',
      label: text('Date'),
      render: (sale) => formatDateTime(sale.finalizedAt),
    },
    {
      key: 'totalAmount',
      label: text('Total'),
      render: (sale) => formatMoney(sale.totalAmount, sale.currency),
    },
  ];
  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      title={text('Detail')}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {membership ? (
            <DButton variant="outline" onClick={() => navigate('/memberships')}>
              {text('Membership')}
            </DButton>
          ) : null}
          <DButton variant="outline" onClick={onClose}>
            {text('Close')}
          </DButton>
          {canEdit ? (
            <DButton leftIcon={<Pencil className="size-4" />} onClick={() => onEdit(profile)}>
              {text('Edit')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        <RecordPanel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              <div className="grid size-20 shrink-0 place-items-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]">
                <ImageIcon aria-hidden="true" className="size-8 text-[var(--color-text-muted)]" />
              </div>
              <div className="min-w-0">
                {membership ? (
                  <span className="rounded-md bg-[var(--color-brand)]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-brand)]">
                    {membership.memberNumber}
                  </span>
                ) : null}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-xl font-semibold tracking-tight text-[var(--color-text)]">
                    {profile.name}
                  </h2>
                  <CustomerStatus status={profile.status} />
                </div>
                <p className="mt-1 text-sm text-[var(--color-text)]">{profile.phoneE164}</p>
              </div>
            </div>
            <div className="flex flex-col sm:items-end sm:text-right">
              <p className="text-xs text-[var(--color-text-muted)]">
                {text('CompletedTransactions')}
              </p>
              <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
                {detail.data ? detail.data.transactionTotal : '—'}
              </p>
            </div>
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <div className="border-b border-[var(--color-border)] px-4 pt-2">
            <div role="tablist" aria-label={text('Detail')} className="flex">
              <button
                type="button"
                role="tab"
                aria-selected="true"
                className="border-b-2 border-[var(--color-brand)] px-3 py-2 text-sm font-medium text-[var(--color-brand)]"
              >
                {text('Transactions')}
              </button>
            </div>
          </div>
          <div role="tabpanel" aria-label={text('Transactions')} className="space-y-2 p-3">
            {detail.isError ? (
              <div role="alert" className="space-y-3">
                <DInfoNote variant="danger" title={text('LoadError')}>
                  {text('HistoryError')}
                </DInfoNote>
                <DButton variant="outline" onClick={() => void detail.refetch()}>
                  {text('Retry')}
                </DButton>
              </div>
            ) : (
              <>
                <DDataTable
                  columns={columns}
                  data={detail.data?.recentTransactions ?? []}
                  loading={detail.isLoading}
                  rowKey="saleId"
                  emptyMessage={text('NoTransactions')}
                />
                <p className="text-xs text-[var(--color-text-muted)]">{text('HistoryNote')}</p>
              </>
            )}
          </div>
        </RecordPanel>
      </div>
    </DDialog>
  );
}

function CustomerEditDialog({
  customer,
  api,
  onClose,
  onSaved,
}: {
  customer: Customer;
  api: CustomersApi;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { text } = useCustomerLocalization();
  const draft = useFormState({
    name: customer.name,
    phone: toNationalMemberPhone(customer.phoneE164),
  });
  const [validation, setValidation] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      api.update(customer, {
        name: draft.values.name,
        phone: toCanonicalMemberPhone(draft.values.phone) ?? draft.values.phone,
      }),
    onSuccess: onSaved,
  });
  const valid =
    draft.values.name.trim().length > 0 &&
    draft.values.name.trim().length <= 160 &&
    Boolean(toCanonicalMemberPhone(draft.values.phone));
  return (
    <DDialog
      open
      onClose={save.isPending ? () => undefined : onClose}
      title={text('Edit')}
      footer={
        <RecordDialogFooter
          onClose={onClose}
          onSave={() => {
            setValidation(!valid);
            if (valid) save.mutate();
          }}
          saving={save.isPending}
          disabled={save.isPending}
          saveLabel={text('Save')}
        />
      }
    >
      <div className="space-y-3">
        <DInput
          label={text('Name')}
          value={draft.values.name}
          maxLength={160}
          onChange={(value) => draft.setField('name', value)}
          autoFocus
        />
        <DInput
          label={text('Phone')}
          value={draft.values.phone}
          onChange={(value) => draft.setField('phone', sanitizeNationalMemberPhone(value))}
          type="tel"
          inputMode="tel"
        />
        <p className="text-xs text-[var(--color-text-muted)]">{text('NationalPhone')}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{text('ProfileNote')}</p>
        {validation ? (
          <p role="alert" className="text-xs text-[var(--color-danger)]">
            {text('Validation')}
          </p>
        ) : null}
        {save.isError ? (
          <p role="alert" className="text-xs text-[var(--color-danger)]">
            {normalizeBackofficeApiError(save.error).safeMessage}
          </p>
        ) : null}
      </div>
    </DDialog>
  );
}
