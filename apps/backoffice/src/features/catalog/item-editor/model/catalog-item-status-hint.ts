import type { Item } from '../../api/catalog-api';

/** Where an item appears, given its status, type, and Product usage. Mirrors the Runtime selling rules. */
export function catalogItemStatusHint({
  lifecycle,
  type,
  directlySellable,
  canSellProducts,
}: {
  lifecycle: Item['lifecycle'];
  type: Item['type'];
  directlySellable: boolean;
  canSellProducts: boolean;
}) {
  if (lifecycle !== 'ACTIVE') return 'Not shown at checkout.';
  if (type === 'SERVICE') return 'Shown at checkout.';
  return directlySellable && canSellProducts
    ? 'Shown at checkout and usable as a service material.'
    : 'Used as a service material, not shown at checkout.';
}
