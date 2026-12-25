import { DInfoNote } from '@digvation/ui';

import type { StockProfile } from '../api/inventory-api';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import { TRACKING_LABEL } from './stock-ui';

/** Shown while a tracking change waits for the next posted stock count with this item. */
export function PendingTrackingNote({ profile }: { profile: StockProfile | null | undefined }) {
  const { copy } = useInventoryLocalization();
  if (!profile?.pendingTrackingMethod) return null;
  return (
    <DInfoNote
      variant="info"
      title={copy('Waiting: {method}', {
        method: copy(TRACKING_LABEL[profile.pendingTrackingMethod]),
      })}
    >
      {copy(
        'The new tracking method applies after the next posted stock count that includes this item.',
      )}
    </DInfoNote>
  );
}
