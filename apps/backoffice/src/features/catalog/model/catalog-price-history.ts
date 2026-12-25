import type { PriceHistoryEntry, ResolvedPrice } from '../api/catalog-api';
import { compareAmounts } from '../item-editor/model/variant-price-draft';

/**
 * Presentation of Runtime pricing facts. Runtime stays the price authority: these helpers only
 * describe resolved prices and history rows, and never decide what a variant sells for.
 */

export type VariantPriceState =
  | { kind: 'loading' }
  | { kind: 'explicit'; amount: string; currency: string }
  | { kind: 'missing' }
  /** Runtime cannot resolve a selling price now, e.g. the item is still a draft. */
  | { kind: 'unavailable' };

export function variantPriceState(
  query:
    | {
        data: ResolvedPrice | undefined;
        isLoading: boolean;
        isError: boolean;
        error?: unknown;
      }
    | undefined,
  variantId: string,
): VariantPriceState {
  if (!query || query.isLoading) return { kind: 'loading' };
  if (query.isError)
    return (query.error as { code?: unknown } | null)?.code === 'PRICE_NOT_FOUND'
      ? { kind: 'missing' }
      : { kind: 'unavailable' };
  if (!query.data) return { kind: 'missing' };
  // Runtime resolves a variant only from its own price; anything else is not an explicit price.
  const { amount, currency, sourceScope } = query.data;
  return sourceScope.catalogVariantId === variantId
    ? { kind: 'explicit', amount, currency }
    : { kind: 'missing' };
}

/** Lowest and highest explicit variant price, for the item price summary. */
export function explicitVariantPriceRange(states: Iterable<VariantPriceState>) {
  const amounts = [...states].flatMap((state) =>
    state.kind === 'explicit' ? [{ amount: state.amount, currency: state.currency }] : [],
  );
  if (!amounts.length) return null;
  const sorted = [...amounts].sort((a, b) => compareAmounts(a.amount, b.amount));
  return { min: sorted[0]!, max: sorted[sorted.length - 1]! };
}

export function priceHistoryTarget(entry: PriceHistoryEntry) {
  return entry.catalogVariantId
    ? {
        scope: 'VARIANT' as const,
        name: entry.catalogVariantName ?? 'Varian',
        sku: entry.catalogVariantCode,
      }
    : { scope: 'ITEM' as const, name: 'Harga item', sku: null };
}

export function priceChangeActorLabel(entry: PriceHistoryEntry) {
  const actor = entry.changedBy;
  if (!actor) return 'Tidak tercatat';
  if (actor.kind !== 'user') return 'Sistem';
  return actor.displayName ?? 'Pengguna tidak dikenal';
}

/** Difference to the previous price, or null for the first price of a target. */
export function priceChangeSummary(entry: PriceHistoryEntry) {
  if (!entry.previousAmount) return null;
  const previous = Number(entry.previousAmount);
  const diff = Number(entry.amount) - previous;
  return {
    up: diff >= 0,
    amount: String(Math.abs(diff)),
    percent: previous ? Math.round((Math.abs(diff) / previous) * 100) : 0,
  };
}
