import { DInput, DSelect } from '@digvation/ui';
import { Star } from 'lucide-react';

import type {
  LoyaltyConfiguration,
  LoyaltyEarningRule,
} from '../../../../modules/loyalty/loyalty-api';
import { useCatalogLocalization } from '../../localization/use-catalog-localization';
import type { useCatalogItemEditor } from '../model/use-catalog-item-editor';

type CatalogItemEditor = ReturnType<typeof useCatalogItemEditor>;

export function CatalogItemLoyaltySection({
  editor,
  loyaltyRule,
  configuration,
  loading,
  canConfigure,
  loyaltyDraftValid,
}: {
  editor: CatalogItemEditor;
  loyaltyRule: LoyaltyEarningRule | undefined;
  configuration: LoyaltyConfiguration | undefined;
  loading: boolean;
  canConfigure: boolean;
  loyaltyDraftValid: boolean;
}) {
  const { behavior, pointsPerUnit, touched } = editor.loyalty;
  const { setLoyaltyBehavior, setLoyaltyPointsPerUnit } = editor.actions;
  const { copy } = useCatalogLocalization();

  const effectiveBehavior = loyaltyRule?.behavior ?? configuration?.defaultEarningBehavior;
  const effectivePoints =
    loyaltyRule?.fixedPointsPerUnit ?? configuration?.defaultFixedPointsPerUnit ?? 0;
  const followingDefault = !loyaltyRule && !touched;

  return (
    <section
      aria-label={copy('Member loyalty points')}
      className="mt-5 border-t border-[var(--color-border)] pt-5"
    >
      <div className="flex items-center gap-2">
        <Star className="size-4 text-[var(--color-brand)]" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          {copy('Member loyalty points')}
        </h3>
      </div>

      <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
        {loading
          ? copy('Loading point rules...')
          : followingDefault
            ? effectiveBehavior === 'EXCLUDED'
              ? copy('Follows the business setting: no points.')
              : copy('Follows the business setting: {points} points per unit.').replace(
                  '{points}',
                  String(effectivePoints),
                )
            : copy('Uses a specific rule for this item.')}
      </p>

      {!loading && canConfigure ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <DSelect
            label={copy('Point earning')}
            value={behavior}
            clearable={false}
            options={[
              { value: 'FIXED', label: copy('Earns points') },
              { value: 'EXCLUDED', label: copy('No points') },
            ]}
            onChange={(value) => {
              if (value === 'FIXED' || value === 'EXCLUDED') {
                setLoyaltyBehavior(value);
              }
            }}
          />

          {behavior === 'FIXED' ? (
            <DInput
              label={copy('Points per unit')}
              inputMode="numeric"
              value={pointsPerUnit}
              onChange={setLoyaltyPointsPerUnit}
              error={
                touched && !loyaltyDraftValid
                  ? copy('Use a whole number of zero or more.')
                  : undefined
              }
            />
          ) : null}
        </div>
      ) : !loading ? (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">{copy('View only.')}</p>
      ) : null}
    </section>
  );
}
