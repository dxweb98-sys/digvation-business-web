import { DDialog, DInput, DSelect, useToast } from '@digvation/ui';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordPanel,
  RecordSectionTitle,
} from '../../../shared/ui/record-dialog';
import type { BusinessSettingsApi, BusinessTaxConfiguration } from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import {
  isValidTaxPercentage,
  percentageFromTaxRate,
  taxRateFromPercentage,
} from '../model/business-tax-rate';

/** Edits tax status and rate; Runtime applies them to future transactions only. */
export function BusinessTaxDialog({
  tax,
  api,
  onClose,
  onSaved,
}: {
  tax: BusinessTaxConfiguration;
  api: Pick<BusinessSettingsApi, 'updateTax'>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { copy } = useBusinessLocalization();
  const { showToast } = useToast();
  const [enabled, setEnabled] = useState(tax.enabled);
  const [percent, setPercent] = useState(() => percentageFromTaxRate(tax.rate));
  const [saving, setSaving] = useState(false);
  const validPercent = isValidTaxPercentage(percent);

  const close = () => {
    if (!saving) onClose();
  };
  const save = async () => {
    if (!validPercent || saving) return;
    setSaving(true);
    try {
      await api.updateTax(tax, { enabled, rate: taxRateFromPercentage(percent) });
      onSaved();
      onClose();
      showToast({ variant: 'success', title: copy('Tax configuration updated.') });
    } catch (error) {
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Could not update tax configuration.'))
            .safeMessage,
        });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DDialog
      open
      onClose={close}
      title={<RecordDialogTitle title={copy('Edit tax')} />}
      footer={
        <RecordDialogFooter
          onClose={close}
          onSave={() => void save()}
          disabled={!validPercent}
          saving={saving}
        />
      }
    >
      <RecordPanel className="@container">
        <RecordSectionTitle>{copy('Business tax')}</RecordSectionTitle>
        <div className="mt-4 grid items-start gap-4 @sm:grid-cols-2">
          <DInput
            label={copy('Tax percentage')}
            inputMode="decimal"
            value={percent}
            onChange={setPercent}
            placeholder="11"
            suffix="%"
            disabled={saving}
            hint={validPercent ? copy('A number from 0 to 100.') : undefined}
            error={validPercent ? undefined : copy('Tax percentage must be between 0 and 100.')}
          />
          <DSelect
            label={copy('Transaction tax')}
            value={enabled ? 'ON' : 'OFF'}
            clearable={false}
            disabled={saving}
            hint={copy('Turn tax on or off.')}
            options={[
              { value: 'ON', label: copy('Active') },
              { value: 'OFF', label: copy('Inactive') },
            ]}
            onValueChange={(value) => setEnabled(value === 'ON')}
          />
        </div>
        <p className="mt-2 text-xs text-(--color-text-muted)">
          {copy('Applies to new transactions. Finalized transactions do not change.')}
        </p>
      </RecordPanel>
    </DDialog>
  );
}
