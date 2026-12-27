import { DButton, DTooltip } from '@digvation/ui';
import { Printer } from 'lucide-react';

import { useInventoryLocalization } from '../localization/use-inventory-localization';

/** The print icon at the right of a list toolbar: prints the rows the list shows now. */
export function PrintListButton({
  onPrint,
  disabled,
  label,
}: {
  onPrint: () => void;
  disabled: boolean;
  label?: string;
}) {
  const { copy } = useInventoryLocalization();
  const button = (
    <DButton
      variant="secondary"
      aria-label={label ?? copy('Print list')}
      disabled={disabled}
      onClick={onPrint}
    >
      <Printer aria-hidden="true" className="size-4" />
    </DButton>
  );
  return label ? (
    <DTooltip placement="left" content={label}>
      {button}
    </DTooltip>
  ) : (
    button
  );
}
