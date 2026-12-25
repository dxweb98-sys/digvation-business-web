import {
  DBadge,
  DButton,
  DCurrencyInput,
  DDatePicker,
  DDecimalInput,
  DDialog,
  DInfoNote,
  DInput,
  DSelect,
  DToggle,
  useToast,
} from '@digvation/ui';
import { useMemo, useState, type ReactNode } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import { useFormState } from '../../shared/forms/use-form-state';
import {
  categoriesChange,
  categoryItemScopeChange,
  createPromotionEditorForm,
  discountTypeChange,
  modeChange,
  scopeChange,
  toPromotionWriteInput,
  validatePromotionEditorForm,
  type PromotionEditorStep,
} from './promotion-editor-form';
import { ItemVariantTargetSelector, TargetSelector } from './promotion-target-selectors';
import type {
  Promotion,
  PromotionAudience,
  PromotionDiscountType,
  PromotionMode,
  PromotionReferenceOptions,
  PromotionScope,
  PromotionsApi,
} from './promotions-api';
import { usePromotionsLocalization, type PromotionMessageKey } from './promotions-localization';

const statusKey = {
  ACTIVE: 'active',
  SCHEDULED: 'scheduled',
  EXPIRED: 'expired',
  DISABLED: 'disabled',
} as const satisfies Record<Promotion['status'], PromotionMessageKey>;

