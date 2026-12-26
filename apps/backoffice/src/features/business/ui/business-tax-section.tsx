import { DBadge, DSkeleton } from '@digvation/ui';
import { useState } from 'react';

import { RecordCard, RecordEditButton, RecordFact } from '../../../shared/ui/record-dialog';
import type { BusinessSettingsApi, BusinessTaxConfiguration } from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import { percentageFromTaxRate } from '../model/business-tax-rate';
import { BusinessTaxDialog } from './business-tax-dialog';

export function BusinessTaxSection({
  tax,
  loading,
  canUpdate,
  api,
  onChanged,
}: {
  tax?: BusinessTaxConfiguration | undefined;
  loading: boolean;
  canUpdate: boolean;
  api: BusinessSettingsApi;
  onChanged: () => void;
}) {
  const { copy } = useBusinessLocalization();
  const [open, setOpen] = useState(false);

  return (
    <RecordCard
      title={copy('Business tax')}
      trailing={
        canUpdate && tax ? (
          <RecordEditButton label={copy('Edit tax')} onClick={() => setOpen(true)} />
        ) : null
      }
    >
      <p className="text-sm text-(--color-text-muted)">
        {copy('Tax applied to the transaction total.')}
      </p>
      {loading ? (
        <div role="status" aria-busy="true" className="mt-4 grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((tile) => (
            <DSkeleton key={tile} height={40} />
          ))}
        </div>
      ) : tax ? (
        <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <RecordFact label={copy('Tax status')}>
            <DBadge variant={tax.enabled ? 'success' : 'secondary'}>
              {copy(tax.enabled ? 'Active' : 'Inactive')}
            </DBadge>
          </RecordFact>
          <RecordFact label={copy('Tax rate')}>
            <span className="tabular-nums">{percentageFromTaxRate(tax.rate)}%</span>
          </RecordFact>
          <RecordFact label={copy('Finalized transactions')}>{copy('Unchanged')}</RecordFact>
          <RecordFact label={copy('Applies to')}>{copy('New transactions')}</RecordFact>
        </dl>
      ) : null}
      {open && tax ? (
        <BusinessTaxDialog tax={tax} api={api} onClose={() => setOpen(false)} onSaved={onChanged} />
      ) : null}
    </RecordCard>
  );
}
