import { DBadge, DSkeleton } from '@digvation/ui';
import { Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import type { LoyaltyApi } from '../../../modules/loyalty/loyalty-api';
import type { CatalogManagementItem } from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';
import { CatalogInfoTile } from './catalog-shared';

const keys = {
  configuration: ['loyalty', 'configuration'] as const,
  rules: ['loyalty', 'earning-rules'] as const,
};

export function CatalogLoyaltyTile({
  item,
  api,
}: {
  item: CatalogManagementItem;
  api: LoyaltyApi;
}) {
  const { copy } = useCatalogLocalization();
  const configuration = useQuery({
    queryKey: keys.configuration,
    queryFn: () => api.getConfiguration(),
  });
  const rules = useQuery({ queryKey: keys.rules, queryFn: () => api.listEarningRules() });
  const rule = rules.data?.find((candidate) => candidate.catalogItemId === item.id);
  const behavior = rule?.behavior ?? configuration.data?.defaultEarningBehavior;
  const points = rule?.fixedPointsPerUnit ?? configuration.data?.defaultFixedPointsPerUnit;
  const excluded = behavior === 'EXCLUDED';
  const effective = excluded
    ? copy('No points')
    : points !== undefined
      ? `+${points} ${copy('points')}`
      : copy('Not set');

  return (
    <CatalogInfoTile
      label={copy('Member loyalty points')}
      icon={<Star className="size-3.5" aria-hidden="true" />}
      className="border-[var(--color-brand)]/20 bg-[var(--color-brand)]/[0.035]"
    >
      {configuration.isLoading || rules.isLoading ? (
        <DSkeleton className="mt-2 h-12" />
      ) : (
        <>
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {excluded ? effective : `${effective} `}
                {!excluded ? (
                  <span className="font-medium text-[var(--color-text-muted)]">
                    / {copy('unit')}
                  </span>
                ) : null}
              </p>
            </div>
            <DBadge variant={excluded ? 'secondary' : 'success'}>
              {excluded ? copy('Inactive') : copy('Active')}
            </DBadge>
          </div>
          <p className="mt-1.5 text-[11px] leading-4 text-[var(--color-text-muted)]">
            {excluded
              ? copy('This item does not give member points.')
              : rule
                ? copy('Uses a specific point rule for this item.')
                : copy('Follows the business point setting.')}
          </p>
        </>
      )}
    </CatalogInfoTile>
  );
}
