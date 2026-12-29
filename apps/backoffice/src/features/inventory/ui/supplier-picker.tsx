import { DAutocomplete, DButton, DSelect, useToast } from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { InventorySupplierApi } from '../api/inventory-supplier-api';
import { inventoryFailure } from '../model/inventory-errors';
import { SupplierDialog, supplierKeys } from './inventory-suppliers-page';
import { useStockScreen } from './stock-ui';

/**
 * The supplier of a receipt (optional) or a purchase order (required): an active supplier from
 * the list, never free text. `current` keeps an order's own supplier visible after it went inactive.
 */
export function SupplierPicker({
  value,
  onChange,
  enabled,
  required = false,
  current,
}: {
  value: string | null;
  onChange: (supplierId: string | null) => void;
  enabled: boolean;
  required?: boolean;
  current?: { id: string; name: string };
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

  const options = [
    ...(current && !suppliers.data?.items.some((s) => s.id === current.id) ? [current] : []),
    ...(suppliers.data?.items ?? []),
  ].map((s) => ({ value: s.id, label: s.name }));
  const select = (next: string | number | null) => onChange(next === null ? null : String(next));
  const placeholder = copy('Search supplier...');
  return (
    <>
      <div>
        {required ? (
          <DSelect
            label={copy('Supplier')}
            placeholder={placeholder}
            value={value}
            searchable
            clearable={false}
            loading={suppliers.isLoading}
            emptyMessage={copy('No supplier yet.')}
            options={options}
            onValueChange={select}
          />
        ) : (
          <DAutocomplete
            label={copy('Supplier (optional)')}
            placeholder={placeholder}
            value={value}
            options={options}
            onChange={select}
            loading={suppliers.isLoading}
            renderEmpty={() => copy('No supplier yet.')}
          />
        )}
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
