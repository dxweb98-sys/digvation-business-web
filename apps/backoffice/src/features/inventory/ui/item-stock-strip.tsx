import { DButton, DConnectionError, DDecimalInput, DInfoNote, DSkeleton } from '@digvation/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { RecordInfoTile } from '../../../shared/ui/record-dialog';
import type { StockProfile } from '../api/inventory-api';
import { useInventoryLocalization } from '../localization/use-inventory-localization';
import { packagingText, quantityText } from '../model/stock-quantity';
import { isPositiveStockDecimal } from '../model/stock-units';
import { StockCardDialog } from './stock-card-dialog';
import { ReceiptDialog } from './stock-document-dialogs';
import { stockKeys } from './stock-page';
import { TRACKING_LABEL, useStockScreen } from './stock-ui';

/**
 * Current stock and average cost of one profile at the active location (board P2). Average cost
 * is rendered only with inventory:read-cost; Runtime leaves it out of the response otherwise.
 */
export function ItemStockStrip({
  profile,
  quantity,
  onQuantityChange,
}: {
  profile: StockProfile;
  quantity: string;
  onQuantityChange: (value: string) => void;
}) {
  const { copy, locale, ledger, can, canReadCost, money, locationId, locationName } =
    useStockScreen();
  const navigate = useNavigate();
  const [cardOpen, setCardOpen] = useState(false);
  const [openingDialog, setOpeningDialog] = useState(false);
  const stock = useQuery({
    queryKey: stockKeys.list(locationId),
    queryFn: () => ledger.listStock(locationId),
    enabled: Boolean(locationId) && profile.trackingMethod !== 'NOT_TRACKED',
  });
  const row = stock.data?.items.find((item) => item.stockProfileId === profile.id);
  if (stock.isLoading) return <DSkeleton height={84} />;
  if (stock.isError)
    return (
      <DConnectionError
        title={copy('Could not load stock.')}
        onRetry={() => void stock.refetch()}
        isRetrying={stock.isFetching}
      />
    );
  if (!row) return null;
  const opening = row.openingBalanceStatus;
  const hint = row.variantName
    ? copy('Variant {variant} at {location}', {
        variant: row.variantName,
        location: locationName(locationId),
      })
    : packagingText(row, locale) || undefined;
  return (
    <div className="space-y-3">
      {opening === 'NONE' ? (
        <DInfoNote variant="warning" title={copy('Opening stock is not set up for this location.')}>
          {copy(
            profile.locked
              ? 'This item has movements. Use Stock count to correct the current quantity.'
              : 'Enter current stock and confirm the opening stock separately.',
          )}
        </DInfoNote>
      ) : null}
      {opening === 'WAITING_FOR_PRICE' ? (
        <DInfoNote variant="warning" title={copy('Waiting for price')}>
          <span>{copy('Check its status in History.')}</span>{' '}
          <DButton variant="ghost" size="sm" onClick={() => navigate('/inventory/documents')}>
            {copy('History')}
          </DButton>
        </DInfoNote>
      ) : null}
      {opening === 'NONE' && !profile.locked && can('receiveStock') ? (
        <div className="flex flex-wrap items-end gap-3">
          <DDecimalInput
            label={copy('Current stock')}
            value={quantity}
            scale={4}
            onValueChange={onQuantityChange}
          />
          <DButton
            variant="outline"
            disabled={!isPositiveStockDecimal(quantity)}
            onClick={() => setOpeningDialog(true)}
          >
            {copy('Set up opening stock')}
          </DButton>
        </div>
      ) : null}
      <div className="flex flex-wrap items-stretch gap-3">
        <RecordInfoTile
          label={copy('Current stock')}
          value={quantityText(row.quantity, row.baseUnit, locale)}
          tone={row.quantity.startsWith('-') ? 'danger' : undefined}
          hint={hint}
          className="min-w-44 flex-1"
        />
        {canReadCost && row.averageCost !== undefined ? (
          <RecordInfoTile
            label={copy('Average cost')}
            value={`${money(row.averageCost)} / ${row.baseUnit}`}
            hint={copy('Average acquisition cost per stock unit.')}
            className="min-w-44 flex-1"
          />
        ) : null}
        <div className="flex items-end">
          <DButton variant="outline" size="sm" onClick={() => setCardOpen(true)}>
            {copy('Open stock card')}
          </DButton>
        </div>
      </div>
      {openingDialog ? (
        <ReceiptDialog
          kind="OPENING_BALANCE"
          open
          initialRow={row}
          initialQuantity={quantity}
          onClose={() => setOpeningDialog(false)}
        />
      ) : null}
      <StockCardDialog
        profileId={cardOpen ? profile.id : null}
        onClose={() => setCardOpen(false)}
      />
    </div>
  );
}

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
