import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';

import { inventoryCopy } from './inventory-copy';

export type InventoryCopy = (key: string, params?: Record<string, string | number>) => string;

export function useInventoryLocalization() {
  const base = useBackofficeLocalization();
  const copy: InventoryCopy = (key, params) => {
    const text = inventoryCopy[key]?.[base.locale] ?? base.copy(key);
    return params
      ? text.replace(/\{(\w+)\}/g, (match, name: string) =>
          params[name] === undefined ? match : String(params[name]),
        )
      : text;
  };
  return { ...base, copy };
}
