import {
  DCurrencyInput,
  DDialog,
  DInput,
  DSelect,
  DSkeleton,
  DToggle,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import {
  RecordCallout,
  RecordCard,
  RecordDialogFooter,
  RecordEditButton,
  RecordFact,
  RecordPanel,
  RecordSectionTitle,
} from '../../shared/ui/record-dialog';
import type { LoyaltyApi, LoyaltyEarningMode } from './loyalty-api';
import {
  draftFromConfiguration,
  formatLoyaltyMoney,
  transactionEarningExample,
  updateInputFromDraft,
  validateDraft,
  type LoyaltyConfigurationDraft,
} from './loyalty-configuration-model';

const key = ['loyalty', 'configuration'] as const;

/** Localization keys; render through `copy()`. */
const modeCopy: Record<LoyaltyEarningMode, { label: string; description: string }> = {
  PER_ITEM: {
    label: 'Per item',
    description: 'Points are counted for every product or service by its points-per-unit rule.',
  },
  TRANSACTION_TOTAL: {
    label: 'By transaction total',
    description: 'Points are counted from the transaction total, for every full step amount.',
  },
};

export function LoyaltyConfigurationSection({
  api,
  canConfigure,
}: {
  api: LoyaltyApi;
  canConfigure: boolean;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { copy, locale } = useBackofficeLocalization();
  const pointsLabel = (points: number) => `${points} ${copy('points')} / ${copy('unit')}`;
  const configuration = useQuery({ queryKey: key, queryFn: () => api.getConfiguration() });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<LoyaltyConfigurationDraft | null>(null);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const currency = configuration.data?.currency ?? '';
  const currencyLabel = currency === 'IDR' ? 'Rp' : currency;

  const edit = () => {
    const current = configuration.data;
    if (!current) return;
    setDraft(draftFromConfiguration(current));
    setTouched(new Set());
    setOpen(true);
  };
  const change = <K extends keyof LoyaltyConfigurationDraft>(
    field: K,
    value: LoyaltyConfigurationDraft[K],
  ) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current));
    setTouched((current) => new Set(current).add(field));
  };

  const errors = draft ? validateDraft(draft) : {};
  const valid = draft !== null && Object.keys(errors).length === 0;
  const shown = (field: keyof typeof errors) => {
    const message = touched.has(field) ? errors[field] : undefined;
    return message ? copy(message) : undefined;
  };
  const example =
    draft && draft.earningMode === 'TRANSACTION_TOTAL'
      ? transactionEarningExample({
          amountPerStep: draft.amountPerStep,
          pointsPerStep: draft.pointsPerStep,
          currency,
          locale: locale === 'en' ? 'en-US' : 'id-ID',
          pointsWord: copy('points'),
        })
      : null;

  const refresh = () => void queryClient.invalidateQueries({ queryKey: key });
  const save = async () => {
    const current = configuration.data;
    if (!current || !draft || !valid || saving) return;
    setSaving(true);
    try {
      await api.updateConfiguration(updateInputFromDraft(draft, current.version));
      refresh();
      setOpen(false);
      showToast({ variant: 'success', title: copy('Point settings updated.') });
    } catch (error) {
      if (!isSessionExpiredError(error))
        showToast({
          variant: 'danger',
          title: normalizeBackofficeApiError(error, copy('Point settings could not be saved.'))
            .safeMessage,
        });
      refresh();
    } finally {
      setSaving(false);
    }
  };

  const data = configuration.data;
  const money = (amount: string) =>
    formatLoyaltyMoney(amount, currency).replace(/^(\D+)(?=\d)/, '$1 ');
  return (
    <RecordCard
      title={copy('Loyalty points')}
      trailing={
        canConfigure && data ? (
          <RecordEditButton label={copy('Change settings')} onClick={edit} />
        ) : null
      }
    >
      <p className="text-sm text-(--color-text-muted)">
        {copy('Point redemption value and how customers earn points.')}
      </p>
      {configuration.isLoading ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2" role="status" aria-busy="true">
          {[0, 1, 2, 3].map((tile) => (
            <DSkeleton key={tile} height={40} />
          ))}
        </div>
      ) : data ? (
        <dl className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <RecordFact label={copy('Point redemption value')}>
            {data.pointValue ? `1 ${copy('point')} = ${money(data.pointValue)}` : '—'}
          </RecordFact>
          <RecordFact label={copy('Standard point earning')}>
            {data.earningMode === 'TRANSACTION_TOTAL'
              ? data.transactionAmountPerStep && data.transactionPointsPerStep
                ? `${money(data.transactionAmountPerStep)} = ${data.transactionPointsPerStep} ${copy('point')}`
                : '—'
              : data.defaultEarningBehavior === 'FIXED'
                ? pointsLabel(data.defaultFixedPointsPerUnit)
                : copy('No points unless an item has its own rule')}
          </RecordFact>
          <RecordFact label={copy('How points are earned')}>
            {copy(data.earningMode === 'PER_ITEM' ? 'Per item' : 'From transaction value')}
          </RecordFact>
          <RecordFact label={copy('When a transaction uses points')}>
            {copy(
              data.earnWhileRedeemingPolicy === 'EARN_WHEN_REDEEMING'
                ? 'Still earns points'
                : 'No new points',
            )}
          </RecordFact>
        </dl>
      ) : null}
      <DDialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={copy('Point settings')}
        footer={
          <RecordDialogFooter
            onClose={() => setOpen(false)}
            onSave={() => void save()}
            disabled={!valid}
            saving={saving}
          />
        }
      >
        {draft ? (
          <div className="space-y-4">
            <RecordPanel className="@container">
              <RecordSectionTitle>{copy('Point redemption')}</RecordSectionTitle>
              <div className="mt-4">
                <DCurrencyInput
                  label={`${copy('Point redemption value')} (${currencyLabel})`}
                  value={draft.pointValue}
                  onValueChange={(value) => change('pointValue', value)}
                  error={shown('pointValue')}
                  hint={copy('The rupiah value of 1 point when redeemed.')}
                />
              </div>
            </RecordPanel>

            <RecordPanel className="@container">
              <RecordSectionTitle>{copy('Earning points')}</RecordSectionTitle>
              <div className="mt-4 space-y-4">
                <DSelect
                  label={copy('How points are earned')}
                  value={draft.earningMode}
                  clearable={false}
                  options={(Object.keys(modeCopy) as LoyaltyEarningMode[]).map((mode) => ({
                    value: mode,
                    label: copy(modeCopy[mode].label),
                  }))}
                  hint={copy(modeCopy[draft.earningMode].description)}
                  onValueChange={(value) => {
                    if (value === 'PER_ITEM' || value === 'TRANSACTION_TOTAL')
                      change('earningMode', value);
                  }}
                />
                {draft.earningMode === 'PER_ITEM' ? (
                  <>
                    <DSelect
                      label={copy('Default earning')}
                      value={draft.behavior}
                      clearable={false}
                      options={[
                        { value: 'FIXED', label: copy('Gets points') },
                        { value: 'EXCLUDED', label: copy('Gets no points') },
                      ]}
                      onValueChange={(value) => {
                        if (value === 'FIXED' || value === 'EXCLUDED') change('behavior', value);
                      }}
                    />
                    {draft.behavior === 'FIXED' ? (
                      <DInput
                        label={copy('Points per unit')}
                        inputMode="numeric"
                        value={draft.pointsPerUnit}
                        onChange={(value) => change('pointsPerUnit', value)}
                        error={shown('pointsPerUnit')}
                        hint={copy('Points for every unit of a product or service.')}
                      />
                    ) : null}
                    <p className="text-xs text-(--color-text-muted)">
                      {copy(
                        'Item point rules are still set in Catalog and do not change when you switch methods.',
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="grid items-start gap-4 @sm:grid-cols-2">
                      <DCurrencyInput
                        label={`${copy('Transaction amount per step')} (${currencyLabel})`}
                        value={draft.amountPerStep}
                        onValueChange={(value) => change('amountPerStep', value)}
                        placeholder="200000"
                        error={shown('amountPerStep')}
                        hint={copy('In rupiah.')}
                      />
                      <DInput
                        label={copy('Points per step')}
                        inputMode="numeric"
                        value={draft.pointsPerStep}
                        onChange={(value) => change('pointsPerStep', value)}
                        placeholder="1"
                        error={shown('pointsPerStep')}
                        hint={copy('Points for every full step.')}
                      />
                    </div>
                    {example ? (
                      <RecordCallout
                        rule={`${copy('Every')} ${example.rule}`}
                        example={
                          example.sample
                            ? `${copy('Example')}: ${copy('transaction')} ${example.sample.amount} ${copy('earns')} ${example.sample.points} ${copy('points')}`
                            : null
                        }
                        note={copy(
                          'Full steps only; the remainder is not counted. The transaction amount is counted before tax and point redemption, after promotions and discounts.',
                        )}
                      />
                    ) : null}
                    <p className="text-xs text-(--color-text-muted)">
                      {copy(
                        'Item point rules stay saved in Catalog but are not used while this method is active.',
                      )}
                    </p>
                  </>
                )}
              </div>
            </RecordPanel>

            <RecordPanel>
              <RecordSectionTitle>{copy('When points are used')}</RecordSectionTitle>
              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-(--color-text)">
                    {copy('Earn points while using points')}
                  </p>
                  <p className="mt-0.5 text-xs text-(--color-text-muted)">
                    {draft.earnWhileRedeeming
                      ? copy(
                          'On: redeeming points does not stop the transaction from earning new points.',
                        )
                      : copy('Off: a transaction that uses points earns no new points.')}
                  </p>
                </div>
                <DToggle
                  checked={draft.earnWhileRedeeming}
                  onChange={(checked) => change('earnWhileRedeeming', checked)}
                  ariaLabel={copy('Earn points while using points')}
                />
              </div>
            </RecordPanel>
          </div>
        ) : null}
      </DDialog>
    </RecordCard>
  );
}
