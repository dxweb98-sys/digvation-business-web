import { DSkeleton } from '@digvation/ui';
import type { ReactNode } from 'react';

import { RecordPanel } from '../../../shared/ui/record-dialog';

/** Loading stand-in shaped like a grid of `RecordInfoTile`s. */
export function TilesSkeleton({ count }: { count: number }) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <DSkeleton key={index} height={68} rounded="lg" />
      ))}
    </div>
  );
}

/**
 * The single form panel of a Business editing dialog, as in the Catalog category dialog. It is a
 * size container, so field grids inside switch to columns by the panel's own width (`@sm:`),
 * not by the viewport.
 */
export function BusinessFormPanel({ children }: { children: ReactNode }) {
  return (
    <RecordPanel className="@container">
      <div className="space-y-4">{children}</div>
    </RecordPanel>
  );
}
