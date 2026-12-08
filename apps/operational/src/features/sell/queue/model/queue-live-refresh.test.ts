import { describe, expect, it } from 'vitest';

import { refreshesQueue } from './queue-live-refresh';

describe('refreshesQueue', () => {
  it('refreshes for a change at the selected location', () => {
    expect(refreshesQueue({ type: 'queue.changed', sellingLocationId: 'loc-a' }, 'loc-a')).toBe(
      true,
    );
  });

  it('ignores a change at another location', () => {
    expect(refreshesQueue({ type: 'queue.changed', sellingLocationId: 'loc-b' }, 'loc-a')).toBe(
      false,
    );
  });

  it('ignores queue changes while no location is selected', () => {
    expect(refreshesQueue({ type: 'queue.changed', sellingLocationId: 'loc-a' }, null)).toBe(false);
  });

  it('refetches once after a reconnect, whatever the location', () => {
    expect(refreshesQueue({ type: 'resync' }, 'loc-a')).toBe(true);
    expect(refreshesQueue({ type: 'resync' }, null)).toBe(true);
  });

  it('ignores notification changes', () => {
    expect(refreshesQueue({ type: 'notifications.changed' }, 'loc-a')).toBe(false);
  });
});
