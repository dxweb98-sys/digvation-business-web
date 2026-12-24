import { DButton, DDropdown, DRangeDatePicker, DSelectFilter } from '@digvation/ui';
import { ChevronDown, ListFilter, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';

import { PRESET_COPY, useDashboardI18n, type DashboardCopyKey } from '../dashboard-i18n';
import {
  PERIOD_PRESETS,
  comparisonRange,
  defaultPeriod,
  isDefaultPeriod,
  presetRange,
  type DashboardPeriod,
  type DateRange,
} from '../dashboard-period.model';
import type { RevenueTrendCompare } from '../dashboard.types';

const COMPARE_COPY: Record<RevenueTrendCompare, DashboardCopyKey> = {
  none: 'compareNone',
  previous_period: 'previousPeriod',
  previous_year: 'compareLastYear',
};

export function usePeriodFormat() {
  const { locale } = useDashboardI18n();
  const intl = locale === 'id' ? 'id-ID' : 'en-US';
  const day = (value: string, withYear: boolean) =>
    new Intl.DateTimeFormat(intl, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {}),
    }).format(new Date(`${value}T00:00:00Z`));
  return {
    range: (range: DateRange) =>
      range.from === range.to
        ? day(range.from, true)
        : `${day(range.from, range.from.slice(0, 4) !== range.to.slice(0, 4))} – ${day(range.to, true)}`,
  };
}

const pillClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand) ${
    active
      ? 'border-(--color-brand) bg-(--color-accent-sky) text-(--color-brand)'
      : 'border-(--color-border) bg-(--color-surface) text-(--color-text) hover:bg-(--color-surface-muted)'
  }`;

export function DashboardPeriodFilter({
  period,
  onChange,
}: {
  period: DashboardPeriod;
  onChange(period: DashboardPeriod): void;
}) {
  const { text } = useDashboardI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(period);
  const changed = !isDefaultPeriod(period);

  const openPanel = (next: boolean) => {
    if (next) setDraft(period);
    setOpen(next);
  };
  const apply = (next: DashboardPeriod) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <DDropdown
      open={open}
      onOpenChange={openPanel}
      contentRole="dialog"
      placement="bottom-end"
      closeOnItemClick={false}
      contentPadding={false}
      contentClassName="w-[min(400px,calc(100vw-2rem))]"
      trigger={() => (
        <button
          type="button"
          aria-label={text('filterOpen')}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="flex h-10 items-stretch rounded-lg border border-(--color-border) bg-(--color-surface) text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-brand)"
        >
          <span className="flex w-[38px] items-center justify-center">
            <ListFilter
              aria-hidden="true"
              className={`size-4 ${changed ? 'text-(--color-brand)' : 'text-(--color-text-muted)'}`}
            />
          </span>
          <span aria-hidden="true" className="my-[11px] w-px bg-(--color-border)" />
          <span
            className={`flex items-center px-3.5 ${changed ? 'font-semibold text-(--color-brand)' : 'text-(--color-text)'}`}
          >
            {text(PRESET_COPY[period.preset])}
          </span>
          <span aria-hidden="true" className="my-[11px] w-px bg-(--color-border)" />
          <span className="flex w-9 items-center justify-center">
            <ChevronDown aria-hidden="true" className="size-3.5 text-(--color-text-muted)" />
          </span>
        </button>
      )}
    >
      <div role="group" aria-label={text('filterTitle')} className="grid gap-4 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-(--color-text)">{text('filterTitle')}</p>
          <button
            type="button"
            aria-label={text('filterClose')}
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-(--color-text-muted) hover:bg-(--color-surface-muted)"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div className="grid gap-2">
          <p className="text-xs font-medium text-(--color-text-muted)">{text('periodLabel')}</p>
          <div className="flex flex-wrap gap-2">
            {PERIOD_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={draft.preset === preset}
                className={pillClass(draft.preset === preset)}
                onClick={() => setDraft({ ...draft, preset, ...presetRange(preset) })}
              >
                {text(PRESET_COPY[preset])}
              </button>
            ))}
          </div>
        </div>

        <DRangeDatePicker
          label={text('dateRange')}
          value={{ start: draft.from, end: draft.to }}
          maxDate={defaultPeriod().to}
          onChange={(range) => {
            if (!range.start) return;
            setDraft({
              ...draft,
              preset: 'custom',
              from: range.start,
              to: range.end ?? range.start,
            });
          }}
        />

        <DSelectFilter
          label={text('compareWith')}
          value={draft.compare}
          options={(Object.keys(COMPARE_COPY) as RevenueTrendCompare[]).map((value) => ({
            value,
            label: text(COMPARE_COPY[value]),
          }))}
          onChange={(value) =>
            value && setDraft({ ...draft, compare: value as RevenueTrendCompare })
          }
        />

        <div className="flex items-center justify-between border-t border-(--color-border) pt-3">
          <DButton
            variant="ghost"
            size="md"
            onClick={() => apply(defaultPeriod())}
            leftIcon={<RotateCcw aria-hidden="true" className="size-4" />}
          >
            {text('resetFilter')}
          </DButton>
          <DButton variant="primary" size="md" onClick={() => apply(draft)}>
            {text('applyFilter')}
          </DButton>
        </div>
      </div>
    </DDropdown>
  );
}

/** Only visible when the filter differs from its default, so the default page stays quiet. */
export function DashboardActiveFilters({
  period,
  onChange,
}: {
  period: DashboardPeriod;
  onChange(period: DashboardPeriod): void;
}) {
  const { text } = useDashboardI18n();
  const format = usePeriodFormat();
  if (isDefaultPeriod(period)) return null;
  const base = defaultPeriod();
  const compared = comparisonRange(period);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-(--color-accent-sky) px-3 py-1.5">
        <span className="text-(--color-text-muted)">{text('periodLabel')}</span>
        <span className="font-semibold text-(--color-brand)">
          {text(PRESET_COPY[period.preset])}
        </span>
      </span>
      {period.compare !== base.compare ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-(--color-accent-sky) py-1.5 pl-3 pr-1.5">
          <span className="text-(--color-text-muted)">{text('compareLabel')}</span>
          <span className="font-semibold text-(--color-brand)">
            {text(COMPARE_COPY[period.compare])}
          </span>
          <button
            type="button"
            aria-label={`${text('removeFilter')}: ${text('compareLabel')}`}
            onClick={() => onChange({ ...period, compare: base.compare })}
            className="rounded-full p-0.5 text-(--color-brand) hover:bg-white/70"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => onChange(defaultPeriod())}
        className="px-1 font-semibold text-(--color-brand) hover:underline"
      >
        {text('resetFilter')}
      </button>
      <span className="ml-auto text-(--color-text-muted)">
        {format.range(period)}
        {compared ? ` · ${text('comparedWith')} ${format.range(compared)}` : ''}
      </span>
    </div>
  );
}