export function PromotionDialog({
  promotion,
  options,
  api,
  membershipAvailable,
  multiLocation,
  onClose,
  onChanged,
}: {
  promotion: Promotion | null;
  options: PromotionReferenceOptions;
  api: PromotionsApi;
  /** MEMBERS_ONLY needs the Membership capability; Runtime enforces it too. */
  membershipAvailable: boolean;
  /** Location scope is only offered when the business can use more than one location. */
  multiLocation: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const copy = usePromotionsLocalization();
  const { showToast } = useToast();
  const {
    values: form,
    patch,
    setField,
  } = useFormState(() => createPromotionEditorForm(promotion));
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<PromotionEditorStep>('INFORMATION');
  const { valid, periodValid } = validatePromotionEditorForm(form);
  const [locationsRestricted, setLocationsRestricted] = useState(form.locationIds.length > 0);
  const locationsValid = !multiLocation || !locationsRestricted || form.locationIds.length > 0;

  const categoryItemOptions = useMemo(() => {
    const selectedCategories = new Set(form.categoryIds);
    return options.items.filter(
      (option) => option.categoryId && selectedCategories.has(option.categoryId),
    );
  }, [form.categoryIds, options.items]);

  const selectedItemGroups = useMemo(() => {
    const parentIds = new Set(form.itemIds);
    for (const variant of options.variants) {
      if (form.variantIds.includes(variant.id) && variant.catalogItemId) {
        parentIds.add(variant.catalogItemId);
      }
    }
    return parentIds;
  }, [form.itemIds, form.variantIds, options.variants]);

  const save = async () => {
    if (!valid || !locationsValid || saving) return;
    setSaving(true);
    const input = toPromotionWriteInput(form, { membershipAvailable });
    try {
      if (promotion) await api.update(promotion, input);
      else await api.create(input);
      onChanged();
      onClose();
      showToast({ variant: 'success', title: copy('saved') });
    } catch (error) {
      if (!isSessionExpiredError(error)) {
        const normalized = normalizeBackofficeApiError(error);
        const title =
          normalized.code === 'CAPABILITY_NOT_ENTITLED'
            ? copy('membershipUnavailable')
            : normalized.code === 'FORBIDDEN' || normalized.status === 403
              ? copy('forbidden')
              : normalized.status !== null && normalized.status >= 500
                ? copy('serverError')
                : normalized.safeMessage || copy('saveFailed');
        showToast({ variant: 'danger', title });
      }
    } finally {
      setSaving(false);
    }
  };

  const targetSummary =
    form.scope === 'TRANSACTION'
      ? copy('allItems')
      : form.scope === 'CATEGORY'
        ? `${form.categoryIds.length} ${copy('category')}`
        : selectedItemGroups.size > 0
          ? `${selectedItemGroups.size} ${copy('activeShort')}`
          : copy('allItems');

  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      ariaLabel={promotion ? copy('edit') : copy('add')}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span>{promotion ? copy('edit') : copy('add')}</span>
          {promotion?.code ? <DBadge variant="info">{promotion.code}</DBadge> : null}
          {promotion ? (
            <DBadge variant={promotion.status === 'ACTIVE' ? 'success' : 'secondary'}>
              {copy(statusKey[promotion.status])}
            </DBadge>
          ) : null}
        </span>
      }
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary" onClick={onClose}>
            {copy('cancel')}
          </DButton>
          <DButton
            onClick={() => void save()}
            disabled={!valid || !locationsValid || saving}
            loading={saving}
          >
            {copy('save')}
          </DButton>
        </div>
      }
    >
      <div className="space-y-5">
        <PromotionPanel ariaLabel={copy('promotionInfo')} className="p-5">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
              <DInput
                label={copy('code')}
                value={form.code}
                disabled={form.mode === 'AUTOMATIC'}
                onChange={(value) => setField('code', value.toUpperCase())}
                placeholder={
                  form.mode === 'AUTOMATIC' ? copy('automatic') : copy('codePlaceholder')
                }
              />
              <DInput
                label={copy('promoName')}
                value={form.name}
                onChange={(value) => setField('name', value)}
                placeholder={copy('namePlaceholder')}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <DSelect
                label={copy('mode')}
                value={form.mode}
                clearable={false}
                options={[
                  { value: 'AUTOMATIC', label: copy('automatic') },
                  { value: 'CODE', label: copy('codeMode') },
                ]}
                onChange={(value) => patch(modeChange(value as PromotionMode))}
              />
              <DSelect
                label={copy('audience')}
                value={form.audience}
                clearable={false}
                options={[
                  { value: 'ALL', label: copy('audienceAll') },
                  {
                    value: 'MEMBERS_ONLY',
                    label: copy('audienceMembersOnly'),
                    disabled: !membershipAvailable,
                  },
                ]}
                onChange={(value) => setField('audience', value as PromotionAudience)}
                hint={
                  !membershipAvailable && form.audience === 'ALL'
                    ? copy('audienceMembershipRequired')
                    : form.audience === 'MEMBERS_ONLY'
                      ? copy('audienceMembersOnlyHint')
                      : undefined
                }
              />
              <DSelect
                label={copy('status')}
                value={form.enabled ? 'ENABLED' : 'DISABLED'}
                clearable={false}
                options={[
                  { value: 'ENABLED', label: copy('enabled') },
                  { value: 'DISABLED', label: copy('disabled') },
                ]}
                onChange={(value) => setField('enabled', value === 'ENABLED')}
                hint={copy('statusHint')}
              />
            </div>
            {!membershipAvailable && form.audience === 'MEMBERS_ONLY' ? (
              <DInfoNote variant="warning">{copy('audienceMembershipInactive')}</DInfoNote>
            ) : null}
          </div>
        </PromotionPanel>

        <PromotionPanel ariaLabel={copy('settings')}>
          <PromotionEditorTabs
            value={step}
            ariaLabel={copy('settings')}
            onChange={setStep}
            tabs={[
              { value: 'INFORMATION', label: copy('discount') },
              { value: 'TARGET', label: copy('scope'), meta: targetSummary },
            ]}
          />

          {step === 'INFORMATION' ? (
            <div role="tabpanel" aria-label={copy('discount')} className="px-5">
              <FormRow title={copy('discountType')} hint={copy('discountTypeHint')}>
                <DSelect
                  aria-label={copy('discountType')}
                  value={form.discountType}
                  clearable={false}
                  options={[
                    { value: 'PERCENTAGE', label: copy('percentageOption') },
                    { value: 'FIXED_AMOUNT', label: copy('fixedOption') },
                  ]}
                  onChange={(value) => patch(discountTypeChange(value as PromotionDiscountType))}
                />
              </FormRow>

              <FormRow
                title={copy('value')}
                hint={copy(
                  form.discountType === 'PERCENTAGE' ? 'valuePercentHint' : 'valueFixedHint',
                )}
              >
                {form.discountType === 'PERCENTAGE' ? (
                  <DDecimalInput
                    aria-label={copy('value')}
                    value={form.discountValue}
                    suffix="%"
                    placeholder="10"
                    scale={2}
                    onValueChange={(value) => setField('discountValue', value)}
                  />
                ) : (
                  <DCurrencyInput
                    aria-label={copy('value')}
                    value={form.discountValue}
                    currencySymbol="Rp"
                    placeholder={copy('minimumPlaceholder')}
                    onValueChange={(value) => setField('discountValue', value)}
                  />
                )}
              </FormRow>

              {form.discountType === 'PERCENTAGE' ? (
                <FormRow title={copy('maximum')} hint={copy('maximumHint')}>
                  <DCurrencyInput
                    aria-label={copy('maximum')}
                    value={form.maximumDiscount}
                    currencySymbol="Rp"
                    placeholder={copy('maximumPlaceholder')}
                    onValueChange={(value) => setField('maximumDiscount', value)}
                  />
                </FormRow>
              ) : null}

              <FormRow title={copy('minimum')} hint={copy('minimumHint')}>
                <DCurrencyInput
                  aria-label={copy('minimum')}
                  value={form.minimumPurchase}
                  currencySymbol="Rp"
                  placeholder={copy('minimumPlaceholder')}
                  onValueChange={(value) => setField('minimumPurchase', value)}
                />
              </FormRow>

              <TargetBlock title={copy('effectivity')} hint={copy('periodHint')}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <DDatePicker
                    label={copy('effectiveFrom')}
                    variant="date-time"
                    value={form.effectiveFrom}
                    onChange={(value) =>
                      setField('effectiveFrom', value == null ? '' : String(value))
                    }
                    onClear={() => setField('effectiveFrom', '')}
                    clearable
                  />
                  <DDatePicker
                    label={copy('effectiveUntil')}
                    variant="date-time"
                    value={form.effectiveUntil}
                    onChange={(value) =>
                      setField('effectiveUntil', value == null ? '' : String(value))
                    }
                    onClear={() => setField('effectiveUntil', '')}
                    clearable
                    error={periodValid ? undefined : copy('invalid')}
                  />
                </div>
              </TargetBlock>
            </div>
          ) : (
            <div role="tabpanel" aria-label={copy('scope')} className="px-5">
              <FormRow title={copy('appliesTo')} hint={copy('appliesToHint')}>
                <DSelect
                  aria-label={copy('appliesTo')}
                  value={form.scope}
                  clearable={false}
                  options={[
                    { value: 'TRANSACTION', label: copy('allTransactions') },
                    { value: 'CATEGORY', label: copy('perCategory') },
                    { value: 'ITEM', label: copy('perItemVariant') },
                  ]}
                  onChange={(value) => patch(scopeChange(value as PromotionScope))}
                />
              </FormRow>

              {form.scope === 'ITEM' ? (
                <TargetBlock
                  title={copy('targetItem')}
                  hint={copy('targetItemHint')}

                  count={`${selectedItemGroups.size} ${copy('selected')}`}
                >
                  <ItemVariantTargetSelector
                    items={options.items}
                    variants={options.variants}
                    itemIds={form.itemIds}
                    variantIds={form.variantIds}
                    onItemsChange={(itemIds) => setField('itemIds', itemIds)}
                    onVariantsChange={(variantIds) => setField('variantIds', variantIds)}
                    emptyLabel={copy('noOptions')}
                    specificLabel={copy('specificVariants')}
                    includedLabel={copy('includedViaParent')}
                    notIncludedLabel={copy('notIncluded')}
                    parentIncludesVariantsLabel={copy('parentIncludesVariants')}
                    activeLabel={copy('active')}
                    searchLabel={copy('searchTargets')}
                    searchPlaceholder={copy('searchTargetsPlaceholder')}
                    noSearchResults={copy('noTargetSearchResults')}
                  />
                </TargetBlock>
              ) : null}

              {form.scope === 'CATEGORY' ? (
                <>
                  <FormRow title={copy('allItemsInCategory')} hint={copy('allItemsInCategoryHint')}>
                    <div className="flex justify-end">
                      <DToggle
                        checked={form.categoryItemScope === 'ALL'}
                        onChange={(checked) =>
                          patch(categoryItemScopeChange(checked ? 'ALL' : 'SELECTED'))
                        }
                        ariaLabel={copy('allItemsInCategory')}
                      />
                    </div>
                  </FormRow>

                  <TargetBlock
                    title={copy('category')}
                    hint={copy('targetCategoryHint')}

                    count={`${form.categoryIds.length} ${copy('selected')}`}
                  >
                    <TargetSelector
                      hideLabel
                      label={copy('category')}
                      options={options.categories}
                      selected={form.categoryIds}
                      onChange={(ids) => patch(categoriesChange(form, ids, options.items))}
                      emptyLabel={copy('noOptions')}
                    />
                  </TargetBlock>

                  {form.categoryItemScope === 'SELECTED' ? (
                    <TargetBlock title={copy('selectCategoryItems')}>
                      <TargetSelector
                        hideLabel
                        label={copy('selectCategoryItems')}
                        options={categoryItemOptions}
                        selected={form.itemIds}
                        onChange={(itemIds) => setField('itemIds', itemIds)}
                        emptyLabel={copy('noCategoryItems')}
                      />
                    </TargetBlock>
                  ) : null}
                </>
              ) : null}

              {multiLocation ? (
                <>
                  <FormRow
                    title={copy('locations')}
                    hint={copy(locationsRestricted ? 'locationsSelectedHint' : 'locationsAllHint')}
                  >
                    <DSelect
                      aria-label={copy('locations')}
                      value={locationsRestricted ? 'SELECTED' : 'ALL'}
                      clearable={false}
                      options={[
                        { value: 'ALL', label: copy('allLocations') },
                        { value: 'SELECTED', label: copy('selectedLocations') },
                      ]}
                      onChange={(value) => {
                        setLocationsRestricted(value === 'SELECTED');
                        if (value === 'ALL') setField('locationIds', []);
                      }}
                    />
                  </FormRow>
                  {locationsRestricted ? (
                    <TargetBlock title={copy('selectLocations')} bare>
                      <TargetSelector
                        hideLabel
                        label={copy('locations')}
                        options={options.locations}
                        selected={form.locationIds}
                        onChange={(locationIds) => setField('locationIds', locationIds)}
                        emptyLabel={copy('noOptions')}
                      />
                      {!form.locationIds.length ? (
                        <p className="mt-2 text-xs text-[var(--color-danger)]">
                          {copy('selectLocation')}
                        </p>
                      ) : null}
                    </TargetBlock>
                  ) : null}
                </>
              ) : null}
            </div>
          )}
        </PromotionPanel>
      </div>
    </DDialog>
  );
}

