import {
  DButton,
  DCurrencyInput,
  DDialog,
  DInput,
  DRadio,
  DSelect,
  DSkeleton,
  DToggle,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, Gift, Pencil, Repeat, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import {
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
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
  return (
    <RecordPanel padded={false} ariaLabel={copy('Point settings')}>
      <RecordPanelHeader
        title={copy('Point settings')}
        trailing={
          canConfigure && data ? (
            <DButton
              variant="secondary"
              size="sm"
              leftIcon={<Pencil className="size-4" />}
              onClick={edit}
            >
              {copy('Change settings')}
            </DButton>
          ) : null
        }
      />
      <RecordPanelBody>
        <p className="text-sm text-(--color-text-muted)">
          {copy('Point redemption value and how customers earn points.')}
        </p>
        {configuration.isLoading ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2" role="status" aria-busy="true">
            {[0, 1, 2, 3].map((tile) => (
              <DSkeleton key={tile} height={68} rounded="lg" />
            ))}
          </div>
        ) : data ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <RecordInfoTile
              label={copy('Point redemption value')}
              icon={<Coins className="size-3.5" aria-hidden="true" />}
              value={
                data.pointValue
                  ? `1 ${copy('point')} = ${formatLoyaltyMoney(data.pointValue, data.currency)}`
                  : null
              }
            />
            <RecordInfoTile
              label={copy('How points are earned')}
              icon={<Sparkles className="size-3.5" aria-hidden="true" />}
              value={
                <>
                  {copy(modeCopy[data.earningMode].label)}
                  <span className="mt-0.5 block text-xs font-normal text-(--color-text-muted)">
                    {copy(modeCopy[data.earningMode].description)}
                  </span>
                </>
              }
            />
            <RecordInfoTile
              label={
                data.earningMode === 'TRANSACTION_TOTAL'
                  ? copy('Points per transaction')
                  : copy('Standard point earning')
              }
              icon={<Gift className="size-3.5" aria-hidden="true" />}
              value={
                data.earningMode === 'TRANSACTION_TOTAL'
                  ? data.transactionAmountPerStep && data.transactionPointsPerStep
                    ? `${copy('Every')} ${formatLoyaltyMoney(data.transactionAmountPerStep, data.currency)} → ${data.transactionPointsPerStep} ${copy('points')}`
                    : null
                  : data.defaultEarningBehavior === 'FIXED'
                    ? pointsLabel(data.defaultFixedPointsPerUnit)
                    : copy('No points unless an item has its own rule')
              }
            />
            <RecordInfoTile
              label={copy('When a transaction uses points')}
              icon={<Repeat className="size-3.5" aria-hidden="true" />}
              value={
                data.earnWhileRedeemingPolicy === 'EARN_WHEN_REDEEMING'
                  ? copy('Still earns points')
                  : copy('No new points')
              }
            />
          </div>
        ) : null}
      </RecordPanelBody>
      <DDialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={copy('Point settings')}
        description={copy('These values and rules apply to every transaction.')}
        footer={
          <div className="flex justify-end gap-2">
            <DButton variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              {copy('Cancel')}
            </DButton>
            <DButton onClick={() => void save()} loading={saving} disabled={!valid}>
              {copy('Save')}
            </DButton>
          </div>
        }
      >
        {draft ? (
          <div className="space-y-5">
            <DCurrencyInput
              label={`1 ${copy('point')} = (${currency})`}
              value={draft.pointValue}
              onValueChange={(value) => change('pointValue', value)}
              error={shown('pointValue')}
              hint={copy(
                'The value of a point when it is redeemed in a transaction. Separate from how points are earned.',
              )}
            />

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{copy('How points are earned')}</legend>
              {(Object.keys(modeCopy) as LoyaltyEarningMode[]).map((mode) => {
                const checked = draft.earningMode === mode;
                return (
                  <label
                    key={mode}
                    className={`flex cursor-pointer gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                      checked
                        ? 'border-(--color-brand) bg-(--color-brand)/[0.035] shadow-[inset_0_0_0_1px_var(--color-brand)]'
                        : 'border-(--color-border) bg-(--color-surface) hover:bg-(--color-surface-muted)/50'
                    }`}
                  >
                    <DRadio
                      name="loyalty-earning-mode"
                      value={mode}
                      checked={checked}
                      onChange={() => change('earningMode', mode)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">
                        {copy(modeCopy[mode].label)}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-(--color-text-muted)">
                        {copy(modeCopy[mode].description)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {draft.earningMode === 'PER_ITEM' ? (
              <div className="space-y-5">
                <DSelect
                  label={copy('Standard point earning')}
                  value={draft.behavior}
                  clearable={false}
                  options={[
                    { value: 'FIXED', label: copy('Earns points') },
                    { value: 'EXCLUDED', label: copy('No points') },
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
                ) : (
                  <p className="rounded-(--radius-control) bg-(--color-surface-muted) p-3 text-sm text-(--color-text-muted)">
                    {copy('Products and services earn no points unless they have their own rule.')}
                  </p>
                )}
                <p className="text-xs text-(--color-text-muted)">
                  {copy(
                    'Item point rules are still set in Catalog and do not change when you switch methods.',
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <DCurrencyInput
                  label={copy('Transaction amount per step')}
                  value={draft.amountPerStep}
                  onValueChange={(value) => change('amountPerStep', value)}
                  placeholder="200000"
                  error={shown('amountPerStep')}
                  hint={copy(
                    'In {currency}. Every full multiple of this amount earns points.',
                  ).replace('{currency}', currency)}
                />
                <DInput
                  label={copy('Points per step')}
                  inputMode="numeric"
                  value={draft.pointsPerStep}
                  onChange={(value) => change('pointsPerStep', value)}
                  placeholder="1"
                  error={shown('pointsPerStep')}
                  hint={copy('Points earned for every full step.')}
                />
                {example ? (
                  <div
                    className="rounded-(--radius-control) border border-(--color-brand)/20 bg-(--color-brand)/5 p-3 text-sm"
                    aria-label={copy('Point earning example')}
                  >
                    <p className="font-semibold">
                      {copy('Every')} {example.rule}
                    </p>
                    {example.multiple ? (
                      <p className="mt-1 text-(--color-text-muted)">
                        {copy('Example')}: {example.multiple}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-(--color-text-muted)">
                      {copy(
                        'Full steps only; the remainder is not counted. The transaction amount is counted before tax and point redemption, after promotions and discounts.',
                      )}
                    </p>
                  </div>
                ) : null}
                <p className="text-xs text-(--color-text-muted)">
                  {copy(
                    'Item point rules stay saved in Catalog but are not used while this method is active.',
                  )}
                </p>
              </div>
            )}

            <div className="flex items-start justify-between gap-4 rounded-xl border border-(--color-border) p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{copy('Earn points while using points')}</p>
                <p className="mt-1 text-xs leading-5 text-(--color-text-muted)">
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
          </div>
        ) : null}
      </DDialog>
    </RecordPanel>
  );
}
