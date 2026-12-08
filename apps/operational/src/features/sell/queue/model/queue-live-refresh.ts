import type { LiveUpdateEvent } from '@digvation/business-runtime';

/** Whether a live event means the queue shown for `locationId` may be stale. */
export function refreshesQueue(event: LiveUpdateEvent, locationId: string | null): boolean {
  if (event.type === 'resync') return true;
  return (
    event.type === 'queue.changed' && locationId !== null && event.sellingLocationId === locationId
  );
}
