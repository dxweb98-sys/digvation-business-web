import { DBarList, DCard, type BarListItem } from '@digvation/ui';

import { DashboardCardHeader } from './dashboard-card-header';

export function TopItemsCard({
  title,
  subtitle,
  items,
  emptyMessage,
  highlightLabel,
  formatCompact,
  seeAllHref,
}: {
  title: string;
  subtitle?: string | undefined;
  items: readonly BarListItem[];
  emptyMessage: string;
  highlightLabel: string;
  formatCompact(value: number): string;
  seeAllHref?: string | undefined;
}) {
  return (
    <DCard
      variant="elevated"
      className="h-full rounded-(--radius-card) border border-(--color-border) bg-(--color-surface) p-5 shadow-[0_16px_40px_-34px_var(--color-text)]"
    >
      <DashboardCardHeader title={title} subtitle={subtitle} actionHref={seeAllHref} />
      <div className="mt-4">
        <DBarList
          aria-label={title}
          items={items}
          limit={5}
          highlightLabel={highlightLabel}
          valueFormat={formatCompact}
          empty={
            <div className="flex min-h-44 items-center justify-center text-center text-xs text-(--color-text-muted)">
              {emptyMessage}
            </div>
          }
        />
      </div>
    </DCard>
  );
}
