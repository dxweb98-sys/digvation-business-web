import { DButton, DDialog } from '@digvation/ui';
import type { ReactNode } from 'react';

import { useCatalogLocalization } from '../localization/use-catalog-localization';
import type { PriceHistoryEntry, Variant } from '../api/catalog-api';
import { priceChangeActorLabel, priceChangeSummary } from '../model/catalog-price-history';
import { Status } from './catalog-shared';

export function CatalogVariantDetailDialog({
  variant,
  price,
  showPrice,
  stock,
  history,
  locationName,
  canUpdate,
  onToggleStatus,
  onClose,
}: {
  variant: Variant | null;
  price: ReactNode;
  showPrice: boolean;
  stock: string | null;
  history: PriceHistoryEntry[];
  locationName?: string | undefined;
  canUpdate: boolean;
  onToggleStatus: (variant: Variant) => void;
  onClose: () => void;
}) {
  const { copy, formatDateTime, formatMoney } = useCatalogLocalization();
  if (!variant) return null;
  const active = variant.status === 'ACTIVE';
  const stockTitle = locationName ? `${copy('Stock')} · ${locationName}` : copy('Stock');
  return (
    <DDialog
      open
      onClose={onClose}
      size="lg"
      ariaLabel={copy('Variant details')}
      title={copy('Variant details')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="outline" onClick={onClose}>
            {copy('Close')}
          </DButton>
          {canUpdate ? (
            <DButton
              variant={active ? 'danger' : 'primary'}
              onClick={() => onToggleStatus(variant)}
            >
              {active ? copy('Deactivate variant') : copy('Activate variant')}
            </DButton>
          ) : null}
        </div>
      }
    >
      <div className="flex items-center justify-between gap-6">
        <div className="min-w-0">
          <span className="rounded-md bg-[var(--color-brand)]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-brand)]">
            {variant.code}
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h2
              className={`break-words text-xl font-semibold tracking-tight text-[var(--color-text)] ${active ? '' : 'opacity-50'}`}
            >
              {variant.name}
            </h2>
            <Status value={variant.status} />
          </div>
        </div>
        <div className={`flex shrink-0 items-center gap-5 ${active ? '' : 'opacity-50'}`}>
          {showPrice ? (
            <div>
              <p className="text-xs text-[var(--color-text-muted)]">{copy('Price')}</p>
              <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
                {price}
              </div>
            </div>
          ) : null}
          {showPrice && stock !== null ? (
            <span className="h-10 w-px bg-[var(--color-border)]" aria-hidden="true" />
          ) : null}
          {stock !== null ? (
            <div>
              <p className="text-xs text-[var(--color-text-muted)]">{stockTitle}</p>
              <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-[var(--color-text)]">
                {stock}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {showPrice ? (
        <section
          className="mt-5 border-t border-[var(--color-border)] pt-5"
          aria-label={copy('Latest price changes')}
        >
          <h3 className="text-sm font-semibold text-[var(--color-text)]">
            {copy('Latest price changes')}
          </h3>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--color-text-muted)]">
              {copy('No price changes yet.')}
            </p>
          ) : (
            <div className="mt-3 overflow-hidden rounded-xl border border-[var(--color-border)]">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-[var(--color-surface-muted)] text-xs text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-medium">{copy('Date')}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{copy('Old price')}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{copy('New price')}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{copy('Change')}</th>
                    <th className="px-3 py-2.5 text-left font-medium">{copy('Changed by')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {history.map((entry) => {
                    const change = priceChangeSummary(entry);
                    return (
                      <tr key={entry.id}>
                        <td className="px-3 py-3.5">{formatDateTime(entry.effectiveFrom)}</td>
                        <td className="px-3 py-3.5 text-right text-[var(--color-text-muted)]">
                          {entry.previousAmount
                            ? formatMoney(entry.previousAmount, entry.currency)
                            : '-'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-semibold">
                          {formatMoney(entry.amount, entry.currency)}
                        </td>
                        <td
                          className={`px-3 py-3.5 text-right ${
                            change
                              ? change.up
                                ? 'text-[var(--color-success,#22a056)]'
                                : 'text-[var(--color-danger,#d92d20)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          {change
                            ? `${change.up ? '+' : '-'}${formatMoney(change.amount, entry.currency)} (${change.percent}%)`
                            : copy('Initial price')}
                        </td>
                        <td className="px-3 py-3.5 text-left">{priceChangeActorLabel(entry)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </DDialog>
  );
}
