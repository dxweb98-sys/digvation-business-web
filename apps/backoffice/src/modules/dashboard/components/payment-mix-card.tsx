import { DChartFrame, DDonutChart } from '@digvation/ui';

import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { useDashboardI18n } from '../dashboard-i18n';
import type { DashboardAnalyticsPoint } from '../dashboard.types';
import { useSeeAllLink } from './dashboard-card-header';

function numeric(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function PaymentMixCard({
  title,
  subtitle,
  points,
  formatValue,
  formatCompact,
  seeAllHref,
  loading = false,
}: {
  title: string;
  subtitle?: string | undefined;
  points: readonly DashboardAnalyticsPoint[];
  formatValue(value: number): string;
  formatCompact(value: number): string;
  seeAllHref?: string | undefined;
  loading?: boolean;
}) {
  const { copy } = useBackofficeLocalization();
  const { text } = useDashboardI18n();
  const seeAll = useSeeAllLink(seeAllHref);
  const sorted = [...points].sort((a, b) => numeric(b.value) - numeric(a.value));
  const total = sorted.reduce((sum, point) => sum + numeric(point.value), 0);

  return (
    <DChartFrame
      className="h-full"
      title={title}
      period={subtitle}
      action={seeAll}
      loading={loading}
      skeleton="composition"
    >
      {total > 0 ? (
        <DDonutChart
          aria-label={title}
          segments={sorted.map((point) => ({
            id: point.label,
            label: copy(point.label),
            value: numeric(point.value),
            valueLabel: formatCompact(numeric(point.value)),
            fullValueLabel: formatValue(numeric(point.value)),
          }))}
          total={{ label: text('total'), value: total, format: formatCompact }}
          legendMaxHeight={120}
          animate
        />
      ) : (
        // No payments yet: the ring stays, drawn as one neutral track with no figures.
        <DDonutChart
          aria-label={title}
          segments={[{ id: 'none', label: '—', value: 1, tone: 'neutral', valueLabel: '—' }]}
          total={{ label: text('total'), value: '—' }}
          legend="none"
        />
      )}
    </DChartFrame>
  );
}
