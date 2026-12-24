import { DButton } from '@digvation/ui';
import { Printer } from 'lucide-react';

import { useInventoryLocalization } from '../localization/use-inventory-localization';

/** The print icon at the right of a list toolbar: prints the rows the list shows now. */
export function PrintListButton({ onPrint, disabled }: { onPrint: () => void; disabled: boolean }) {
  const { copy } = useInventoryLocalization();
  return (
    <DButton
      variant="secondary"
      aria-label={copy('Print list')}
      disabled={disabled}
      onClick={onPrint}
    >
      <Printer aria-hidden="true" className="size-4" />
    </DButton>
  );
}
