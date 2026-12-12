import { ApiClient } from '@digvation/business-api';
import { hasSessionFeature } from '@digvation/business-auth';
import { useAuth } from '@digvation/pos-auth';
import { useRuntime } from '@digvation/pos-runtime';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

export interface StockRow {
  stockProfileId: string;
  catalogItemId: string;
  catalogVariantId: string | null;
  itemName: string;
  variantName: string | null;
  baseUnit: string;
  quantity: string;
  state: 'IN_STOCK' | 'LOW' | 'OUT';
  openingBalanceStatus: 'NONE' | 'WAITING_FOR_PRICE' | 'POSTED';
}

export function useInventoryStock(sellingLocationId: string) {
  const runtime = useRuntime();
  const { session, authPort } = useAuth();
  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: runtime.apiBaseUrl,
        applicationSurface: 'operational',
        ...(authPort.getAccessToken
          ? { getAccessToken: authPort.getAccessToken.bind(authPort) }
          : {}),
      }),
    [runtime.apiBaseUrl, authPort],
  );
  const enabled = Boolean(
    sellingLocationId &&
    hasSessionFeature(session.access, 'INVENTORY') &&
    session.access.permissions.includes('inventory:read'),
  );
  const query = useQuery({
    queryKey: ['inventory', 'stock', sellingLocationId],
    enabled,
    queryFn: ({ signal }) =>
      client.get<{ items: StockRow[] }>(
        `/api/v1/inventory/stock?${new URLSearchParams({ sellingLocationId })}`,
        { signal },
      ),
    staleTime: 5_000,
    refetchInterval: 15_000,
  });
  return { ...query, data: enabled ? query.data : undefined };
}

export function stockForSelection(
  rows: readonly StockRow[],
  itemId: string,
  variantId: string | null,
) {
  return rows.find(
    (row) =>
      row.catalogItemId === itemId &&
      row.catalogVariantId === variantId &&
      row.openingBalanceStatus === 'POSTED',
  );
}

export function stockQuantity(row: StockRow) {
  return `${row.quantity.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')} ${row.baseUnit}`;
}

export function stockStatusLabel(row: StockRow) {
  if (Number(row.quantity) < 0) return 'Below zero';
  return row.state === 'IN_STOCK' ? 'Stock' : row.state === 'LOW' ? 'Left' : 'Out of stock';
}
