import { useRuntime } from '@digvation/business-runtime';
import { hasSessionFeature } from '@digvation/business-auth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { canPerformBackofficeAction } from '../../../auth/backoffice-access';
import { useBackofficeAuth } from '../../../auth/backoffice-auth-context';
import { commissionAmountLabel } from '../../../modules/commission/product-commission-model';
import { ProductCommissionApi } from '../../../modules/commission/product-commission-api';
import { ProductCommissionSection } from '../../../modules/commission/product-commission-section';
import { LoyaltyApi } from '../../../modules/loyalty/loyalty-api';
import { LoyaltyConfigurationSection } from '../../../modules/loyalty/loyalty-configuration-section';
import { LoyaltyResetSection } from '../../../modules/loyalty/loyalty-reset-section';
import { CatalogApi } from '../../catalog/api/catalog-api';
import { BusinessSettingsApi } from '../api/business-settings-api';
import { NAMESPACE_LABELS, formatNumberingSerial } from '../model/business-numbering';
import { useBusinessLocalization } from '../localization/use-business-localization';
import { BusinessInformationDialog } from './business-information-dialog';
import { BusinessLocationsSection } from './business-locations-section';
import { BusinessNumberingSection } from './business-numbering-section';
import {
  BusinessPreviewCard,
  BusinessProfileHero,
  BusinessSectionHeading,
} from './business-overview';
import { BusinessTaxSection } from './business-tax-section';

const keys = {
  configuration: ['business-settings', 'configuration'] as const,
  locations: ['business-settings', 'locations'] as const,
  numbering: ['business-settings', 'numbering'] as const,
};

export type BusinessView = 'overview' | 'locations' | 'numbering' | 'commission';

