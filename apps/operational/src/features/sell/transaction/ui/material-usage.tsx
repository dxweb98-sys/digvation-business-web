import { ApiClient } from '@digvation/business-api';
import { hasSessionFeature } from '@digvation/business-auth';
import { DButton, DDecimalInput, DInput, DSelect } from '@digvation/ui';
import { useAuth } from '@digvation/pos-auth';
import { createDecimal } from '@digvation/pos-money';
import { useRuntime } from '@digvation/pos-runtime';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { useOperationalLocalization } from '../../../../app/localization/operational-localization';
import { useInventoryStock } from '../../catalog/model/use-inventory-stock';
import { cashierTransactionKeys } from '../api/cashier-transaction-keys';
import type { Sale, SaleLine } from '../model/cashier-transaction.types';
import { quantity } from '../model/sale-display';

type Profile = {
  measureType: 'VOLUME' | 'WEIGHT' | 'LENGTH' | 'COUNT';
  baseUnit: string;
  trackingMethod?: 'PER_TRANSACTION' | 'PERIODIC';
  units: Array<{ id: string; name: string }>;
};
const standardUnits: Record<Profile['measureType'], readonly string[]> = {
  VOLUME: ['ml', 'l'],
  WEIGHT: ['g', 'kg'],
  LENGTH: ['cm', 'm'],
  COUNT: ['pcs', 'dozen'],
};
const quantityPattern = /^(0|[1-9]\d{0,14})(\.\d{1,4})?$/;

export interface MaterialUsageHandle {
  save: () => Promise<boolean>;
}

/** Material usage is optional; Runtime owns conversion and stock movements. */
export const MaterialUsage = forwardRef<
  MaterialUsageHandle,
  {
    sale: Sale;
    line: SaleLine;
    onUpdated?: (sale: Sale) => void;
    onError?: (message: string | null) => void;
    onBusyChange?: (busy: boolean) => void;
  }
