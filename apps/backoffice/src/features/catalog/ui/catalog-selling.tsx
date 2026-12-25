import { DBadge } from '@digvation/ui';

import { useCatalogLocalization } from '../localization/use-catalog-localization';
import { sellingModelCopy, type SellingModel } from '../model/catalog-selling';

export function SellingModelBadge({ model }: { model: SellingModel }) {
  const { copy } = useCatalogLocalization();
  return (
    <DBadge variant={model === 'DIRECT' ? 'secondary' : 'info'}>
      {copy(sellingModelCopy[model].label)}
    </DBadge>
  );
}
