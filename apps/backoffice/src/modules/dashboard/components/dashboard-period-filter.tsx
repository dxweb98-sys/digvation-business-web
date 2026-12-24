import {
  DButton,
  DDropdown,
  DFilterButton,
  DFilterChip,
  DPillGroup,
  DRangeDatePicker,
  DSelect,
} from '@digvation/ui';
import { RotateCcw, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { PRESET_COPY, useDashboardI18n, type DashboardCopyKey } from '../dashboard-i18n';
import {
  PERIOD_PRESETS,
  comparisonRange,
  defaultPeriod,
  isDefaultPeriod,
  presetRange,
  type DashboardPeriod,
  type DateRange,
} from '../dashboard-period';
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

export function DashboardPeriodFilter({
  period,
  onChange,
}: {
  period: DashboardPeriod;
  onChange(period: DashboardPeriod): void;
}) {
  const { text } = useDashboardI18n();
  const format = usePeriodFormat();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(period);
  const changed = !isDefaultPeriod(period);
  // The select menu and the calendar are drawn outside the panel, so a click on them reaches the
  // dropdown as a click outside. React still routes it through the panel, which marks it as inside.
  const insidePanel = useRef(false);

  const openPanel = (next: boolean) => {
    if (!next && insidePanel.current) return;
    if (next) setDraft(period);
    setOpen(next);
  };
  const apply = (next: DashboardPeriod) => {
    onChange(next);
    setOpen(false);
  };
  const compareOptions = (Object.keys(COMPARE_COPY) as RevenueTrendCompare[]).map((value) => {
    const range = comparisonRange({ ...draft, compare: value });
    return {
      value,
      label: range
        ? `${text(COMPARE_COPY[value])} · ${format.range(range)}`
        : text(COMPARE_COPY[value]),
    };
  });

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
        <DFilterButton
          aria-label={text('filterOpen')}
          aria-haspopup="dialog"
          aria-expanded={open}
          label={text(PRESET_COPY[period.preset])}
          active={changed}
        />
      )}
    >
      <div
        role="group"
        aria-label={text('filterTitle')}
        className="grid gap-4 p-4"
        onMouseDownCapture={() => {
          insidePanel.current = true;
          window.setTimeout(() => {
            insidePanel.current = false;
          }, 0);
        }}
      >
        <div className="flex items-center justify-between">
          <p className="m-0 text-base font-semibold text-(--color-text)">{text('filterTitle')}</p>
          <button
            type="button"
            aria-label={text('filterClose')}
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-md border-0 bg-transparent p-1 text-(--color-text-muted) transition-colors hover:bg-(--color-surface-muted)"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div className="grid gap-2">
          <p className="m-0 text-sm text-(--color-text)">{text('periodLabel')}</p>
          <DPillGroup
            aria-label={text('periodLabel')}
            options={PERIOD_PRESETS.map((preset) => ({
              value: preset,
              label: text(PRESET_COPY[preset]),
            }))}
            value={draft.preset}
            onChange={(preset) =>
              preset !== 'custom' && setDraft({ ...draft, preset, ...presetRange(preset) })
            }
          />
        </div>

        <DRangeDatePicker
          label={text('dateRange')}
          // The DS trigger is fixed at 330px; stretch it to the panel width like the other fields.
          containerClassName="[&>div]:w-full [&_button[class*='w-82.5']]:w-full!"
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

        <DSelect
          label={text('compareWith')}
          options={compareOptions}
          value={draft.compare}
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
      <DFilterChip label={text('periodLabel')} value={text(PRESET_COPY[period.preset])} />
      {period.compare !== base.compare ? (
        <DFilterChip
          label={text('compareLabel')}
          value={text(COMPARE_COPY[period.compare])}
          onRemove={() => onChange({ ...period, compare: base.compare })}
          removeLabel={`${text('removeFilter')}: ${text('compareLabel')}`}
        />
      ) : null}
      <button
        type="button"
        onClick={() => onChange(defaultPeriod())}
        className="cursor-pointer border-0 bg-transparent px-1 text-xs font-medium text-(--color-brand) hover:underline"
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
