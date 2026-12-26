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
import type {
  BusinessPreferences,
  BusinessProfile,
  BusinessSettingsApi,
} from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import {
  DATE_FORMATS,
  TIME_FORMATS,
  dateFormatExample,
  timeFormatLabel,
} from '../model/business-preferences-format';

/** A short fixed list for now; a stored zone outside it stays selectable so it is never lost. */
const TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'Asia/Jakarta (WIB)' },
  { value: 'Asia/Makassar', label: 'Asia/Makassar (WITA)' },
  { value: 'Asia/Jayapura', label: 'Asia/Jayapura (WIT)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore' },
  { value: 'Asia/Kuala_Lumpur', label: 'Asia/Kuala_Lumpur' },
];

function timezoneOptions(current: string) {
  return TIMEZONES.some((zone) => zone.value === current)
    ? TIMEZONES
    : [{ value: current, label: current }, ...TIMEZONES];
}

type PreferencesDraft = Omit<BusinessPreferences, 'version' | 'createdAt' | 'updatedAt'>;

/**
 * One dialog for the business name (Business Profile) and language & time (Business
 * Preferences). Each stored resource is saved through its own command, only when it changed.
 */
export function BusinessInformationDialog({
  profile,
  preferences,
  api,
  onClose,
  onSaved,
}: {
  profile: BusinessProfile;
  preferences: BusinessPreferences;
  api: Pick<BusinessSettingsApi, 'updateProfile' | 'updatePreferences'>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { copy } = useBusinessLocalization();
  const { showToast } = useToast();
  const [name, setName] = useState(profile.name ?? '');
  const [draft, setDraft] = useState<PreferencesDraft>({
    defaultLocale: preferences.defaultLocale,
    timezone: preferences.timezone,
    dateFormat: preferences.dateFormat,
    timeFormat: preferences.timeFormat,
  });
  const [saving, setSaving] = useState(false);
  const missingName = !name.trim();
  const invalid = missingName;

  const close = () => {
    if (!saving) onClose();
  };
  const save = async () => {
    if (invalid || saving) return;
    setSaving(true);
    let changed = false;
    try {
      if (name.trim() !== (profile.name ?? '')) {
        await api.updateProfile(profile, name.trim());
        changed = true;
      }
      const next = { ...draft, timezone: draft.timezone.trim() };
      if (
        next.defaultLocale !== preferences.defaultLocale ||
        next.timezone !== preferences.timezone ||
        next.dateFormat !== preferences.dateFormat ||
        next.timeFormat !== preferences.timeFormat
      ) {
        await api.updatePreferences(preferences, next);
        changed = true;
      }
      onSaved();
      onClose();
      showToast({ variant: 'success', title: copy('Business information updated.') });
    } catch (error) {
      if (changed) onSaved();
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Could not update business information.'))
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
      title={<RecordDialogTitle title={copy('Edit business information')} />}
      footer={
        <RecordDialogFooter
          onClose={close}
          onSave={() => void save()}
          disabled={invalid}
          saving={saving}
        />
      }
    >
      <div className="space-y-4">
        <RecordPanel className="@container">
          <RecordSectionTitle>{copy('Business information')}</RecordSectionTitle>
          <div className="mt-4">
            <DInput
              label={copy('Business name')}
              value={name}
              onChange={setName}
              placeholder={copy('e.g. Salon Maju')}
              disabled={saving}
              autoFocus
              hint={copy('The business name shown in Backoffice and Operational.')}
              error={missingName ? copy('Enter a business name.') : undefined}
            />
          </div>
        </RecordPanel>
        <RecordPanel className="@container">
          <RecordSectionTitle>{copy('Language & time')}</RecordSectionTitle>
          <div className="mt-4 grid items-start gap-4 @sm:grid-cols-2">
            <DSelect
              label={copy('Default language')}
              value={draft.defaultLocale}
              clearable={false}
              disabled={saving}
              options={[
                { value: 'id-ID', label: copy('Indonesian') },
                { value: 'en-US', label: copy('English') },
              ]}
              onValueChange={(value) => {
                if (value === 'id-ID' || value === 'en-US')
                  setDraft({ ...draft, defaultLocale: value });
              }}
            />
            <DSelect
              label={copy('Timezone')}
              value={draft.timezone}
              clearable={false}
              disabled={saving}
              options={timezoneOptions(draft.timezone)}
              onValueChange={(timezone) => setDraft({ ...draft, timezone: String(timezone) })}
            />
            <DSelect
              label={copy('Date format')}
              value={draft.dateFormat}
              clearable={false}
              disabled={saving}
              options={DATE_FORMATS.map((value) => ({
                value,
                label: `${dateFormatExample(value)} (${value})`,
              }))}
              onValueChange={(value) => {
                const format = DATE_FORMATS.find((item) => item === value);
                if (format) setDraft({ ...draft, dateFormat: format });
              }}
            />
            <DSelect
              label={copy('Time format')}
              value={draft.timeFormat}
              clearable={false}
              disabled={saving}
              options={TIME_FORMATS.map((value) => ({
                value,
                label: timeFormatLabel(value, copy),
              }))}
              onValueChange={(value) => {
                const format = TIME_FORMATS.find((item) => item === value);
                if (format) setDraft({ ...draft, timeFormat: format });
              }}
            />
          </div>
        </RecordPanel>
      </div>
    </DDialog>
  );
}
