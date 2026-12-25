import { DBadge, DConfirmDialog, DDataTable, DInfoNote, useToast } from '@digvation/ui';
import { Ban } from 'lucide-react';
import { useState } from 'react';
import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { PriceHistoryEntry } from '../api/catalog-api';
import { useCatalogLocalization } from '../localization/use-catalog-localization';
import {
  priceChangeActorLabel,
  priceChangeSummary,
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
  const { copy, formatDateTime, formatMoney } = useCatalogLocalization();

  if (error)
    return <DInfoNote variant="danger">{copy('Price history could not be loaded.')}</DInfoNote>;
  return (
    <>
      <DDataTable
        columns={[
          {
            key: 'effectiveFrom',
            label: copy('Date'),
            render: (entry: PriceHistoryEntry) =>
              (() => {
                const text = formatDateTime(entry.effectiveFrom);
                const cut = text.lastIndexOf(', ');
                return cut < 0 ? (
                  text
                ) : (
                  <span className="block">
                    {text.slice(0, cut)}
                    <span className="block text-xs text-[var(--color-text-muted)]">
                      {text.slice(cut + 2)}
                    </span>
                  </span>
                );
              })(),
          },
          {
            key: 'target',
            label: copy('Variant'),
            render: (entry: PriceHistoryEntry) => {
              const target = priceHistoryTarget(entry);
              return (
                <span className="whitespace-nowrap font-medium">
                  {target.scope === 'ITEM' ? copy('Base price') : target.name}
                </span>
              );
            },
          },
          {
            key: 'previousAmount',
            label: copy('Old price'),
            render: (entry: PriceHistoryEntry) => (
              <span className="tabular-nums text-[var(--color-text-muted)]">
                {entry.previousAmount ? formatMoney(entry.previousAmount, entry.currency) : '-'}
              </span>
            ),
          },
          {
            key: 'amount',
            label: copy('New price'),
            render: (entry: PriceHistoryEntry) => (
              <span className="flex flex-wrap items-center gap-1.5 tabular-nums">
                <span className="font-semibold">{formatMoney(entry.amount, entry.currency)}</span>
                {entry.cancelledAt ? (
                  <DBadge variant="secondary">{copy('Cancelled')}</DBadge>
                ) : null}
              </span>
            ),
          },
          {
            key: 'change',
            label: copy('Change'),
            render: (entry: PriceHistoryEntry) => {
              const change = priceChangeSummary(entry);
              if (!change)
                return (
                  <span className="text-[var(--color-text-muted)]">{copy('Initial price')}</span>
                );
              return (
                <span
                  className={`tabular-nums ${
                    change.up
                      ? 'text-[var(--color-success,#22a056)]'
                      : 'text-[var(--color-danger,#d92d20)]'
                  }`}
                >
                  {change.up ? '+' : '-'}
                  {formatMoney(change.amount, entry.currency)} ({change.percent}%)
                </span>
              );
            },
          },
          {
            key: 'changedBy',
            label: copy('Changed by'),
            render: (entry: PriceHistoryEntry) => priceChangeActorLabel(entry),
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
