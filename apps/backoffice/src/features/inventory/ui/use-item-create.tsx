import { DConfirmDialog, useToast } from '@digvation/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import type { CatalogApi } from '../../catalog/api/catalog-api';
import { useCatalogItemDialogAccess } from '../../catalog/item-editor/api/use-catalog-item-dialog-access';
import { CatalogItemQuickCreate } from '../../catalog/item-editor/ui/catalog-item-quick-create';
import type { StockRow } from '../api/stock-ledger-api';
import type { CreateItem } from './item-create-option';
import { stockKeys } from './stock-page';
import { useStockScreen } from './stock-ui';

const PAGE = 100;
const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Untracked items are not in the stock list but do exist in Catalog, on any search page. */
async function inCatalog(api: CatalogApi, name: string) {
  for (let offset = 0; ; offset += PAGE) {
    const page = await api.listItems({ type: 'PRODUCT', q: name, limit: PAGE, offset });
    if (page.items.some((item) => sameName(item.name, name))) return true;
    if (page.items.length < PAGE) return false;
  }
}

type Request = {
  name: string;
  choose: (rows: readonly StockRow[]) => void;
  openers: (Element | null)[];
  /** An item with this name exists: Catalog allows it, so the user decides. */
  duplicate: boolean;
};

/**
 * "Create item" for an Inventory form. The Catalog editor stacks over the form, so the draft stays
 * as it is; after saving, the stock list of this location is read again and the new item chosen.
 * Nothing here writes stock movements.
 */
export function useItemCreate(location: string, registered: readonly StockRow[] | undefined) {
  const { copy, ledger } = useStockScreen();
  const access = useCatalogItemDialogAccess();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [request, setRequest] = useState<Request | null>(null);
  const checking = useRef(false);
  // On phones the search field lives in a drawer that is gone by the time the editor closes, so the
  // elements focused before it are remembered too.
  const focused = useRef<Element[]>([]);
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      if (event.target instanceof Element)
        focused.current = [event.target, ...focused.current].slice(0, 5);
    };
    document.addEventListener('focusin', remember);
    return () => document.removeEventListener('focusin', remember);
  }, []);

  const create: CreateItem | undefined =
    access.canCreateTrackedProduct && registered
      ? (name, choose) => {
          const wanted = name.trim();
          const openers = [document.activeElement, ...focused.current];
          const open = (duplicate: boolean) =>
            setRequest({ name: wanted, choose, openers, duplicate });
          // An item can be missing from the options and still exist: already on a line, already
          // with an opening balance, or not tracked.
          if (registered.some((row) => sameName(row.itemName, wanted))) return open(true);
          if (checking.current) return;
          checking.current = true;
          void inCatalog(access.api, wanted)
            .then(open, (error: unknown) => {
              if (!isSessionExpiredError(error))
                showToast({
                  variant: 'warning',
                  title: copy('Catalog could not be checked. Try again.'),
                });
            })
            .finally(() => (checking.current = false));
        }
      : undefined;

  // Only a cancelled creation returns focus: focusing the item field opens its list again.
  const close = (restore = true) => {
    const openers = request?.openers ?? [];
    setRequest(null);
    if (!restore) return;
    window.setTimeout(() => {
      const target = openers.find((element) => element?.isConnected && element !== document.body);
      if (target instanceof HTMLElement) target.focus();
    });
  };

  const dialog = !request ? null : request.duplicate ? (
    <DConfirmDialog
      open
      onClose={() => close()}
      onConfirm={() => setRequest({ ...request, duplicate: false })}
      variant="primary"
      title={copy('An item with this name already exists')}
      message={copy(
        '“{name}” is already in Catalog. It may be missing here because it is on another line or not tracked in stock. Creating it again adds a second item.',
        { name: request.name },
      )}
      confirmLabel={copy('Create another item')}
      cancelLabel={copy('Back')}
    />
  ) : (
    <CatalogItemQuickCreate
      access={access}
      initialName={request.name}
      onClose={() => close()}
      onCreated={(item) => {
        const { choose } = request;
        close(false);
        void (async () => {
          try {
            const stock = await ledger.listStock(location);
            queryClient.setQueryData(stockKeys.list(location), stock);
            const rows = stock.items.filter((row) => row.catalogItemId === item.id);
            if (rows.length) choose(rows);
            else
              showToast({
                variant: 'warning',
                title: copy('The item is saved in Catalog but is not tracked in stock yet.'),
              });
          } catch (error) {
            if (isSessionExpiredError(error)) return;
            void queryClient.invalidateQueries({ queryKey: stockKeys.all });
            showToast({
              variant: 'warning',
              title: copy('The item is saved, but the list could not be read. Search it again.'),
            });
          }
        })();
      }}
    />
  );

  return { create, dialog, creating: Boolean(request) };
}
