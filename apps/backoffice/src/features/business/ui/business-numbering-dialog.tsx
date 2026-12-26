import { DDialog, DInput, useToast } from '@digvation/ui';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import {
  RecordCallout,
  RecordDialogFooter,
  RecordDialogTitle,
  RecordPanel,
  RecordSectionTitle,
} from '../../../shared/ui/record-dialog';
import type { BusinessSettingsApi, NumberingPreference } from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import {
  formatNumberingSerial,
  isValidNumberingPadding,
  isValidNumberingPrefix,
} from '../model/business-numbering';

/**
 * Edits one namespace's prefix and padding. Runtime owns the sequence: the current number is
 * shown read-only, and the next code is predicted only where no date segment can be added.
 */
export function BusinessNumberingDialog({
  preference,
  label,
  api,
  onClose,
  onChanged,
}: {
  preference: NumberingPreference;
  label: string;
  api: Pick<BusinessSettingsApi, 'updateNumbering'>;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { copy } = useBusinessLocalization();
  const { showToast } = useToast();
  const [prefix, setPrefix] = useState(preference.prefix);
  const [padding, setPadding] = useState(String(preference.padding));
  const [saving, setSaving] = useState(false);
  const validPrefix = isValidNumberingPrefix(prefix);
  const validPadding = isValidNumberingPadding(padding);
  // Sale and Invoice codes may carry a date segment, so no next code is predicted for them.
  const predictable = preference.namespace !== 'SALE' && preference.namespace !== 'INVOICE';

  const close = () => {
    if (!saving) onClose();
  };
  const save = async () => {
    if (!validPrefix || !validPadding || saving) return;
    setSaving(true);
    try {
      await api.updateNumbering(preference, { prefix, padding: Number(padding) });
      onChanged();
      onClose();
    } catch (error) {
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Could not update numbering.'))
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
      title={<RecordDialogTitle title={copy('Edit numbering')} />}
      footer={
        <RecordDialogFooter
          onClose={close}
          onSave={() => void save()}
          disabled={!validPrefix || !validPadding}
          saving={saving}
        />
      }
    >
      <RecordPanel className="@container">
        <RecordSectionTitle>{`${copy('Numbering')} ${label}`}</RecordSectionTitle>
        <div className="mt-4 grid items-start gap-4 @sm:grid-cols-2">
          <DInput
            label={copy('Prefix')}
            value={prefix}
            onChange={(value) => setPrefix(value.toUpperCase())}
            placeholder="PRD"
            disabled={saving}
            autoFocus
            hint={
              validPrefix
                ? copy('Uppercase letters, numbers, - or _, up to 16 characters.')
                : undefined
            }
            error={
              validPrefix
                ? undefined
                : copy('Uppercase letters, numbers, - or _, up to 16 characters.')
            }
          />
          <DInput
            label={copy('Padding')}
            inputMode="numeric"
            value={padding}
            onChange={setPadding}
            placeholder="6"
            disabled={saving}
            hint={validPadding ? copy('A whole number from 1 to 12.') : undefined}
            error={validPadding ? undefined : copy('A whole number from 1 to 12.')}
          />
        </div>
        {predictable && validPrefix && validPadding ? (
          <div className="mt-4">
            <RecordCallout
              rule={`${prefix}-${formatNumberingSerial(preference.currentSequence + 1, Number(padding))}`}
              note={`${copy('Last number used')}: ${preference.prefix}-${formatNumberingSerial(preference.currentSequence, preference.padding)} (${copy('read only')}). ${copy('Changes apply only to codes created after saving.')}`}
            />
          </div>
        ) : (
          <p
            role="group"
            aria-label={copy('Current sequence')}
            className="mt-4 text-xs text-(--color-text-muted)"
          >
            {copy('Current sequence')}:{' '}
            <span className="font-mono">{preference.currentSequence}</span>.{' '}
            {copy('Changes apply only to codes created after saving.')}
          </p>
        )}
      </RecordPanel>
    </DDialog>
  );
}