/* Promotion-local composition in the accepted Backoffice dialog language (see Catalog). */

/** Title and hint on the left, control on the right; rows are divided like Catalog item settings. */
function FormRow({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-[var(--color-border)] py-4 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
        {hint ? <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{hint}</p> : null}
      </div>
      <div className="shrink-0" style={{ width: 200 }}>
        {children}
      </div>
    </div>
  );
}

function TargetBlock({
  title,
  hint,
  count,
  bare = false,
  children,
}: {
  title: string;
  hint?: string;
  count?: string;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3 border-b border-[var(--color-border)] py-4 last:border-b-0">
      {bare ? null : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
            {hint ? <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{hint}</p> : null}
          </div>
          {count ? <DBadge variant="outline">{count}</DBadge> : null}
        </div>
      )}
      {children}
    </div>
  );
}

function PromotionPanel({
  children,
  ariaLabel,
  className = '',
}: {
  children: ReactNode;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <section
      aria-label={ariaLabel}
      className={`overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}

function PromotionEditorTabs({
  value,
  tabs,
  onChange,
  ariaLabel,
}: {
  value: PromotionEditorStep;
  tabs: Array<{ value: PromotionEditorStep; label: string; meta?: string }>;
  onChange: (value: PromotionEditorStep) => void;
  ariaLabel: string;
}) {
  return (
    <div className="border-b border-[var(--color-border)] px-4 pt-3">
      <div role="tablist" aria-label={ariaLabel} className="flex min-w-0 gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const selected = value === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(tab.value)}
              className={`border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                selected
                  ? 'border-[var(--color-brand)] text-[var(--color-brand)]'
                  : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab.label}
              {tab.meta ? (
                <span className="ml-1.5 rounded-full bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-[10px]">
                  {tab.meta}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
