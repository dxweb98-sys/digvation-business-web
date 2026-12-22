import { DButton, DSelect, useToast } from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { InventorySupplierApi } from '../api/inventory-supplier-api';
import { inventoryFailure } from '../model/inventory-errors';
import { SupplierDialog, supplierKeys } from './inventory-suppliers-page';
import { useStockScreen } from './stock-ui';

/** Optional supplier of a receipt: an active supplier from the list, never free text. */
export function SupplierPicker({
  value,
  onChange,
  enabled,
}: {
  value: string | null;
  onChange: (supplierId: string | null) => void;
  enabled: boolean;
}) {
  const { copy, client, can } = useStockScreen();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => new InventorySupplierApi(client), [client]);
  const [adding, setAdding] = useState(false);
  const canAdd = can('configureInventory');
  const suppliers = useQuery({
    queryKey: [...supplierKeys.all, 'picker'],
    queryFn: () => api.list({ active: true, limit: 100, offset: 0 }),
    enabled,
  });

  return (
    <>
      <div>
        <DSelect
          label={copy('Supplier (optional)')}
          placeholder={copy('Search supplier...')}
          value={value}
          searchable
          clearable
          loading={suppliers.isLoading}
          emptyMessage={copy('No supplier yet.')}
          options={(suppliers.data?.items ?? []).map((s) => ({ value: s.id, label: s.name }))}
          onValueChange={(next) => onChange(next === null ? null : String(next))}
        />
        {canAdd ? (
          <DButton variant="link" size="sm" onClick={() => setAdding(true)}>
            {copy('Not listed? Add a new supplier')}
          </DButton>
        ) : null}
      </div>
      {adding ? (
        <SupplierDialog
          supplier={null}
          api={api}
          onClose={() => setAdding(false)}
          onSaved={(saved) => {
            setAdding(false);
            void queryClient.invalidateQueries({ queryKey: supplierKeys.all });
            onChange(saved.id);
          }}
          onFailed={(error) => {
            if (isSessionExpiredError(error)) return;
            const failure = inventoryFailure(error, copy, '');
            showToast({ variant: failure.conflict ? 'warning' : 'danger', title: failure.message });
          }}
        />
      ) : null}
    </>
  );
}
