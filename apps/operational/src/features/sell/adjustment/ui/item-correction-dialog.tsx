import { DAlert, DButton as Button, DDialog as Dialog } from '@digvation-labs/ui';
import { DTextarea } from '@digvation/ui';
import type { RefObject } from 'react';

import { useOperationalLocalization } from '../../../../app/localization/operational-localization';

import { ItemConfigurator } from '../../cart/ui/item-configurator';
import type {
  CatalogItem,
  ComponentCandidate,
  Employee,
  Sale,
  SaleLine,
} from '../../transaction/model/cashier-transaction.types';
import { money, quantity, transactionNumber } from '../../transaction/model/sale-display';
import { saleLineConfiguration } from '../../transaction/model/sale-line-additions';
import { CorrectionImpactPreview } from './item-correction-impact';
import { CatalogItemAutocomplete } from './transaction-item-dialog';
import type { ItemCorrection } from '../model/use-item-correction';

/**
 * Correcting one line whose work has started: the replacement and its reason, and Runtime's impact
 * of the adjustment with it. Confirming adds the correction to the adjustment draft; nothing is
 * saved until the whole adjustment is.
 */
export function ItemCorrectionDialog({
  correction,
  previewRef,
  line,
  sale,
  items,
  employees,
  locale,
  isMutating,
  loadCandidates,
}: {
  correction: ItemCorrection;
  /** Where Runtime's impact renders, so it is scrolled into view once shown. */
  previewRef: RefObject<HTMLElement | null>;
  /** The line being corrected. */
  line: SaleLine;
  sale: Sale;
  items: readonly CatalogItem[];
  employees: readonly Employee[];
  locale: string;
  isMutating: boolean;
  loadCandidates: (q: string) => Promise<{ items: ComponentCandidate[] }>;
}) {
  const { copy } = useOperationalLocalization();
  return (
    <Dialog
      open
      onClose={correction.close}
      title={copy('Correct item')}
      description={transactionNumber(sale, locale)}
      ariaLabel={copy('Correct item')}
      closeOnOverlay={false}
      className="pos-reference-dialog w-full max-w-lg overflow-hidden rounded-t-2xl bg-[var(--color-surface)] shadow-xl sm:rounded-xl"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button variant="ghost" className="sm:mr-auto" onClick={correction.close}>
            {copy('Back')}
          </Button>
          <Button
            variant="outline"
            disabled={!correction.ready || !correction.reason.trim() || isMutating}
            loading={correction.previewState === 'LOADING'}
            onClick={correction.runPreview}
          >
            {copy('Review impact')}
          </Button>
          <Button
            disabled={!correction.preview || !correction.reason.trim() || isMutating}
            onClick={correction.confirm}
          >
            {copy('Confirm correction')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <div>
            <p className="text-xs text-[var(--color-text-muted)]">{copy('Current item')}</p>
            <p className="text-sm font-semibold text-[var(--color-text)]">
              {line.itemNameSnapshot}
            </p>
            <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
              {quantity(line.quantity)} × {money(line.effectiveUnitPrice, locale)}
            </p>
            {line.fulfillment?.status === 'IN_PROGRESS' ? (
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {copy('Work already in progress stays recorded on this item.')}
              </p>
            ) : null}
          </div>
        </div>
        <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
          <CatalogItemAutocomplete
            label={copy('Replacement item')}
            ariaLabel={copy('Replacement item')}
            items={items}
            value={correction.replacementItemId || null}
            locale={locale}
            disabled={isMutating}
            onChange={correction.changeReplacementItem}
          />
          {correction.configuratorState ? (
            <ItemConfigurator
              // A different item starts a fresh configuration; the same item starts from the line.
              key={correction.configuratorState.item.id}
              presentation="inline"
              {...correction.configuratorState}
              loadCandidates={loadCandidates}
              {...(line.catalogItemId === correction.configuratorState.item.id
                ? {
                    initial: {
                      ...saleLineConfiguration(line, employees),
                    },
                  }
                : {})}
              onConfigurationChange={correction.changeConfiguration}
            />
          ) : correction.configuratorLoading ? (
            <p className="text-sm text-[var(--color-text-muted)]">
              {copy('Loading item configuration…')}
            </p>
          ) : null}
          <DTextarea
            label={copy('Correction reason')}
            rows={3}
            value={correction.reason}
            placeholder={copy('Example: wrong service selected')}
            onChange={correction.setReason}
          />
        </div>
        {correction.previewState === 'ERROR' && correction.previewError ? (
          <DAlert variant="danger">{correction.previewError}</DAlert>
        ) : null}
        {correction.preview ? (
          <CorrectionImpactPreview ref={previewRef} preview={correction.preview} locale={locale} />
        ) : null}
      </div>
    </Dialog>
  );
}
