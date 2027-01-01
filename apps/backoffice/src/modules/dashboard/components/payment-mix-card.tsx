import { DCard, DDonutChart } from '@digvation/ui';

import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { useDashboardI18n } from '../dashboard-i18n';
import type { DashboardAnalyticsPoint } from '../dashboard.types';
import { DashboardCardHeader } from './dashboard-card-header';

function numeric(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function PaymentMixCard({
  title,
  subtitle,
  points,
  emptyMessage,
  formatValue,
  formatCompact,
  seeAllHref,
}: {
  title: string;
  subtitle?: string | undefined;
  points: readonly DashboardAnalyticsPoint[];
  emptyMessage: string;
  formatValue(value: number): string;
  formatCompact(value: number): string;
  seeAllHref?: string | undefined;
}) {
  const { copy } = useBackofficeLocalization();
  const { text } = useDashboardI18n();
  const sorted = [...points].sort((a, b) => numeric(b.value) - numeric(a.value));
  const total = sorted.reduce((sum, point) => sum + numeric(point.value), 0);

  return (
    <DCard
      variant="elevated"
      className="h-full rounded-(--radius-card) border border-(--color-border) bg-(--color-surface) p-5 shadow-[0_16px_40px_-34px_var(--color-text)]"
    >
      <DashboardCardHeader title={title} subtitle={subtitle} actionHref={seeAllHref} />

      {total > 0 ? (
        <div className="mt-4 flex justify-center">
          <DDonutChart
            aria-label={title}
            segments={sorted.map((point) => ({
              id: point.label,
              label: copy(point.label),
              value: numeric(point.value),
              valueLabel: formatCompact(numeric(point.value)),
              fullValueLabel: formatValue(numeric(point.value)),
            }))}
            total={{ label: text('total'), value: formatCompact(total) }}
            thickness="thick"
            legend="bottom"
            size={176}
          />
        </div>
      ) : (
        <div className="flex min-h-44 items-center justify-center text-center text-xs text-(--color-text-muted)">
          {emptyMessage}
        </div>
      )}
    </DCard>
  );
}
