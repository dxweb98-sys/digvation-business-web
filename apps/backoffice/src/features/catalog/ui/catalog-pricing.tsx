import {
  DBadge,
  DConfirmDialog,
  DDataTable,
  DInfoNote,
  useToast,
} from '@digvation/ui';
import { ArrowRight, Ban } from 'lucide-react';
import { useState } from 'react';
import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { PriceHistoryEntry } from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';
import {
  priceChangeActorLabel,
  priceHistoryTarget,
  type VariantPriceState,
} from '../model/catalog-price-history';

function useSaveError() {
  const { showToast } = useToast();
  return (error: unknown, fallback: string) => {
    if (!isSessionExpiredError(error))
      showToast({
        variant: 'danger',
        title: normalizeBackofficeApiError(error, fallback).safeMessage,
      });
  };
}

export function VariantPriceLabel({ state }: { state: VariantPriceState }) {
  const { copy, formatMoney } = useCatalogLocalization();
  if (state.kind === 'loading')
    return <span className="text-[var(--color-text-muted)]">{copy('Loading...')}</span>;
  if (state.kind === 'missing')
    return <DBadge variant="warning">{copy('No variant price')}</DBadge>;
  if (state.kind === 'unavailable')
    return (
      <span className="text-xs text-[var(--color-text-muted)]">
        {copy('Shown when the item is active')}
      </span>
    );
  return <p>{formatMoney(state.amount, state.currency)}</p>;
}

export function ItemPriceHistory({
  entries,
  loading,
  error,
  canCancel,
  onCancel,
}: {
  entries: PriceHistoryEntry[];
  loading: boolean;
  error: boolean;
  canCancel: boolean;
  onCancel: (price: PriceHistoryEntry) => Promise<void>;
}) {
  const [pending, setPending] = useState<PriceHistoryEntry | null>(null);
  const { showToast } = useToast();
  const onError = useSaveError();
  const { copy, formatDate, formatMoney } = useCatalogLocalization();
  const dateTime = (value: string) =>
    formatDate(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });

  if (error)
    return <DInfoNote variant="danger">{copy('Price history could not be loaded.')}</DInfoNote>;
  return (
    <>
      <DDataTable
        columns={[
          {
            key: 'target',
            label: copy('Price for'),
            render: (entry: PriceHistoryEntry) => {
              const target = priceHistoryTarget(entry);
              return (
                <div className="min-w-0">
                  <p className="font-medium">
                    {target.scope === 'ITEM' ? copy('Item price') : target.name}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {target.scope === 'ITEM' ? copy('Parent item') : copy('Variant')}
                    {target.sku ? ` · SKU ${target.sku}` : ''}
                  </p>
                </div>
              );
            },
          },
          {
            key: 'change',
            label: copy('Price change'),
            render: (entry: PriceHistoryEntry) => (
              <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                {entry.previousAmount ? (
                  <>
                    <span className="text-[var(--color-text-muted)]">
                      {formatMoney(entry.previousAmount, entry.currency)}
                    </span>
                    <ArrowRight
                      className="size-3.5 text-[var(--color-text-muted)]"
                      aria-label={copy('changed to')}
                    />
                  </>
                ) : (
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {copy('First price')} ·
                  </span>
                )}
                <span className="font-semibold">{formatMoney(entry.amount, entry.currency)}</span>
              </div>
            ),
          },
          {
            key: 'effectiveFrom',
            label: copy('Effective from'),
            render: (entry: PriceHistoryEntry) => dateTime(entry.effectiveFrom),
          },
          {
            key: 'changedBy',
            label: copy('Changed by'),
            render: (entry: PriceHistoryEntry) => (
              <div>
                <p>{priceChangeActorLabel(entry)}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {dateTime(entry.createdAt)}
                </p>
              </div>
            ),
          },
          {
            key: 'cancelledAt',
            label: copy('Status'),
            render: (entry: PriceHistoryEntry) =>
              entry.cancelledAt ? (
                <DBadge variant="secondary">{copy('Cancelled')}</DBadge>
              ) : (
                <DBadge variant="success">{copy('Recorded')}</DBadge>
              ),
          },
        ]}
        data={entries}
        loading={loading}
        rowKey="id"
        emptyMessage={copy('No price changes yet.')}
        actions={[
          {
            label: copy('Cancel price'),
            icon: <Ban className="size-4" />,
            variant: 'danger',
            onClick: setPending,
            show: (price) => canCancel && !price.cancelledAt,
          },
        ]}
      />
      <DConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          void onCancel(pending)
            .then(() => {
              showToast({ variant: 'success', title: copy('Price cancelled.') });
              setPending(null);
            })
            .catch((error) => onError(error, copy('Could not cancel price.')));
        }}
        title={copy('Cancel price?')}
        message={copy('Price history is retained, but this price no longer applies.')}
        confirmLabel={copy('Cancel price')}
        variant="danger"
      />
    </>
  );
}