/** The Business overview, or one of the list pages opened from it. */
export function BusinessPage({ view = 'overview' }: { view?: BusinessView }) {
  const { session, createApiClient } = useBackofficeAuth();
  const runtime = useRuntime();
  const queryClient = useQueryClient();
  const [editingInformation, setEditingInformation] = useState(false);
  const { copy } = useBusinessLocalization();
  const api = useMemo(
    () => new BusinessSettingsApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );

  const loyaltyApi = useMemo(
    () => new LoyaltyApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );
  const commissionApi = useMemo(
    () => new ProductCommissionApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );
  const catalogApi = useMemo(
    () => new CatalogApi(createApiClient(runtime.apiBaseUrl)),
    [createApiClient, runtime.apiBaseUrl],
  );
  const hasPosProduct = Boolean(session && hasSessionFeature(session.access, 'POS'));
  const hasTaxCapability = Boolean(session && hasSessionFeature(session.access, 'TAX_FISCAL'));
  const canViewCommission = Boolean(
    hasPosProduct &&
    session &&
    hasSessionFeature(session.access, 'POS_PRODUCT_COMMISSION') &&
    canPerformBackofficeAction(session, 'viewCommission'),
  );
  const canConfigureCommission = Boolean(
    hasPosProduct &&
    session &&
    hasSessionFeature(session.access, 'POS_PRODUCT_COMMISSION') &&
    canPerformBackofficeAction(session, 'configureCommission'),
  );
  const hasLoyaltyCapability = Boolean(
    session && hasSessionFeature(session.access, 'LOYALTY_POINTS'),
  );
  const canViewLoyalty = Boolean(
    hasLoyaltyCapability && session && canPerformBackofficeAction(session, 'viewLoyalty'),
  );
  const canConfigureLoyalty = Boolean(
    hasLoyaltyCapability && session && canPerformBackofficeAction(session, 'configureLoyalty'),
  );
  const canViewProfile = Boolean(
    session && canPerformBackofficeAction(session, 'viewBusinessProfile'),
  );
  const canUpdateProfile = Boolean(
    session && canPerformBackofficeAction(session, 'updateBusinessProfile'),
  );
  const canViewLocations = Boolean(
    session && canPerformBackofficeAction(session, 'viewSellingLocations'),
  );
  const canCreateLocation = Boolean(
    session && canPerformBackofficeAction(session, 'createSellingLocation'),
  );
  const canUpdateLocation = Boolean(
    session && canPerformBackofficeAction(session, 'updateSellingLocation'),
  );

  const overview = view === 'overview';
  const configuration = useQuery({
    queryKey: keys.configuration,
    queryFn: () => api.getConfiguration(),
    enabled: canViewProfile && overview,
  });
  const locations = useQuery({
    queryKey: keys.locations,
    queryFn: () => api.listLocations({ limit: 100, offset: 0 }),
    enabled: canViewLocations && (overview || view === 'locations'),
  });
  const numbering = useQuery({
    queryKey: keys.numbering,
    queryFn: () => api.getNumbering(),
    enabled: canViewProfile && (overview || view === 'numbering'),
  });
  const commissionPreview = useQuery({
    queryKey: ['business-settings', 'commission-preview'] as const,
    queryFn: () => commissionApi.listRules({ limit: 3, offset: 0 }),
    enabled: canViewCommission && overview,
  });

  if (!session) return null;

  const invalidate = (queryKey: readonly string[]) =>
    void queryClient.invalidateQueries({ queryKey });
  const invoiceApplicable = session.effectiveEntitlements.products.includes('POS');
  const visibleNumbering = (numbering.data ?? []).filter(
    (item) => item.namespace !== 'INVOICE' || invoiceApplicable,
  );
  const config = configuration.data;

  if (!overview) {
    const titles = {
      locations: {
        title: copy('Selling locations'),
        description: copy(
          'Branches where sales take place. Deactivated locations stay in history.',
        ),
      },
      numbering: {
        title: copy('Numbering'),
        description: copy(
          'Used when a code is left empty. Changes apply to future codes only; existing codes and the current number never change.',
        ),
      },
      commission: {
        title: copy('Product commission'),
        description: copy('Commission per item for selected products.'),
      },
    }[view];
    return (
      <BackofficePage>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-(--color-brand)">
            {copy('Business')}
          </p>
          <div className="mt-2 flex items-center justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-[-0.02em]">{titles.title}</h1>
            <Link
              to="/business"
              aria-label={copy('Back to Business')}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-(--color-border) bg-(--color-surface) px-3.5 text-sm font-semibold text-(--color-text) transition-colors hover:bg-(--color-surface-muted)"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {copy('Back')}
            </Link>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-(--color-text-muted)">
            {titles.description}
          </p>
        </div>
        <div className="mt-6">
          {view === 'locations' && canViewLocations ? (
            <BusinessLocationsSection
              items={locations.data?.items ?? []}
              loading={locations.isLoading}
              canCreate={
                canCreateLocation &&
                (hasSessionFeature(session.access, 'MULTI_BRANCH') ||
                  (!locations.isLoading && locations.data?.total === 0))
              }
              canUpdate={canUpdateLocation}
              api={api}
              onChanged={() => invalidate(keys.locations)}
            />
          ) : null}
          {view === 'numbering' && canViewProfile ? (
            <BusinessNumberingSection
              preferences={numbering.data ?? []}
              loading={numbering.isLoading}
              canUpdate={canUpdateProfile}
              invoiceApplicable={invoiceApplicable}
              api={api}
              onChanged={() => invalidate(keys.numbering)}
            />
          ) : null}
          {view === 'commission' && canViewCommission ? (
            <ProductCommissionSection
              api={commissionApi}
              canConfigure={canConfigureCommission}
              loadProducts={(q) =>
                catalogApi.listItems({
                  type: 'PRODUCT',
                  lifecycle: 'ACTIVE',
                  limit: 20,
                  ...(q ? { q } : {}),
                })
              }
            />
          ) : null}
        </div>
      </BackofficePage>
    );
  }

  const showTax = canViewProfile && hasTaxCapability;
  return (
    <BackofficePage>
      <BackofficePageHeader
        eyebrow={copy('Configuration')}
        title={copy('Business')}
        description={copy(
          'Manage the business profile, locations, tax, numbering, and business programs.',
        )}
      />

      <div className="mt-6 space-y-8">
        {canViewProfile ? (
          <BusinessProfileHero
            profile={config?.profile}
            preferences={config?.preferences}
            loading={configuration.isLoading}
            onEdit={canUpdateProfile ? () => setEditingInformation(true) : undefined}
          />
        ) : null}

        {showTax || canViewLoyalty ? (
          <section className="space-y-4">
            <BusinessSectionHeading
              title={copy('Transactions and loyalty')}
              description={copy('Rules that apply to every new transaction.')}
            />
            <div className="grid items-start gap-5 lg:grid-cols-2">
              {showTax ? (
                <BusinessTaxSection
                  tax={config?.tax}
                  loading={configuration.isLoading}
                  canUpdate={canUpdateProfile}
                  api={api}
                  onChanged={() => invalidate(keys.configuration)}
                />
              ) : null}
              {canViewLoyalty ? (
                <LoyaltyConfigurationSection api={loyaltyApi} canConfigure={canConfigureLoyalty} />
              ) : null}
            </div>
            {canViewLoyalty && canConfigureLoyalty ? (
              <LoyaltyResetSection api={loyaltyApi} />
            ) : null}
          </section>
        ) : null}

        {canViewLocations || canViewProfile || canViewCommission ? (
          <section className="space-y-4">
            <BusinessSectionHeading
              title={copy('Business data')}
              description={copy(
                'Lists used across all transactions. Open to view and change all of them.',
              )}
            />
            <div className="grid gap-5 lg:grid-cols-3">
              {canViewLocations ? (
                <BusinessPreviewCard
                  title={copy('Selling locations')}
                  description={copy('Branches where sales take place.')}
                  to="/business/locations"
                  loading={locations.isLoading}
                  total={locations.data?.total ?? 0}
                  unit={copy('locations')}
                  emptyText={copy('No locations yet')}
                  tip={copy('Add or change branches on the Locations page.')}
                  rows={(locations.data?.items ?? []).map((item) => ({
                    key: item.id,
                    primary: item.name,
                    secondary: item.address || copy('Not set'),
                    trailing: item.isMain ? (
                      <span className="text-xs font-medium text-(--color-brand)">
                        {copy('Main branch')}
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-medium ${item.status === 'ACTIVE' ? 'text-(--color-success)' : 'text-(--color-text-muted)'}`}
                      >
                        {copy(item.status === 'ACTIVE' ? 'Active' : 'Inactive')}
                      </span>
                    ),
                  }))}
                />
              ) : null}
              {canViewProfile ? (
                <BusinessPreviewCard
                  title={copy('Numbering')}
                  description={copy('Prefix and digits of automatic codes.')}
                  to="/business/numbering"
                  loading={numbering.isLoading}
                  total={visibleNumbering.length}
                  unit={copy('types')}
                  emptyText={copy('No automatic numbering yet')}
                  tip={copy('Change the prefix and digits on the Numbering page.')}
                  rows={visibleNumbering.map((item) => ({
                    key: item.namespace,
                    primary: copy(NAMESPACE_LABELS[item.namespace]),
                    secondary: `${copy('Prefix')} ${item.prefix} · ${item.padding} ${copy('digits')}`,
                    trailing: (
                      <span className="tabular-nums text-(--color-text-muted)">
                        {item.prefix}-{formatNumberingSerial(item.currentSequence, item.padding)}
                      </span>
                    ),
                  }))}
                />
              ) : null}
              {canViewCommission ? (
                <BusinessPreviewCard
                  title={copy('Product commission')}
                  description={copy('Commission per item for selected products.')}
                  to="/business/commission"
                  loading={commissionPreview.isLoading}
                  total={commissionPreview.data?.total ?? 0}
                  unit={copy('products')}
                  emptyText={copy('No products with commission yet.')}
                  tip={copy('Set commission per product on the Product commission page.')}
                  rows={(commissionPreview.data?.items ?? []).map((rule) => ({
                    key: rule.catalogItemId,
                    primary: rule.itemName,
                    secondary: `${copy('Product')} · ${rule.itemCode}`,
                    trailing: (
                      <span className="tabular-nums text-(--color-text-muted)">
                        {commissionAmountLabel(rule.commissionPerUnit, rule.currency)}
                      </span>
                    ),
                  }))}
                />
              ) : null}
            </div>
          </section>
        ) : null}
      </div>

      {editingInformation && config ? (
        <BusinessInformationDialog
          profile={config.profile}
          preferences={config.preferences}
          api={api}
          onClose={() => setEditingInformation(false)}
          onSaved={() => invalidate(keys.configuration)}
        />
      ) : null}
    </BackofficePage>
  );
}
