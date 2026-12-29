import { DButton } from '@digvation/ui';
import { PackagePlus, SlidersHorizontal } from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { AdjustmentDialog } from './adjustment-dialog';
import { ReceiptDialog } from './stock-document-dialogs';
import { InventoryImportDialog } from './inventory-import-dialog';
import { useStockScreen } from './stock-ui';

export type StockTab = 'stock' | 'history' | 'counts';

/** Title and description per Persediaan page (Draft 9.2: three sidebar pages, no tabs). */
const PAGE: Record<StockTab, { title: string; description: string }> = {
  stock: { title: 'Stock', description: 'Stock quantities and status at {location}.' },
  history: {
    title: 'Stock documents',
    description: 'Everything that came in or went out, and finished stock counts.',
  },
  counts: {
    title: 'Stock counts',
    description: 'Count what is on the shelf, then check the difference.',
  },
};

type StockDialog = 'OPENING_BALANCE' | 'RECEIPT' | 'ADJUSTMENT' | 'IMPORT' | 'IMPORT_OPENING';

const StockShellContext = createContext<{ open: (dialog: StockDialog) => void }>({
  open: () => undefined,
});

/** Opens a dialog of the Stok page header from a tab (the Isi stok awal reminder). */
export function useStockShell() {
  return useContext(StockShellContext);
}

/**
 * Header of the Stok, Riwayat, and Hitung stok pages (board headers): Stok carries Penyesuaian
 * and Barang masuk; Riwayat has no action; Hitung stok brings Mulai hitung stok.
 * Each tab keeps its own route. `?fill=opening` opens the opening stock dialog on arrival.
 */
export function StockShell({
  tab,
  phone,
  actions,
  children,
}: {
  tab: StockTab;
  phone?: boolean;
  /** Header actions of a page that brings its own (Hitung stok: Mulai hitung stok). */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { copy, can, locationName, locationId } = useStockScreen();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<StockDialog | null>(() =>
    params.get('fill') === 'opening' && can('receiveStock') ? 'OPENING_BALANCE' : null,
  );
  const [closing, setClosing] = useState<'RECEIPT' | 'OPENING_BALANCE' | null>(null);
  const [session, setSession] = useState(0);
  const open = (next: StockDialog) => {
    if (closing) {
      setClosing(null);
      setSession((value) => value + 1);
    }
    setDialog(next);
  };
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => setClosing(null), 400);
    return () => window.clearTimeout(timer);
  }, [closing]);
  const receipt = dialog === 'OPENING_BALANCE' || dialog === 'RECEIPT' ? dialog : null;
  const kind = receipt ?? closing;
  const close = () => {
    setClosing(receipt);
    setDialog(null);
    if (params.has('fill')) setParams({}, { replace: true });
  };
  return (
    <StockShellContext.Provider value={{ open }}>
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={copy('Inventory')}
          title={copy(PAGE[tab].title)}
          description={
            tab === 'stock'
              ? copy(phone ? '{location} · Stock by item' : PAGE.stock.description, {
                  location: locationName(locationId),
                })
              : copy(PAGE[tab].description)
          }
          actions={
            tab === 'counts' ? (
              actions
            ) : tab === 'history' ? undefined : can('adjustStock') ||
              can('receiveStock') ||
              (tab === 'stock' && (can('configureInventory') || can('updateCatalog'))) ? (
              <div className="flex flex-wrap justify-end gap-2">
                {can('adjustStock') ? (
                  <DButton
                    variant="outline"
                    leftIcon={<SlidersHorizontal aria-hidden className="size-4" />}
                    className="whitespace-nowrap"
                    onClick={() => open('ADJUSTMENT')}
                  >
                    {copy('Adjust stock')}
                  </DButton>
                ) : null}
                {can('receiveStock') ? (
                  <DButton
                    leftIcon={<PackagePlus aria-hidden className="size-4" />}
                    className="whitespace-nowrap"
                    onClick={() => open('RECEIPT')}
                  >
                    {copy('Receive stock')}
                  </DButton>
                ) : null}
              </div>
            ) : undefined
          }
        />
        <div className={tab === 'stock' ? 'stock-overview-content' : 'mt-6 space-y-4'}>
          {children}
        </div>
        {kind ? (
          <ReceiptDialog
            key={`${kind}-${session}`}
            kind={kind}
            open={!!receipt}
            onClose={close}
            {...(tab === 'stock' ? { onImport: () => setDialog('IMPORT_OPENING') } : {})}
          />
        ) : null}
        {dialog === 'ADJUSTMENT' ? <AdjustmentDialog open onClose={close} /> : null}
        {dialog === 'IMPORT' || dialog === 'IMPORT_OPENING' ? (
          <InventoryImportDialog
            onClose={close}
            initialKind={dialog === 'IMPORT_OPENING' ? 'opening' : undefined}
          />
        ) : null}
      </BackofficePage>
    </StockShellContext.Provider>
  );
}