>(function MaterialUsage({ sale, line, onUpdated, onError, onBusyChange }, ref) {
  const { session, authPort } = useAuth();
  const runtime = useRuntime();
  const { copy } = useOperationalLocalization();
  const queryClient = useQueryClient();
  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: runtime.apiBaseUrl,
        applicationSurface: 'operational',
        ...(authPort.getAccessToken
          ? { getAccessToken: authPort.getAccessToken.bind(authPort) }
          : {}),
      }),
    [runtime.apiBaseUrl, authPort],
  );
  const stock = useInventoryStock(sale.sellingLocationId);
  const [values, setValues] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [choice, setChoice] = useState('');
  const [actual, setActual] = useState('');
  const [reason, setReason] = useState('');
  const [unit, setUnit] = useState('');
  const [extraUnits, setExtraUnits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [error, setError] = useState('');
  const showError = (message: string) => {
    setError(message);
    onError?.(message || null);
  };
  const selectedStock = stock.data?.items.find((entry) => entry.stockProfileId === choice);
  const profile = useQuery({
    queryKey: ['inventory', 'stock-profile', selectedStock?.stockProfileId],
    enabled: Boolean(selectedStock),
    queryFn: ({ signal }) =>
      client.get<Profile>(`/api/v1/inventory/stock-profiles/${selectedStock!.stockProfileId}`, {
        signal,
      }),
  });
  const components =
    line.compositionComponents?.filter((entry) => entry.componentSource === 'FIXED_BOM') ?? [];
  const componentProfiles = useQueries({
    queries: components.map((entry) => {
      const row = stock.data?.items.find(
        (item) =>
          item.catalogItemId === entry.componentItemId &&
          item.catalogVariantId === entry.componentVariantId,
      );
      return {
        queryKey: ['inventory', 'stock-profile', row?.stockProfileId],
        enabled: Boolean(row),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          client.get<Profile>(`/api/v1/inventory/stock-profiles/${row!.stockProfileId}`, {
            signal,
          }),
      };
    }),
  });
  const extras = line.materialUsages?.filter((entry) => !entry.componentId) ?? [];
  const extraProfiles = useQueries({
    queries: extras.map((entry) => {
      const row = stock.data?.items.find(
        (item) =>
          item.catalogItemId === entry.catalogItemId &&
          item.catalogVariantId === entry.catalogVariantId,
      );
      return {
        queryKey: ['inventory', 'stock-profile', row?.stockProfileId],
        enabled: Boolean(row),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          client.get<Profile>(`/api/v1/inventory/stock-profiles/${row!.stockProfileId}`, {
            signal,
          }),
      };
    }),
  });
  const unitValue = (name: string, profile?: Profile): string => {
    if (!profile || name === profile.baseUnit) return '';
    const custom = profile.units.find((entry) => entry.name === name);
    if (custom) return `stock:${custom.id}`;
    return standardUnits[profile.measureType].includes(name)
      ? `standard:${name}`
      : `snapshot:${name}`;
  };
  const unitBody = (value: string) => ({
    ...(value.startsWith('stock:') ? { stockUnitId: value.slice(6) } : {}),
    ...(value.startsWith('standard:') ? { standardUnit: value.slice(9) } : {}),
  });
  const enabled = Boolean(
    session &&
    hasSessionFeature(session.access, 'INVENTORY') &&
    session.access.permissions.includes('sales:record-material-usage') &&
    sale.status === 'OPEN' &&
    line.itemTypeSnapshot === 'SERVICE' &&
    line.removedAt === null,
  );
  const endpoint = `/api/v1/sales/${sale.id}/lines/${line.id}/material-usage`;

  useImperativeHandle(ref, () => ({
    async save() {
      if (saving.current) return false;
      if (!enabled) return true;
      const changes: Array<{
        path: string;
        body: Record<string, unknown>;
        componentId?: string;
        removeId?: string;
        addition?: boolean;
      }> = [];
      for (const entry of components) {
        const usage = line.materialUsages?.find((item) => item.componentId === entry.id);
        const standard = createDecimal(entry.quantity).times(line.quantity).toFixed(4);
        const current = usage?.actualQuantity ?? standard;
        const draft = values[entry.id] ?? quantity(current);
        if (!quantityPattern.test(draft)) {
          showError(copy('Enter a valid quantity.'));
          return false;
        }
        if (createDecimal(draft).equals(createDecimal(current))) continue;
        if (usage && createDecimal(draft).equals(createDecimal(standard))) {
          changes.push({ path: `${endpoint}/${usage.id}/remove`, body: {}, componentId: entry.id });
        } else {
          changes.push({
            path: endpoint,
            body: { componentId: entry.id, actualQuantity: draft },
            componentId: entry.id,
          });
        }
      }
      for (const id of removed)
        changes.push({ path: `${endpoint}/${id}/remove`, body: {}, removeId: id });
      for (const [index, entry] of extras.entries()) {
        if (removed.includes(entry.id)) continue;
        const draft = values[entry.id] ?? quantity(entry.actualQuantity);
        if (!quantityPattern.test(draft)) {
          showError(copy('Enter a valid quantity.'));
          return false;
        }
        const profile = extraProfiles[index]?.data;
        const originalUnit = unitValue(entry.stockUnitNameSnapshot, profile);
        const selectedUnit = extraUnits[entry.id] ?? originalUnit;
        if (
          createDecimal(draft).equals(createDecimal(entry.actualQuantity)) &&
          selectedUnit === originalUnit
        )
          continue;
        if (!profile || selectedUnit.startsWith('snapshot:')) {
          showError(copy('Unable to load material units.'));
          return false;
        }
        changes.push({
          path: endpoint,
          componentId: entry.id,
          body: {
            catalogItemId: entry.catalogItemId,
            ...(entry.catalogVariantId ? { catalogVariantId: entry.catalogVariantId } : {}),
            ...unitBody(selectedUnit),
            actualQuantity: draft,
          },
        });
      }
      if (adding) {
        if (!selectedStock || !profile.data || !quantityPattern.test(actual)) {
          showError(copy('Choose material and enter a valid quantity.'));
          return false;
        }
        changes.push({
          path: endpoint,
          addition: true,
          body: {
            catalogItemId: selectedStock.catalogItemId,
            ...(selectedStock.catalogVariantId
              ? { catalogVariantId: selectedStock.catalogVariantId }
              : {}),
            ...unitBody(unit),
            actualQuantity: actual,
          },
        });
      }
      // A reset removes the override and does not require a reason.
      const needsReason = changes.some((change) => !change.path.endsWith('/remove'));
      if (needsReason && !reason.trim()) {
        showError(copy('Reason for the difference is required.'));
        return false;
      }
      saving.current = true;
      setBusy(true);
      onBusyChange?.(true);
      showError('');
      let version = sale.version;
      try {
        for (const change of changes) {
          const updated = await client.post<Sale>(change.path, {
            ...change.body,
            ...(!change.path.endsWith('/remove') ? { reason: reason.trim() } : {}),
            expectedVersion: version,
          });
          version = updated.version;
          queryClient.setQueryData(cashierTransactionKeys.sale(sale.id), updated);
          onUpdated?.(updated);
          if (change.componentId)
            setValues((old) => {
              const next = { ...old };
              delete next[change.componentId!];
              return next;
            });
          if (change.componentId)
            setExtraUnits((old) => {
              const next = { ...old };
              delete next[change.componentId!];
              return next;
            });
          if (change.removeId) setRemoved((old) => old.filter((id) => id !== change.removeId));
          if (change.addition) {
            setAdding(false);
            setChoice('');
            setActual('');
            setUnit('');
          }
        }
        if (changes.length)
          await queryClient.invalidateQueries({ queryKey: cashierTransactionKeys.sales() });
        setValues({});
        setRemoved([]);
        setAdding(false);
        setChoice('');
        setActual('');
        setReason('');
        setUnit('');
        return true;
      } catch {
        showError(copy('Unable to save material usage.'));
        return false;
      } finally {
        saving.current = false;
        setBusy(false);
        onBusyChange?.(false);
      }
    },
  }));

  if (!enabled) return null;
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 lg:col-span-2">
      <h3 className="font-bold">{copy('Materials used')}</h3>
      <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
        {copy(
          'Standard comes from the service materials. Change Actual when more or less was used. Stock is reduced by the actual amount when the transaction is completed.',
        )}
      </p>
      <div className="mt-3 space-y-3">
        {components.map((entry, index) => {
          const usage = line.materialUsages?.find((item) => item.componentId === entry.id);
          const standard = createDecimal(entry.quantity).times(line.quantity).toFixed(4);
          const draft = values[entry.id] ?? quantity(usage?.actualQuantity ?? standard);
          return (
            <div key={entry.id} className="rounded-lg border border-[var(--color-border)] p-3">
              <p className="font-semibold">
                {entry.itemNameSnapshot}
                {entry.variantNameSnapshot ? ` · ${entry.variantNameSnapshot}` : ''}
              </p>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
                <div className="text-xs text-[var(--color-text-muted)]">
                  {copy('Standard')}
                  <p className="mt-2 text-sm text-[var(--color-text)]">
                    {quantity(standard)} {entry.stockUnitNameSnapshot ?? ''}
                  </p>
                </div>
                <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                  {copy('Actual')}
                  <DDecimalInput
                    aria-label={`${copy('Actual')} ${entry.itemNameSnapshot}`}
                    value={draft}
                    disabled={busy}
                    onValueChange={(value) => setValues((old) => ({ ...old, [entry.id]: value }))}
                    className="mt-1"
                  />
                </label>
                <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                  {copy('Material unit')}
                  <DSelect
                    aria-label={`${copy('Material unit')} ${entry.itemNameSnapshot}`}
                    value={entry.stockUnitNameSnapshot ?? ''}
                    disabled
                    clearable={false}
                    onChange={() => undefined}
                    className="mt-1"
                    options={[
                      {
                        value: entry.stockUnitNameSnapshot ?? '',
                        label: entry.stockUnitNameSnapshot ?? '',
                      },
                    ]}
                  />
                </label>
              </div>
              {componentProfiles[index]?.data?.trackingMethod === 'PERIODIC' ? (
                <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                  {copy('Periodic: recorded for the report, stock is settled at the count.')}
                </p>
              ) : null}
              {usage ? (
                <DButton
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setValues((old) => ({ ...old, [entry.id]: quantity(standard) }))}
                >
                  {copy('Reset')}
                </DButton>
              ) : null}
            </div>
          );
        })}
        {extras.map((entry, index) =>
          !removed.includes(entry.id) ? (
            <div key={entry.id} className="rounded-lg border border-[var(--color-border)] p-3">
              <p className="font-semibold">
                {entry.itemNameSnapshot}
                {entry.variantNameSnapshot ? ` · ${entry.variantNameSnapshot}` : ''}
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                {copy('Outside standard materials')}
              </p>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
                <div className="text-xs text-[var(--color-text-muted)]">
                  {copy('Standard')}
                  <p className="mt-2 text-sm">—</p>
                </div>
                <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                  {copy('Actual')}
                  <DDecimalInput
                    aria-label={`${copy('Actual')} ${entry.itemNameSnapshot}`}
                    value={values[entry.id] ?? quantity(entry.actualQuantity)}
                    disabled={busy}
                    onValueChange={(value) => setValues((old) => ({ ...old, [entry.id]: value }))}
                    className="mt-1"
                  />
                </label>
                <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                  {copy('Material unit')}
                  <DSelect
                    aria-label={`${copy('Material unit')} ${entry.itemNameSnapshot}`}
                    value={
                      (extraUnits[entry.id] ??
                        unitValue(entry.stockUnitNameSnapshot, extraProfiles[index]?.data)) ||
                      'base'
                    }
                    disabled={busy || !extraProfiles[index]?.data}
                    clearable={false}
                    onChange={(value) =>
                      setExtraUnits((old) => ({
                        ...old,
                        [entry.id]: typeof value === 'string' && value !== 'base' ? value : '',
                      }))
                    }
                    className="mt-1"
                    options={[
                      ...(extraProfiles[index]?.data &&
                      unitValue(entry.stockUnitNameSnapshot, extraProfiles[index].data).startsWith(
                        'snapshot:',
                      )
                        ? [
                            {
                              value: unitValue(
                                entry.stockUnitNameSnapshot,
                                extraProfiles[index].data,
                              ),
                              label: entry.stockUnitNameSnapshot,
                            },
                          ]
                        : []),
                      {
                        value: 'base',
                        label: extraProfiles[index]?.data?.baseUnit ?? entry.stockUnitNameSnapshot,
                      },
                      ...(extraProfiles[index]?.data
                        ? standardUnits[extraProfiles[index]!.data!.measureType]
                            .filter((name) => name !== extraProfiles[index]?.data?.baseUnit)
                            .map((name) => ({ value: `standard:${name}`, label: name }))
                        : []),
                      ...(extraProfiles[index]?.data?.units.map((item) => ({
                        value: `stock:${item.id}`,
                        label: item.name,
                      })) ?? []),
                    ]}
                  />
                </label>
              </div>
              <DButton
                variant="ghost"
                disabled={busy}
                onClick={() => setRemoved((old) => [...old, entry.id])}
              >
                {copy('Remove material')}
              </DButton>
            </div>
          ) : null,
        )}
        {!adding ? (
          <DButton variant="secondary" disabled={busy} onClick={() => setAdding(true)}>
            {copy('Add material')}
          </DButton>
        ) : (
          <div className="space-y-2 rounded-lg border border-[var(--color-border)] p-3">
            <DSelect
              aria-label={copy('Choose material')}
              value={choice}
              onChange={(value) => {
                setChoice(typeof value === 'string' ? value : '');
                setUnit('');
              }}
              placeholder={copy('Choose material')}
              options={(stock.data?.items ?? [])
                .filter(
                  (entry) =>
                    !components.some(
                      (item) =>
                        item.componentItemId === entry.catalogItemId &&
                        item.componentVariantId === entry.catalogVariantId,
                    ) &&
                    !line.materialUsages?.some(
                      (usage) =>
                        !usage.componentId &&
                        usage.catalogItemId === entry.catalogItemId &&
                        usage.catalogVariantId === entry.catalogVariantId,
                    ),
                )
                .map((entry) => ({
                  value: entry.stockProfileId,
                  label: `${entry.itemName}${entry.variantName ? ` · ${entry.variantName}` : ''}`,
                }))}
            />
            <p className="text-xs text-[var(--color-text-muted)]">
              {copy('Outside standard materials')}
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
              <div className="text-xs text-[var(--color-text-muted)]">
                {copy('Standard')}
                <p className="mt-2 text-sm">—</p>
              </div>
              <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                {copy('Actual')}
                <DDecimalInput
                  aria-label={copy('Actual')}
                  value={actual}
                  onValueChange={setActual}
                  className="mt-1"
                />
              </label>
              <label className="min-w-0 text-xs text-[var(--color-text-muted)]">
                {copy('Material unit')}
                <DSelect
                  aria-label={copy('Material unit')}
                  value={unit || 'base'}
                  disabled={!profile.data}
                  clearable={false}
                  onChange={(value) =>
                    setUnit(typeof value === 'string' && value !== 'base' ? value : '')
                  }
                  className="mt-1"
                  options={[
                    { value: 'base', label: profile.data?.baseUnit ?? '' },
                    ...(profile.data
                      ? standardUnits[profile.data.measureType]
                          .filter((entry) => entry !== profile.data!.baseUnit)
                          .map((entry) => ({ value: `standard:${entry}`, label: entry }))
                      : []),
                    ...(profile.data?.units.map((entry) => ({
                      value: `stock:${entry.id}`,
                      label: entry.name,
                    })) ?? []),
                  ]}
                />
              </label>
            </div>
            <DButton
              variant="ghost"
              onClick={() => {
                setAdding(false);
                setChoice('');
                setActual('');
              }}
            >
              {copy('Remove material')}
            </DButton>
          </div>
        )}
        <label className="block text-xs font-semibold text-[var(--color-text-muted)]">
          {copy('Reason for the difference')}
          <DInput
            aria-label={copy('Reason for the difference')}
            value={reason}
            onChange={(value) => {
              setReason(value);
              if (value.trim() && error === copy('Reason for the difference is required.')) showError('');
            }}
            maxLength={500}
            placeholder={copy('Reason for the difference')}
            className="mt-1"
            error={error === copy('Reason for the difference is required.') ? error : undefined}
          />
        </label>
        {error && error !== copy('Reason for the difference is required.') ? (
          <p role="alert" className="text-[var(--color-danger)]">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
});
