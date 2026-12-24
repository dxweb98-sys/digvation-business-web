import {
  DBadge,
  DButton,
  DConfirmDialog,
  DConnectionError,
  DDataTable,
  DDialog,
  DInput,
  DSelectFilter,
  DTextarea,
  useToast,
  type TableAction,
  type TableColumn,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleOff, Eye, Pencil, Plus, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useRuntime } from '@digvation/business-runtime';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { canPerformBackofficeAction, type BackofficeAction } from '../../../auth/backoffice-access';
import { isSessionExpiredError, useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import { RecordDialogFooter, RecordDialogTitle } from '../../../shared/ui/record-dialog';
import {
  InventorySupplierApi,
  type InventorySupplier,
  type InventorySupplierInput,
} from '../api/inventory-supplier-api';
import { inventoryFailure } from '../model/inventory-errors';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import { PrintListButton } from './print-list-button';
import { SupplierDetailDialog } from './supplier-detail-dialog';
import { printList } from './print-page';
import { Stacked } from './stock-ui';

export const supplierKeys = { all: ['inventory', 'suppliers'] as const };

/** Data Master › Pemasok. Everyone who can receive stock reads it; inventory:configure changes it. */
export function InventorySuppliersPage() {
  const { copy } = useInventoryLocalization();
  const { session, createApiClient } = useBackofficeAuth();
  const runtime = useRuntime();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const api = useMemo(
    () => new InventorySupplierApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );
  const can = (action: BackofficeAction) =>
    Boolean(session && canPerformBackofficeAction(session, action));
  const canManage = can('configureInventory');

  const pagination = usePaginationState({ initialPageSize: 20 });
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<boolean | null>(null);
  const [editing, setEditing] = useState<InventorySupplier | 'new' | null>(null);
  const [toggling, setToggling] = useState<InventorySupplier | null>(null);
  const [viewing, setViewing] = useState<InventorySupplier | null>(null);
  const { limit, offset } = pagination.request;
  const q = search.trim();
  const suppliers = useQuery({
    queryKey: [...supplierKeys.all, q, active, limit, offset],
    queryFn: () =>
      api.list({
        ...(q ? { search: q } : {}),
        ...(active === null ? {} : { active }),
        limit,
        offset,
      }),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: supplierKeys.all });
  const items = suppliers.data?.items ?? [];
  // shortcut: counts only when the whole unfiltered list is on one page, upgrade when Runtime sends a summary.
  const activeSummary =
    !q && active === null && items.length > 0 && items.length === suppliers.data?.total
      ? copy('{active} active of {total} suppliers.', {
          active: String(items.filter((supplier) => supplier.active).length),
          total: String(items.length),
        })
      : '';

  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    const failure = inventoryFailure(error, copy, '');
    showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
    if (failure.conflict) refresh();
  };

  const toggle = async () => {
    if (!toggling) return;
    const target = toggling;
    setToggling(null);
    try {
      await (target.active ? api.deactivate(target) : api.reactivate(target));
      showToast({
        variant: 'success',
        title: copy(target.active ? 'Supplier deactivated.' : 'Supplier reactivated.'),
      });
      refresh();
    } catch (error) {
      fail(error);
    }
  };

  const viewAction: TableAction<InventorySupplier> = {
    label: copy('View supplier'),
    icon: <Eye aria-hidden="true" className="size-4" />,
    onClick: (supplier) => setViewing(supplier),
  };
  const manageActions: TableAction<InventorySupplier>[] = canManage
    ? [
        {
          label: copy('Edit supplier'),
          icon: <Pencil aria-hidden="true" className="size-4" />,
          onClick: (supplier) => setEditing(supplier),
        },
        {
          label: copy('Deactivate supplier'),
          icon: <CircleOff aria-hidden="true" className="size-4" />,
          onClick: (supplier) => setToggling(supplier),
          show: (supplier) => supplier.active,
        },
        {
          label: copy('Reactivate supplier'),
          icon: <RotateCcw aria-hidden="true" className="size-4" />,
          onClick: (supplier) => setToggling(supplier),
          show: (supplier) => !supplier.active,
        },
      ]
    : [];
  const rowActions = [viewAction, ...manageActions];

  const columns: TableColumn<InventorySupplier>[] = [
    {
      key: 'name',
      label: copy('Supplier'),
      render: (supplier) => <Stacked main={supplier.name} sub={supplier.address ?? undefined} />,
    },
    {
      key: 'phone',
      label: copy('Phone'),
      render: (supplier) => <span className="whitespace-nowrap">{supplier.phone ?? '—'}</span>,
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (supplier) => (
        <DBadge variant={supplier.active ? 'success' : 'secondary'} className="whitespace-nowrap">
          {copy(supplier.active ? 'Active' : 'Inactive')}
        </DBadge>
      ),
    },
  ];

  return (
    <BackofficePage>
      <BackofficePageHeader
        eyebrow={copy('Master data')}
        title={copy('Suppliers')}
        description={[
          copy('Suppliers you buy stock from. Pick one when you receive goods.'),
          activeSummary,
        ]
          .filter(Boolean)
          .join(' ')}
        actions={
          canManage ? (
            <DButton
              className="whitespace-nowrap"
              leftIcon={<Plus aria-hidden="true" className="size-4" />}
              onClick={() => setEditing('new')}
            >
              {copy('Add supplier')}
            </DButton>
          ) : undefined
        }
      />
      <div className="mt-6 space-y-4">
        {suppliers.isError ? (
          <DConnectionError
            title={copy('Could not load suppliers.')}
            message={copy('Try loading the supplier list again.')}
            onRetry={() => void suppliers.refetch()}
            isRetrying={suppliers.isFetching}
          />
        ) : (
          <DDataTable
            columns={columns}
            data={suppliers.data?.items ?? []}
            loading={suppliers.isLoading}
            rowKey="id"
            searchable
            searchPlaceholder={copy('Search supplier name...')}
            searchValue={search}
            onSearchChange={(value) => {
              pagination.resetPage();
              setSearch(value);
            }}
            headerActions={
              <PrintListButton
                disabled={!suppliers.data?.items.length}
                onPrint={() =>
                  printList(
                    copy('Suppliers'),
                    [
                      { label: copy('Supplier') },
                      { label: copy('Phone') },
                      { label: copy('Status') },
                    ],
                    (suppliers.data?.items ?? []).map((supplier) => [
                      supplier.name,
                      supplier.phone ?? '—',
                      copy(supplier.active ? 'Active' : 'Inactive'),
                    ]),
                  )
                }
              />
            }
            filters={
              <DSelectFilter
                label={copy('Status')}
                placeholder={copy('All statuses')}
                value={active === null ? null : active ? 'ACTIVE' : 'INACTIVE'}
                clearable
                onChange={(value) => {
                  pagination.resetPage();
                  setActive(value === null ? null : value === 'ACTIVE');
                }}
                options={[
                  { value: 'ACTIVE', label: copy('Active') },
                  { value: 'INACTIVE', label: copy('Inactive') },
                ]}
              />
            }
            onRowClick={setViewing}
            actions={rowActions}
            pagination={{
              page: pagination.page,
              pageSize: pagination.pageSize,
              total: suppliers.data?.total ?? 0,
            }}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            emptyMessage={copy(
              canManage
                ? 'No supplier yet. Add one to pick it when you receive goods.'
                : 'No supplier yet. Ask someone with access to add one.',
            )}
          />
        )}
      </div>
      {viewing ? (
        <SupplierDetailDialog
          supplier={viewing}
          canEdit={canManage}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
          onClose={() => setViewing(null)}
        />
      ) : null}
      {editing ? (
        <SupplierDialog
          key={editing === 'new' ? 'new' : editing.id}
          supplier={editing === 'new' ? null : editing}
          api={api}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
          onFailed={fail}
        />
      ) : null}
      <DConfirmDialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        onConfirm={() => void toggle()}
        title={copy(toggling?.active ? 'Deactivate supplier?' : 'Reactivate supplier?')}
        message={copy(
          toggling?.active
            ? 'An inactive supplier stays on old documents but cannot be picked for new ones.'
            : 'This supplier can be picked for new documents again.',
        )}
        confirmLabel={copy(toggling?.active ? 'Deactivate' : 'Reactivate')}
        variant={toggling?.active ? 'danger' : 'primary'}
      />
    </BackofficePage>
  );
}

