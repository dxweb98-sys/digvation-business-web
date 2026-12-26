import { DSkeleton } from '@digvation/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { RecordEditButton } from '../../../shared/ui/record-dialog';
import type { BusinessPreferences, BusinessProfile } from '../api/business-settings-api';
import { useBusinessLocalization } from '../localization/use-business-localization';
import { dateFormatExample } from '../model/business-preferences-format';

const PREVIEW_ROWS = 3;
const cardClass =
  'overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]';

/** Two-letter mark of a business name: its first letters, e.g. "Digvation Salon" → "DS". */
function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0] ?? '').slice(0, 2)
  ).toUpperCase();
}

/** Section heading with a one-line description, above a group of cards. */
export function BusinessSectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header>
      <h2 className="text-lg font-bold tracking-tight text-(--color-text)">{title}</h2>
      <p className="mt-0.5 text-sm text-(--color-text-muted)">{description}</p>
    </header>
  );
}

/** The business identity and its language & time, with one entry point to edit both. */
export function BusinessProfileHero({
  profile,
  preferences,
  loading,
  onEdit,
}: {
  profile?: BusinessProfile | undefined;
  preferences?: BusinessPreferences | undefined;
  loading: boolean;
  /** Present only when the user may change the profile. */
  onEdit?: (() => void) | undefined;
}) {
  const { copy, formatDate } = useBusinessLocalization();

  return (
    <section aria-label={copy('Business information')} className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        {loading ? (
          <div role="status" aria-busy="true" className="flex items-center gap-4">
            <DSkeleton height={56} width={56} rounded="lg" />
            <div className="space-y-2">
              <DSkeleton height={24} width={220} />
              <DSkeleton height={14} width={320} />
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-4">
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-xl font-bold text-(--color-brand)"
            >
              {initials(profile?.name ?? '')}
            </span>
            <div className="min-w-0">
              <h2 className="text-2xl font-bold tracking-tight text-(--color-text)">
                {profile?.name}
              </h2>
              <p className="mt-0.5 text-xs text-(--color-text-muted)">
                {copy('Business name in Backoffice and Operational')}
                {profile?.updatedAt
                  ? ` · ${copy('updated')} ${formatDate(new Date(profile.updatedAt), {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}`
                  : ''}
              </p>
            </div>
          </div>
        )}
        {onEdit && profile && preferences ? (
          <RecordEditButton label={copy('Edit information')} onClick={onEdit} />
        ) : null}
      </div>
      <div className="border-t border-(--color-border) p-5">
        <h3 className="text-sm font-semibold text-(--color-text)">{copy('Language & time')}</h3>
        {preferences ? (
          <dl className="mt-4 grid items-center gap-x-4 gap-y-5 sm:grid-cols-[10rem_minmax(0,1fr)_10rem_minmax(0,1fr)]">
            {(
              [
                [
                  copy('Default language'),
                  copy(preferences.defaultLocale === 'en-US' ? 'English' : 'Indonesian'),
                ],
                [copy('Date format'), dateFormatExample(preferences.dateFormat)],
                [copy('Timezone'), preferences.timezone],
                [
                  copy('Time format'),
                  copy(preferences.timeFormat === 'hh:mm a' ? '12-hour' : '24-hour'),
                ],
              ] as const
            ).flatMap(([label, value]) => [
              <dt key={`${label}-label`} className="text-xs text-(--color-text-muted)">
                {label}
              </dt>,
              <dd key={`${label}-value`} className="text-sm font-semibold text-(--color-text)">
                {value}
              </dd>,
            ])}
          </dl>
        ) : loading ? (
          <div role="status" aria-busy="true" className="mt-4 grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((tile) => (
              <DSkeleton key={tile} height={36} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export interface PreviewRow {
  key: string;
  primary: string;
  secondary: string;
  /** What sits at the right edge of the row. */
  trailing?: ReactNode;
}

/** A short look at a list that lives on its own page, with a link to open all of it. */
export function BusinessPreviewCard({
  title,
  description,
  to,
  rows,
  total,
  unit,
  loading,
  emptyText,
  tip,
}: {
  title: string;
  description: string;
  /** Fills the card when it has fewer rows than its neighbours. */
  tip: string;
  to: string;
  rows: PreviewRow[];
  total: number;
  /** Plural noun for the footer, already localized: "lokasi". */
  unit: string;
  loading: boolean;
  emptyText: string;
}) {
  const { copy } = useBusinessLocalization();
  const shown = rows.slice(0, PREVIEW_ROWS);

  return (
    <section aria-label={title} className={`${cardClass} flex h-full flex-col`}>
      <div className="flex min-h-14 items-center justify-between gap-2 border-b border-(--color-border) bg-(--color-surface-muted)/60 px-5 py-2.5">
        <h3 className="text-sm font-semibold text-(--color-text)">{title}</h3>
        <Link
          to={to}
          className="text-sm font-medium text-(--color-brand) hover:underline"
          aria-label={`${copy('See all')}: ${title}`}
        >
          {copy('See all')} ›
        </Link>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-sm text-(--color-text-muted)">{description}</p>
        {loading ? (
          <div role="status" aria-busy="true" className="mt-4 space-y-4">
            <DSkeleton height={36} />
            <DSkeleton height={36} />
            <DSkeleton height={36} />
          </div>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-sm text-(--color-text-muted)">{emptyText}</p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-(--color-border)">
              {shown.map((row) => (
                <li key={row.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-(--color-text)">
                      {row.primary}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-(--color-text-muted)">
                      {row.secondary}
                    </p>
                  </div>
                  {row.trailing ? <div className="shrink-0 text-sm">{row.trailing}</div> : null}
                </li>
              ))}
            </ul>
            {shown.length < PREVIEW_ROWS ? (
              <p className="mt-3 flex flex-1 items-center rounded-xl bg-(--color-surface-muted) px-4 py-3 text-xs leading-5 text-(--color-text-muted)">
                {tip}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-(--color-text-muted)">
              {copy('Showing')} {shown.length} {copy('of')} {total} {unit}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
