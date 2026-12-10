import { DConnectionError, DSkeleton } from '@digvation/ui';
import { useRuntime } from '@digvation/business-runtime';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import { RecordPanel, RecordPanelBody, RecordPanelHeader } from '../../../shared/ui/record-dialog';
import { InventoryApi } from '../api/inventory-api';
import { inventoryKeys } from '../api/use-item-stock-profiles';
import { useInventoryLocalization } from '../localization/use-inventory-localization';

function SettingValue({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
      <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
      <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
    </div>
  );
}

/**
 * Inventory settings (S1). Release 1 has one value for each setting, so they are shown as
 * values, not choices; FIFO and Separate placement are hidden until they exist (decision 5).
 */
export function InventorySettingsPage() {
  const { createApiClient } = useBackofficeAuth();
  const runtime = useRuntime();
  const { copy } = useInventoryLocalization();
  const api = useMemo(
    () => new InventoryApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );
  const settings = useQuery({ queryKey: inventoryKeys.settings, queryFn: () => api.getSettings() });

  return (
    <BackofficePage>
      <BackofficePageHeader
        eyebrow={copy('Configuration')}
        title={copy('Inventory settings')}
        description={copy(
          'Cost method, where stock work appears in POS, and how stock below zero is handled.',
        )}
      />
      <div className="mt-6 max-w-3xl space-y-4">
        {settings.isLoading ? (
          <DSkeleton height={120} count={3} />
        ) : settings.isError ? (
          <DConnectionError
            onRetry={() => void settings.refetch()}
            isRetrying={settings.isFetching}
          />
        ) : (
          <>
            <RecordPanel padded={false}>
              <RecordPanelHeader title={copy('Cost method')} />
              <RecordPanelBody>
                <SettingValue
                  title={copy('Moving average')}
                  description={copy(
                    'Cost per base unit is recalculated at every receipt. Each stock issue keeps the cost used at that moment.',
                  )}
                />
              </RecordPanelBody>
            </RecordPanel>

            <RecordPanel padded={false}>
              <RecordPanelHeader title={copy('Placement in POS')} />
              <RecordPanelBody>
                <SettingValue
                  title={copy('Compact')}
                  description={copy(
                    'Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.',
                  )}
                />
              </RecordPanelBody>
            </RecordPanel>

            <RecordPanel padded={false}>
              <RecordPanelHeader title={copy('Stock below zero')} />
              <RecordPanelBody>
                <ul className="space-y-2 text-sm leading-6">
                  <li>
                    {copy(
                      'A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.',
                    )}
                  </li>
                  <li>{copy('The next posted stock count corrects the balance.')}</li>
                  <li>
                    {copy(
                      'Adjustments made in Inventory are refused when they would take the balance below zero.',
                    )}
                  </li>
                </ul>
              </RecordPanelBody>
            </RecordPanel>
          </>
        )}
      </div>
    </BackofficePage>
  );
}
