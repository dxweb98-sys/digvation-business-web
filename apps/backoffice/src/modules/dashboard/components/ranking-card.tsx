import { DCardList, DChartFrame, DListRow, DNumberTicker } from '@digvation/ui';

import { CardEmpty } from './card-empty';
import { useSeeAllLink } from './dashboard-card-header';

export interface RankingCardItem {
  label: string;
  secondary?: string;
  amount: number;
}

export function RankingCard({
  title,
  subtitle,
  items,
  emptyMessage,
  formatAmount,
  seeAllHref,
  loading = false,
}: {
  title: string;
  subtitle?: string | undefined;
  items: readonly RankingCardItem[];
  emptyMessage: string;
  formatAmount(value: number): string;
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
      skeleton="list"
    >
      {items.length === 0 ? (
        <CardEmpty>{emptyMessage}</CardEmpty>
      ) : (
        <DCardList aria-label={title} maxHeight={216}>
          {items.map((item, index) => (
            <DListRow
              key={`${item.label}:${index}`}
              rank={String(index + 1).padStart(2, '0')}
              title={item.label}
              detail={item.secondary}
              value={<DNumberTicker value={item.amount} format={formatAmount} />}
            />
          ))}
        </DCardList>
      )}
    </DChartFrame>
  );
}