const NAME_LIMIT = 160;
const PHONE_LIMIT = 40;
const ADDRESS_LIMIT = 500;

export function SupplierDialog({
  supplier,
  api,
  onClose,
  onSaved,
  onFailed,
}: {
  supplier: InventorySupplier | null;
  api: InventorySupplierApi;
  onClose: () => void;
  onSaved: (saved: InventorySupplier) => void;
  onFailed: (error: unknown) => void;
}) {
  const { copy } = useInventoryLocalization();
  const { showToast } = useToast();
  const [name, setName] = useState(supplier?.name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [address, setAddress] = useState(supplier?.address ?? '');
  const [saving, setSaving] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);

  const save = async () => {
    if (!name.trim()) {
      setNameMissing(true);
      return;
    }
    const input: InventorySupplierInput = {
      name: name.trim(),
      phone: phone.trim() || null,
      address: address.trim() || null,
    };
    setSaving(true);
    try {
      const saved = await (supplier ? api.update(supplier, input) : api.create(input));
      showToast({
        variant: 'success',
        title: copy(supplier ? 'Supplier saved.' : 'Supplier added.'),
      });
      onSaved(saved);
    } catch (error) {
      onFailed(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open
      onClose={saving ? () => undefined : onClose}
      size="md"
      title={<RecordDialogTitle title={copy(supplier ? 'Edit supplier' : 'Add supplier')} />}
      description={copy('Save the supplier details to pick them when you record goods received.')}
      footer={
        <RecordDialogFooter
          outlineCancel
          onClose={onClose}
          onSave={() => void save()}
          saving={saving}
          saveLabel={copy('Save supplier')}
        />
      }
    >
      <div className="space-y-3">
        <div className="grid gap-4 sm:grid-cols-2">
          <DInput
            label={copy('Supplier name')}
            value={name}
            maxLength={NAME_LIMIT}
            error={nameMissing && !name.trim() ? copy('Enter the supplier name.') : undefined}
            onChange={(value) => {
              setName(value);
              setNameMissing(false);
            }}
            placeholder={copy('For example: CV Sumber Rambut Indah')}
          />
          <DInput
            label={copy('Phone')}
            value={phone}
            maxLength={PHONE_LIMIT}
            onChange={setPhone}
            placeholder="0812 3456 7890"
          />
        </div>
        <DTextarea
          label={copy('Address')}
          value={address}
          maxLength={ADDRESS_LIMIT}
          onChange={setAddress}
          placeholder={copy('For example: Jl. Braga 12, Bandung')}
        />
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {copy('The supplier can be left empty when you record goods received.')}
        </p>
      </div>
    </DDialog>
  );
}
