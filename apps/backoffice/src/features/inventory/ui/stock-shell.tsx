import { DButton } from '@digvation/ui';
import { PackageMinus, PackagePlus } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { BackofficePage, BackofficePageHeader } from '../../../app/layout/backoffice-page';
import { AdjustmentDialog, ReceiptDialog } from './stock-document-dialogs';
import { InventoryImportDialog } from './inventory-import-dialog';
import { useStockScreen } from './stock-ui';

export type StockTab = 'stock' | 'history' | 'counts';

/** Title and description per Persediaan page (Draft 9.2: three sidebar pages, no tabs). */
const PAGE: Record<StockTab, { title: string; description: string }> = {
  stock: { title: 'Stock', description: 'Stock left per item at this location.' },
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
 * Header of the Stok, Riwayat, and Hitung stok pages (Draft 9.2): Stok and Riwayat carry
 * Barang keluar and Barang masuk; Hitung stok has none.
 * Each tab keeps its own route. `?fill=opening` opens the opening stock dialog on arrival.
 */
export function StockShell({ tab, children }: { tab: StockTab; children: ReactNode }) {
  const { copy, can } = useStockScreen();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<StockDialog | null>(() =>
    params.get('fill') === 'opening' && can('receiveStock') ? 'OPENING_BALANCE' : null,
  );
  const close = () => {
    setDialog(null);
    if (params.has('fill')) setParams({}, { replace: true });
  };
  return (
    <StockShellContext.Provider value={{ open: setDialog }}>
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={copy('Inventory')}
          title={copy(PAGE[tab].title)}
          description={copy(PAGE[tab].description)}
          actions={
            tab !== 'counts' &&
            (can('adjustStock') ||
              can('receiveStock') ||
              (tab === 'stock' && (can('configureInventory') || can('updateCatalog')))) ? (
              <div className="flex flex-wrap justify-end gap-2">
                {tab === 'stock' &&
                (can('configureInventory') || can('receiveStock') || can('updateCatalog')) ? (
                  <DButton variant="outline" onClick={() => setDialog('IMPORT')}>
                    {copy('Import')}
                  </DButton>
                ) : null}
                {can('adjustStock') ? (
                  <DButton
                    variant="outline"
                    className="whitespace-nowrap"
                    leftIcon={<PackageMinus aria-hidden="true" className="size-4" />}
                    onClick={() => setDialog('ADJUSTMENT')}
                  >
                    {copy('Adjust stock')}
                  </DButton>
                ) : null}
                {can('receiveStock') ? (
                  <DButton
                    className="whitespace-nowrap"
                    leftIcon={<PackagePlus aria-hidden="true" className="size-4" />}
                    onClick={() => setDialog('RECEIPT')}
                  >
                    {copy('Receive stock')}
                  </DButton>
                ) : null}
              </div>
            ) : undefined
          }
        />
        <div className="mt-6 space-y-4">{children}</div>
        {dialog === 'OPENING_BALANCE' || dialog === 'RECEIPT' ? (
          <ReceiptDialog
            kind={dialog}
            open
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
