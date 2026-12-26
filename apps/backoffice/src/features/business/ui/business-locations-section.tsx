import {
  DBadge,
  DButton,
  DConfirmDialog,
  DDataTable,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { CircleCheck, CircleOff, MapPinPlus, Pencil } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { BusinessSettingsApi, SellingLocation } from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import { BusinessLocationDialog } from './business-location-dialog';
import { RecordEmptyState } from '../../../shared/ui/record-dialog';

export function BusinessLocationsSection({
  items,
  loading,
  canCreate,
  canUpdate,
  api,
  onChanged,
}: {
  items: SellingLocation[];
  loading: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  api: BusinessSettingsApi;
  onChanged: () => void;
}) {
  const { copy } = useBusinessLocalization();
  const { showToast } = useToast();
  const [editing, setEditing] = useState<SellingLocation | null | undefined>();
  const [deactivating, setDeactivating] = useState<SellingLocation | null>(null);

  const columns: TableColumn<SellingLocation>[] = [
    {
      key: 'name',
      label: copy('Location'),
      render: (item) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-(--color-text)">{item.name}</span>
            {item.isMain ? <DBadge variant="info">{copy('Main branch')}</DBadge> : null}
          </div>
          <p className="mt-0.5 font-mono text-xs text-(--color-text-muted)">{item.code}</p>
        </div>
      ),
    },
    {
      key: 'address',
      label: copy('Address'),
      render: (item) =>
        item.address ? (
          <span className="text-sm">{item.address}</span>
        ) : (
          <span className="text-sm text-(--color-text-muted)">{copy('Not set')}</span>
        ),
    },
    {
      key: 'status',
      label: copy('Status'),
      render: (item) => (
        <DBadge variant={item.status === 'ACTIVE' ? 'success' : 'secondary'}>
          {copy(item.status === 'ACTIVE' ? 'Active' : 'Inactive')}
        </DBadge>
      ),
    },
  ];

  const activate = async (item: SellingLocation) => {
    try {
      await api.updateLocation(item, { status: 'ACTIVE' });
      onChanged();
      showToast({ variant: 'success', title: copy('Selling location activated.') });
    } catch (error) {
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Could not save selling location.'))
            .safeMessage,
        });
    }
  };

  const deactivate = async () => {
    if (!deactivating) return;
    try {
      await api.updateLocation(deactivating, { status: 'INACTIVE' });
      onChanged();
      setDeactivating(null);
      showToast({ variant: 'success', title: copy('Selling location deactivated.') });
    } catch (error) {
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Could not save selling location.'))
            .safeMessage,
        });
    }
  };

  return (
    <section aria-label={copy('Selling locations')} className="space-y-3">
      <DDataTable
        columns={columns}
        data={items}
        loading={loading}
        rowKey="id"
        emptyMessage={
          <RecordEmptyState
            title={copy('No locations yet')}
            description={copy('Add the first location with the Add location button.')}
          />
        }
        headerActions={
          canCreate ? (
            <DButton leftIcon={<MapPinPlus className="size-4" />} onClick={() => setEditing(null)}>
              {copy('Add location')}
            </DButton>
          ) : null
        }
        actions={
          canUpdate
            ? [
                {
                  label: copy('Edit selling location'),
                  icon: <Pencil className="size-4" />,
                  onClick: (item) => setEditing(item),
                },
                {
                  label: copy('Activate selling location'),
                  icon: <CircleCheck className="size-4" />,
                  onClick: (item) => void activate(item),
                  show: (item) => item.status !== 'ACTIVE',
                },
                {
                  label: copy('Deactivate selling location'),
                  icon: <CircleOff className="size-4" />,
                  variant: 'danger',
                  onClick: (item) => setDeactivating(item),
                  show: (item) => item.status === 'ACTIVE' && !item.isMain,
                },
              ]
            : []
        }
      />
      {editing !== undefined ? (
        <BusinessLocationDialog
          key={editing?.id ?? 'new'}
          location={editing}
          items={items}
          api={api}
          onClose={() => setEditing(undefined)}
          onChanged={onChanged}
        />
      ) : null}
      <DConfirmDialog
        open={Boolean(deactivating)}
        onClose={() => setDeactivating(null)}
        onConfirm={() => void deactivate()}
        title={copy('Deactivate selling location?')}
        message={
          <>
            <span className="block font-semibold text-(--color-text)">
              {deactivating?.name} {copy('will be deactivated')}
            </span>
            <span className="mt-1 block">
              {copy(
                'It stays in transaction history but cannot be used for new operations. You can activate it again at any time.',
              )}
            </span>
          </>
        }
        confirmLabel={copy('Deactivate')}
        variant="danger"
      />
    </section>
  );
}
