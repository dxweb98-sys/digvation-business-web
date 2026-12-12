import { useParams } from 'react-router';
import { useToast } from '@digvation-labs/ui';
import { useOperationalLocalization } from '../../app/localization/operational-localization';
import {
  stockForSelection,
  stockStatusLabel,
  useInventoryStock,
  type StockRow,
} from '../../features/sell/catalog/model/use-inventory-stock';

import { ReplatformedPosWorkspace } from '../../features/sell/workspace/ui/replatformed-pos-workspace';
import { ItemConfigurator } from '../../features/sell/cart/ui/item-configurator';
import { useCashierTransactionWorkspace } from '../../features/sell/workspace/model/use-cashier-transaction-workspace';

export function SellPage() {
  const { saleId } = useParams<{ saleId: string }>();
  const workspace = useCashierTransactionWorkspace(saleId);
  const { data } = useInventoryStock(workspace.selectedLocationId);
  const stockRows = data?.items ?? [];
  const { showToast } = useToast();
  const { copy } = useOperationalLocalization();
  const warn = (row: StockRow) =>
    showToast({
      title: `${copy(stockStatusLabel(row))}: ${row.itemName}${row.variantName ? ` / ${row.variantName}` : ''}`,
      description: copy('The sale continues. The next stock count corrects the balance.'),
      variant: 'warning',
    });

  return (
    <section className="h-full min-h-0 overflow-hidden">
      <ReplatformedPosWorkspace workspace={workspace} stockRows={stockRows} onStockWarning={warn} />
      {workspace.itemConfigurator ? (
        <ItemConfigurator
          {...workspace.itemConfigurator}
          stockRows={stockRows}
          loadCandidates={workspace.loadComponentCandidates}
          onConfirm={(configuration) => {
            const stock = stockForSelection(
              stockRows,
              workspace.itemConfigurator!.item.id,
              configuration.catalogVariantId,
            );
            if (stock?.state === 'OUT') warn(stock);
            void workspace.confirmItemConfiguration(configuration);
          }}
          onClose={workspace.closeItemConfigurator}
        />
      ) : null}
    </section>
  );
}
