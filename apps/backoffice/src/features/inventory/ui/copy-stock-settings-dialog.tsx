import { DButton, DCheckbox, DDialog } from '@digvation/ui';
import { useState } from 'react';

import type { StockTarget } from '../api/use-item-stock-profiles';
import { useInventoryLocalization } from '../localization/use-inventory-localization';

/** "Salin ke varian lain": the Web applies the source settings to each chosen variant. */
export function CopyStockSettingsDialog({
  source,
  targets,
  onClose,
  onCopy,
}: {
  source: StockTarget;
  targets: readonly StockTarget[];
  onClose: () => void;
  onCopy: (targetKeys: string[]) => Promise<void>;
}) {
  const { copy } = useInventoryLocalization();
  const [selected, setSelected] = useState<string[]>([]);
  const [copying, setCopying] = useState(false);
  const toggle = (key: string) =>
    setSelected((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  return (
    <DDialog
      open
      onClose={copying ? () => undefined : onClose}
      size="md"
      title={copy('Copy the stock settings of {variant} to other variants?', {
        variant: source.name,
      })}
      description={copy(
        'Choose the variants to update. Their tracking, units, and minimum stock are replaced. A variant that already has stock movements keeps its measure.',
      )}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DButton variant="secondary" disabled={copying} onClick={onClose}>
            {copy('Cancel')}
          </DButton>
          <DButton
            loading={copying}
            disabled={!selected.length || copying}
            onClick={async () => {
              setCopying(true);
              try {
                await onCopy(selected);
              } finally {
                setCopying(false);
              }
            }}
          >
            {copy('Copy settings')}
          </DButton>
        </div>
      }
    >
      <ul className="space-y-2" aria-label={copy('Variant')}>
        {targets.map((target) => (
          <li key={target.key}>
            <label className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3">
              <DCheckbox
                checked={selected.includes(target.key)}
                disabled={copying}
                onChange={() => toggle(target.key)}
              />
              <span className="text-sm font-medium text-[var(--color-text)]">{target.name}</span>
            </label>
          </li>
        ))}
      </ul>
    </DDialog>
  );
}
