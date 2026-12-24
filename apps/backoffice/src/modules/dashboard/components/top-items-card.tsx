import { DBarList, DChartFrame, type BarListItem } from '@digvation/ui';

import { useSeeAllLink } from './dashboard-card-header';

// No sales yet: the list keeps its shape with empty rows and no figures.
const placeholderItems: BarListItem[] = [0, 1, 2, 3, 4].map((index) => ({
  id: `none-${index}`,
  label: '—',
  value: 0,
}));

export function TopItemsCard({
  title,
  subtitle,
  items,
  highlightLabel,
  formatCompact,
  seeAllHref,
  loading = false,
}: {
  title: string;
  subtitle?: string | undefined;
  items: readonly BarListItem[];
  highlightLabel: string;
  formatCompact(value: number): string;
  seeAllHref?: string | undefined;
  loading?: boolean;
}) {
  const seeAll = useSeeAllLink(seeAllHref);

  return (
    <DChartFrame
      className="h-full"
      title={title}
      period={subtitle}
      action={seeAll}
      loading={loading}
      skeleton="services"
    >
      <DBarList
        animate
        aria-label={title}
        items={items.length ? items : placeholderItems}
        maxHeight={160}
        highlightLabel={highlightLabel}
        valueFormat={formatCompact}
      />
    </DChartFrame>
  );
}
