import { useAuth } from '@digvation/pos-auth';
import { createDecimal, formatMoney } from '@digvation/pos-money';
import { useRuntime } from '@digvation/pos-runtime';
import { DAlert, DButton, DDialog, DInput, DSelect, useToast } from '@digvation-labs/ui';
import { useQueryClient } from '@tanstack/react-query';
import { BadgePercent, CheckCircle2, Plus, Tag, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { useOperationalLocalization } from '../../../../app/localization/operational-localization';
import { PosCurrencyInput } from '../../lib/pos-controls';
import { createCashierTransactionAdapter } from '../../transaction/api/cashier-transaction-adapter-factory';
import { cashierTransactionErrorMessage } from '../../transaction/api/cashier-transaction-errors';
import { cashierTransactionKeys } from '../../transaction/api/cashier-transaction-keys';
import type {
  ApiPage,
  DiscountType,
  Sale,
  SaleAdjustment,
} from '../../transaction/model/cashier-transaction.types';
import type { useCashierTransactionWorkspace } from '../../workspace/model/use-cashier-transaction-workspace';
import {
  checkoutSummaryEntries,
  type CheckoutSummaryEntry,
  type CheckoutSummaryLine,
} from '../../transaction/model/sale-presentation';
import {
  actionBlockMessage,
  createSaleWorkspaceViewModel,
  type ActionAvailability,
} from '../../workspace/model/sale-workspace-view-model';

interface SaleAdjustmentControlsProps {
  workspace: ReturnType<typeof useCashierTransactionWorkspace>;
  /** `payment` renders the applied-adjustment card inside the checkout dialog. */
  placement?: 'inline' | 'payment';
}

/**
 * The Sale the controls change and how: the checkout's own Sale through the workspace, or a queued
 * Sale through its own commands. Every amount still comes from Runtime.
 */
interface SaleAdjustmentTarget {
  sale: Sale | null;
  monetaryMutation: ActionAvailability;
  isMutating: boolean;
  /** An unsaved cart that becomes a Sale when the controls open. */
  draft: {
    hasLines: boolean;
    isLocal: boolean;
    commit: () => Promise<Sale>;
  } | null;
  setOrderDiscount: (input: {
    type: DiscountType;
    value: string;
    reason: string;
  }) => Promise<unknown>;
  clearOrderDiscount: () => void;
  /** Runtime's Sale after a promo code change. */
  onSaleUpdated?: (sale: Sale) => void;
}

const localCopy: Record<string, { 'id-ID': string; 'en-US': string }> = {
  'Discounts & promotions': {
    'id-ID': 'Diskon & promo',
    'en-US': 'Discounts & promotions',
  },
  'Manage transaction discounts and promo codes before payment.': {
    'id-ID': 'Atur diskon transaksi dan kode promo sebelum pembayaran.',
    'en-US': 'Manage transaction discounts and promo codes before payment.',
  },
  'Manual transaction discount': {
    'id-ID': 'Diskon transaksi manual',
    'en-US': 'Manual transaction discount',
  },
  'A reason is required and the server recalculates the final amount.': {
    'id-ID': 'Alasan wajib diisi. Nilai akhir dihitung ulang oleh server.',
    'en-US': 'A reason is required and the server recalculates the final amount.',
  },
  'Discount type': { 'id-ID': 'Jenis diskon', 'en-US': 'Discount type' },
  Percentage: { 'id-ID': 'Persentase', 'en-US': 'Percentage' },
  'Fixed amount': { 'id-ID': 'Nominal', 'en-US': 'Fixed amount' },
  'Discount (%)': { 'id-ID': 'Diskon (%)', 'en-US': 'Discount (%)' },
  'Discount amount': { 'id-ID': 'Nominal diskon', 'en-US': 'Discount amount' },
  Reason: { 'id-ID': 'Alasan', 'en-US': 'Reason' },
  'Example: service recovery': {
    'id-ID': 'Contoh: kompensasi layanan',
    'en-US': 'Example: service recovery',
  },
  'Apply discount': { 'id-ID': 'Terapkan diskon', 'en-US': 'Apply discount' },
  'Update discount': { 'id-ID': 'Perbarui diskon', 'en-US': 'Update discount' },
  'Promo code': { 'id-ID': 'Kode promo', 'en-US': 'Promo code' },
  'Eligibility and the applied amount are validated by the server.': {
    'id-ID': 'Syarat dan nilai promo divalidasi oleh server.',
    'en-US': 'Eligibility and the applied amount are validated by the server.',
  },
  'Promotion applied': { 'id-ID': 'Promo diterapkan', 'en-US': 'Promotion applied' },
  'Promotion removed': { 'id-ID': 'Promo dihapus', 'en-US': 'Promotion removed' },
  'Promotion could not be applied': {
    'id-ID': 'Promo tidak dapat diterapkan',
    'en-US': 'Promotion could not be applied',
  },
  'Promotion could not be removed': {
    'id-ID': 'Promo tidak dapat dihapus',
    'en-US': 'Promotion could not be removed',
  },
  'The transaction total has been recalculated.': {
    'id-ID': 'Total transaksi telah dihitung ulang.',
    'en-US': 'The transaction total has been recalculated.',
  },
  'Remove promo code': { 'id-ID': 'Hapus kode promo', 'en-US': 'Remove promo code' },
  'Manual discount': { 'id-ID': 'Diskon manual', 'en-US': 'Manual discount' },
  'Could not prepare transaction': {
    'id-ID': 'Transaksi belum dapat disiapkan',
    'en-US': 'Could not prepare transaction',
  },
  'Automatic promotion': { 'id-ID': 'Promo otomatis', 'en-US': 'Automatic promotion' },
  'Code applied to this transaction': {
    'id-ID': 'Kode diterapkan ke transaksi ini',
    'en-US': 'Code applied to this transaction',
  },
};

function discountValueForForm(type: DiscountType | null, value: string | null): string {
  if (!type || !value) return '';
  return type === 'PERCENTAGE' ? createDecimal(value).times(100).toFixed() : value;
}

function discountValueForApi(type: DiscountType, value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d+(?:\.\d{1,6})?$/.test(trimmed)) return null;
  const decimal = createDecimal(trimmed);
  if (decimal.lessThanOrEqualTo(0)) return null;
  if (type === 'PERCENTAGE') {
    if (decimal.greaterThan(100)) return null;
    return decimal.dividedBy(100).toFixed(18).replace(/0+$/, '').replace(/\.$/, '');
  }
  return trimmed;
}

function commitSaleToCache(queryClient: ReturnType<typeof useQueryClient>, sale: Sale): void {
  queryClient.setQueryData(cashierTransactionKeys.sale(sale.id), sale);
  queryClient.setQueryData<ApiPage<Sale>>(cashierTransactionKeys.sales(), (page) => {
    if (!page) return page;
    const index = page.items.findIndex((item) => item.id === sale.id);
    if (index < 0) return page;
    return {
      ...page,
      items: page.items.map((item) => (item.id === sale.id ? sale : item)),
    };
  });
}

export function SaleAdjustmentControls({
  workspace,
  placement = 'inline',
}: SaleAdjustmentControlsProps) {
  return (
    <SaleAdjustmentPanel
      placement={placement}
      target={{
        sale: workspace.viewModel.sale,
        monetaryMutation: workspace.viewModel.monetaryMutation,
        isMutating: workspace.isCoreMutating,
        draft: {
          hasLines: workspace.cart.lines.length > 0,
          isLocal: workspace.cart.isLocalDraft,
          commit: workspace.commitDraft,
        },
        setOrderDiscount: workspace.setOrderDiscount,
        clearOrderDiscount: workspace.clearOrderDiscount,
      }}
    />
  );
}

/**
 * "Diskon & promo" for a queued, unpaid Sale: the same controls, sent as that Sale's own commands.
 * Runtime decides; a refusal shows its reason and the Sale is reloaded.
 */
export function QueuedSaleDiscountDialog({
  sale: initialSale,
  connectivity,
  onClose,
  onUpdated,
}: {
  sale: Sale;
  connectivity: Parameters<typeof createSaleWorkspaceViewModel>[1];
  onClose: () => void;
  onUpdated: (sale: Sale) => void;
}) {
  const runtime = useRuntime();
  const { authPort } = useAuth();
  const { copy } = useOperationalLocalization();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const adapter = useMemo(
    () => createCashierTransactionAdapter(runtime, authPort.getAccessToken?.bind(authPort)),
    [authPort, runtime],
  );
  const [sale, setSale] = useState(initialSale);
  const [busy, setBusy] = useState(false);
  const viewModel = createSaleWorkspaceViewModel(sale, connectivity, 'CLEAN', runtime.locale);

  const updated = (next: Sale) => {
    setSale(next);
    commitSaleToCache(queryClient, next);
    onUpdated(next);
  };
  const run = async (command: () => Promise<Sale>) => {
    setBusy(true);
    try {
      updated(await command());
    } catch (error) {
      showToast({
        variant: 'danger',
        title: copy('Transaction could not be updated'),
        description: cashierTransactionErrorMessage(error, runtime.locale),
      });
      try {
        updated(await adapter.getSale(sale.id));
      } catch {
        // Keep the current authoritative Sale when a reload is unavailable.
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SaleAdjustmentPanel
      placement="queued"
      onClose={onClose}
      target={{
        sale,
        monetaryMutation: viewModel.monetaryMutation,
        isMutating: busy,
        draft: null,
        setOrderDiscount: (input) =>
          run(() => adapter.setSaleDiscount(sale.id, { ...input, expectedVersion: sale.version })),
        clearOrderDiscount: () => void run(() => adapter.clearSaleDiscount(sale.id, sale.version)),
        onSaleUpdated: updated,
      }}
    />
  );
}

function SaleAdjustmentPanel({
  target,
  placement,
  onClose,
}: {
  target: SaleAdjustmentTarget;
  /** `queued` renders only the dialog, already open, for a queued Sale. */
  placement: 'inline' | 'payment' | 'queued';
  onClose?: () => void;
}) {
  const runtime = useRuntime();
  const { authPort, session } = useAuth();
  const { copy, locale } = useOperationalLocalization();
  const text = (value: string) => localCopy[value]?.[locale] ?? copy(value);
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpenState] = useState(placement === 'queued');
  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) onClose?.();
  };
  const [preparing, setPreparing] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  const adapter = useMemo(
    () => createCashierTransactionAdapter(runtime, authPort.getAccessToken?.bind(authPort)),
    [authPort, runtime],
  );
  const sale = target.sale;
  const promotionsEnabled = session.access.capabilities.includes('PROMOTIONS');
  const monetaryAvailable = target.monetaryMutation.state === 'AVAILABLE';
  const disabledMessage =
    target.monetaryMutation.state === 'DISABLED'
      ? actionBlockMessage(target.monetaryMutation.reason, runtime.locale)
      : null;
  const [formSaleId, setFormSaleId] = useState<string | null>(null);
  // A queued Sale opens straight into the form: fill it once from that Sale.
  if (placement === 'queued' && sale && formSaleId !== sale.id) {
    setFormSaleId(sale.id);
    const nextType = sale.orderDiscountType ?? 'PERCENTAGE';
    setDiscountType(nextType);
    setDiscountValue(discountValueForForm(nextType, sale.orderDiscountValue));
    setDiscountReason(sale.orderDiscountReason ?? '');
  }

  if ((!sale && !target.draft?.hasLines) || (sale && sale.status !== 'OPEN')) return null;

  const entries = sale ? checkoutSummaryEntries(sale) : [];
  const codeEntry = entries.find((entry) => entry.kind === 'PROMO_CODE') ?? null;
  const money = (amount: string) => formatMoney(amount, sale?.currency ?? 'IDR', runtime.locale);

  const scopeLabel = (scope: SaleAdjustment['scope'] | null) =>
    scope === 'ITEM'
      ? copy('Item-level')
      : scope === 'CATEGORY'
        ? copy('Category-level')
        : scope === 'TRANSACTION'
          ? copy('Whole transaction')
          : null;
  const itemNames = (lines: readonly CheckoutSummaryLine[]) =>
    [...new Set(lines.map((line) => line.itemName).filter(Boolean))].join(', ') || null;
  const manualTitle = (adjustment: SaleAdjustment) => adjustment.label || text('Manual discount');
  const entryTitle = (entry: CheckoutSummaryEntry) =>
    entry.kind === 'MANUAL' ? manualTitle(entry.adjustment) : entry.title;
  const entrySubtitle = (entry: CheckoutSummaryEntry) => {
    const parts =
      entry.kind === 'PROMO_CODE'
        ? [`${copy('Code')} ${entry.code}`, scopeLabel(entry.scope), itemNames(entry.lines)]
        : entry.kind === 'PROMOTION'
          ? [
              entry.automatic ? text('Automatic promotion') : copy('Promotion'),
              scopeLabel(entry.scope),
              itemNames(entry.lines),
            ]
          : [
              text('Manual discount'),
              entry.adjustment.reason !== manualTitle(entry.adjustment)
                ? entry.adjustment.reason
                : null,
              entry.itemName,
            ];
    return parts.filter(Boolean).join(' · ');
  };
  /** Runtime amounts per adjusted line; one line needs no per-item breakdown. */
  const entryAmounts = (entry: CheckoutSummaryEntry): CheckoutSummaryLine[] =>
    entry.kind === 'MANUAL'
      ? [
          {
            adjustmentId: entry.adjustment.id,
            scope: entry.adjustment.scope,
            itemName: entry.itemName,
            amount: entry.adjustment.actualAmount,
          },
        ]
      : entry.lines;
  /** The card can remove the code and the transaction discount, nothing a line owns. */
  const removeAction = (entry: CheckoutSummaryEntry) => {
    if (entry.kind === 'PROMO_CODE')
      return {
        label: `${text('Remove promo code')} ${entry.code}`,
        busy: promoBusy,
        run: () => void clearPromoCode(),
      };
    if (
      entry.kind === 'MANUAL' &&
      entry.adjustment.scope === 'TRANSACTION' &&
      Boolean(sale?.orderDiscountType)
    )
      return {
        label: copy('Remove transaction discount'),
        busy: target.isMutating,
        run: () => target.clearOrderDiscount(),
      };
    return null;
  };

  const discountApiValue = discountValueForApi(discountType, discountValue);
  const canSaveDiscount =
    Boolean(sale) &&
    monetaryAvailable &&
    !target.isMutating &&
    Boolean(discountApiValue && discountReason.trim());

  const populateForm = (currentSale: Sale) => {
    const nextType = currentSale.orderDiscountType ?? 'PERCENTAGE';
    setDiscountType(nextType);
    setDiscountValue(discountValueForForm(nextType, currentSale.orderDiscountValue));
    setDiscountReason(currentSale.orderDiscountReason ?? '');
    setPromoCode('');
    setPromoError(null);
  };

  const prepareAndOpen = async () => {
    if (sale) {
      setPreparing(true);
      try {
        const refreshed = promotionsEnabled
          ? await adapter.refreshPromotionEligibility(
              sale.id,
              sale.version,
              `cashier-promotion-refresh-${crypto.randomUUID()}`,
            )
          : sale;
        commitSaleToCache(queryClient, refreshed);
        populateForm(refreshed);
        setOpen(true);
      } catch (error) {
        await refreshAfterFailure(sale.id);
        showToast({
          variant: 'danger',
          title: text('Could not prepare transaction'),
          description: cashierTransactionErrorMessage(error, runtime.locale),
        });
      } finally {
        setPreparing(false);
      }
      return;
    }
    if (!target.draft?.isLocal || preparing) return;
    setPreparing(true);
    try {
      const committed = await target.draft.commit();
      populateForm(committed);
      setOpen(true);
    } catch (error) {
      showToast({
        variant: 'danger',
        title: text('Could not prepare transaction'),
        description: cashierTransactionErrorMessage(error, runtime.locale),
      });
    } finally {
      setPreparing(false);
    }
  };

  const refreshAfterFailure = async (saleId: string) => {
    try {
      commitSaleToCache(queryClient, await adapter.getSale(saleId));
    } catch {
      // Keep the current authoritative cache when refresh is unavailable.
    }
  };

  const applyPromoCode = async () => {
    if (!sale) return;
    const code = promoCode.trim().toUpperCase();
    if (!promotionsEnabled || !monetaryAvailable || !code || promoBusy) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const updated = await adapter.setPromotionCode(
        sale.id,
        { expectedVersion: sale.version, code },
        `cashier-promo-code-${crypto.randomUUID()}`,
      );
      commitSaleToCache(queryClient, updated);
      target.onSaleUpdated?.(updated);
      setPromoCode('');
      showToast({
        variant: 'success',
        title: text('Promotion applied'),
        description: text('The transaction total has been recalculated.'),
      });
    } catch (error) {
      await refreshAfterFailure(sale.id);
      setPromoError(cashierTransactionErrorMessage(error, runtime.locale));
    } finally {
      setPromoBusy(false);
    }
  };

  const clearPromoCode = async () => {
    if (!sale) return;
    if (!promotionsEnabled || !monetaryAvailable || !sale.promotionCode || promoBusy) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const updated = await adapter.clearPromotionCode(
        sale.id,
        sale.version,
        `cashier-promo-code-remove-${crypto.randomUUID()}`,
      );
      commitSaleToCache(queryClient, updated);
      target.onSaleUpdated?.(updated);
      showToast({
        variant: 'success',
        title: text('Promotion removed'),
        description: text('The transaction total has been recalculated.'),
      });
    } catch (error) {
      await refreshAfterFailure(sale.id);
      showToast({
        variant: 'danger',
        title: text('Promotion could not be removed'),
        description: cashierTransactionErrorMessage(error, runtime.locale),
      });
    } finally {
      setPromoBusy(false);
    }
  };

  const saveOrderDiscount = async () => {
    if (!discountApiValue || !discountReason.trim() || !canSaveDiscount) return;
    try {
      await target.setOrderDiscount({
        type: discountType,
        value: discountApiValue,
        reason: discountReason.trim(),
      });
    } catch {
      // The sale core controller reports the failure; keep the form available for correction.
    }
  };

  const entryList = (listed: readonly CheckoutSummaryEntry[]) => (
    <ul className="space-y-2">
      {listed.map((entry) => {
        const remove = removeAction(entry);
        const amounts = entryAmounts(entry);
        return (
          <li
            key={entry.id}
            className="pos-adjustment-enter flex items-start gap-3 rounded-[var(--radius-control)] border border-[var(--color-success)]/20 bg-[var(--color-success)]/[.06] px-3 py-2"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-[var(--color-success)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--color-text)]">
                {entryTitle(entry)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
                {entrySubtitle(entry)}
              </p>
              {entry.kind === 'PROMO_CODE' && !amounts.length ? (
                <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                  {copy('No item qualifies for this code yet.')}
                </p>
              ) : null}
              {amounts.length > 1 ? (
                <ul className="mt-1 space-y-0.5">
                  {amounts.map((line) => (
                    <li
                      key={line.adjustmentId}
                      className="flex justify-between gap-2 text-[11px] text-[var(--color-text-muted)]"
                    >
                      <span className="truncate">{line.itemName ?? scopeLabel(line.scope)}</span>
                      <span className="shrink-0 tabular-nums text-[var(--color-danger)]">
                        −{money(line.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {amounts.length === 1 ? (
              <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--color-danger)]">
                −{money(amounts[0]!.amount)}
              </span>
            ) : null}
            {remove && monetaryAvailable ? (
              <DButton
                size="icon"
                variant="ghost"
                aria-label={remove.label}
                disabled={remove.busy || target.isMutating || promoBusy}
                loading={remove.busy}
                onClick={remove.run}
              >
                <X className="size-3.5" aria-hidden="true" />
              </DButton>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  /** The code box in the dialog: the code, what it applied per item, and its remove action. */
  const appliedCode = (action: ReactNode) =>
    sale?.promotionCode ? (
      <div className="pos-adjustment-enter flex items-start gap-3 rounded-[var(--radius-control)] border border-[var(--color-brand)]/25 bg-[var(--color-brand)]/[.06] px-3 py-2.5">
        <Tag className="mt-0.5 size-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-sm font-bold text-[var(--color-brand)]">
            {sale.promotionCode}
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            {text('Code applied to this transaction')}
          </p>
          {codeEntry?.kind === 'PROMO_CODE' ? (
            codeEntry.lines.length ? (
              <ul className="mt-1 space-y-0.5">
                {codeEntry.lines.map((line) => (
                  <li
                    key={line.adjustmentId}
                    className="flex justify-between gap-2 text-[11px] text-[var(--color-text-muted)]"
                  >
                    <span className="truncate">{line.itemName ?? scopeLabel(line.scope)}</span>
                    <span className="shrink-0 tabular-nums text-[var(--color-danger)]">
                      −{money(line.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                {copy('No item qualifies for this code yet.')}
              </p>
            )
          ) : null}
        </div>
        {action}
      </div>
    ) : null;
  const hasApplied = entries.length > 0;
  /** The dialog's code box already shows the code entry, so its list never repeats it. */
  const dialogEntries = entries.filter((entry) => entry.kind !== 'PROMO_CODE');

  const trigger = (
    <DButton
      size="sm"
      variant={placement === 'payment' ? 'outline' : 'primary'}
      disabled={preparing}
      loading={preparing}
      leftIcon={
        placement === 'payment' ? <Plus className="size-4" /> : <BadgePercent className="size-4" />
      }
      onClick={() => void prepareAndOpen()}
    >
      {placement === 'payment'
        ? copy(hasApplied ? 'Manage adjustments' : 'Add promotion')
        : text('Discounts & promotions')}
    </DButton>
  );

  return (
    <>
      {placement === 'queued' ? null : placement === 'payment' ? (
        <section className="pos-pay-section pos-pay-section--secondary">
          <div className="pos-pay-section__head">
            <p className="pos-pay-section__title">
              <Tag className="size-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
              {copy('Promotions & discounts')}
            </p>
            {trigger}
          </div>
          <div className="px-4 pb-4">
            {hasApplied ? (
              entryList(entries)
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">
                {copy('No promotion or discount applied yet.')}
              </p>
            )}
          </div>
        </section>
      ) : (
        trigger
      )}

      {sale ? (
        <DDialog
          open={open}
          onClose={() => setOpen(false)}
          title={text('Discounts & promotions')}
          description={text('Manage transaction discounts and promo codes before payment.')}
          ariaLabel={text('Discounts & promotions')}
          className="w-full"
          footer={
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {copy('Total after adjustments')}
                </p>
                <p
                  key={`${sale.version}:${sale.totalAmount}`}
                  className="pos-value-updated text-base font-bold tabular-nums"
                >
                  {money(sale.totalAmount)}
                </p>
              </div>
              <DButton variant="ghost" onClick={() => setOpen(false)}>
                {copy('Close')}
              </DButton>
            </div>
          }
        >
          <div className="pos-dialog-stack">
            {disabledMessage ? <DAlert variant="neutral">{disabledMessage}</DAlert> : null}

            {dialogEntries.length ? (
              <section>
                <h3 className="mb-2 text-sm font-semibold">{copy('Applied adjustments')}</h3>
                {entryList(dialogEntries)}
              </section>
            ) : null}

            {promotionsEnabled ? (
              <section>
                <h3 className="text-sm font-semibold">{text('Promo code')}</h3>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  {text('Eligibility and the applied amount are validated by the server.')}
                </p>
                {sale.promotionCode ? (
                  <div className="mt-3">
                    {appliedCode(
                      <DButton
                        size="sm"
                        variant="ghost"
                        disabled={!monetaryAvailable || promoBusy}
                        loading={promoBusy}
                        onClick={() => void clearPromoCode()}
                      >
                        {text('Remove promo code')}
                      </DButton>,
                    )}
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <DInput
                          aria-label={text('Promo code')}
                          value={promoCode}
                          disabled={!monetaryAvailable || promoBusy}
                          onChange={(value) => {
                            setPromoCode(value.toUpperCase());
                            if (promoError) setPromoError(null);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') void applyPromoCode();
                          }}
                          placeholder="WELCOME10"
                          autoCapitalize="characters"
                          spellCheck={false}
                        />
                      </div>
                      <DButton
                        disabled={!monetaryAvailable || promoBusy || !promoCode.trim()}
                        loading={promoBusy}
                        leftIcon={<Tag className="size-3.5" />}
                        onClick={() => void applyPromoCode()}
                      >
                        {copy('Apply')}
                      </DButton>
                    </div>
                    {promoError ? (
                      <DAlert variant="danger" role="alert" className="mt-3">
                        <span className="font-semibold">
                          {text('Promotion could not be applied')}
                        </span>
                        <span className="block text-xs">{promoError}</span>
                      </DAlert>
                    ) : null}
                  </>
                )}
              </section>
            ) : null}

            <section>
              <h3 className="text-sm font-semibold">{text('Manual transaction discount')}</h3>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                {text('A reason is required and the server recalculates the final amount.')}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <DSelect
                  label={text('Discount type')}
                  value={discountType}
                  clearable={false}
                  disabled={!monetaryAvailable || target.isMutating}
                  options={[
                    { value: 'PERCENTAGE', label: text('Percentage') },
                    { value: 'FIXED_AMOUNT', label: text('Fixed amount') },
                  ]}
                  onValueChange={(value) => {
                    // A percentage and an amount are different units: never carry one into the other.
                    if (value !== discountType) setDiscountValue('');
                    setDiscountType(value as DiscountType);
                  }}
                />
                {discountType === 'FIXED_AMOUNT' ? (
                  // Whole rupiah with grouping; the plain decimal value is what reaches Runtime.
                  <PosCurrencyInput
                    label={text('Discount amount')}
                    value={discountValue}
                    disabled={!monetaryAvailable || target.isMutating}
                    onChange={setDiscountValue}
                  />
                ) : (
                  <DInput
                    label={text('Discount (%)')}
                    value={discountValue}
                    inputMode="decimal"
                    disabled={!monetaryAvailable || target.isMutating}
                    onChange={setDiscountValue}
                  />
                )}
                <div className="sm:col-span-2">
                  <DInput
                    label={text('Reason')}
                    value={discountReason}
                    disabled={!monetaryAvailable || target.isMutating}
                    onChange={setDiscountReason}
                    placeholder={text('Example: service recovery')}
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <DButton
                  size="sm"
                  variant="outline"
                  disabled={!canSaveDiscount}
                  loading={target.isMutating}
                  onClick={saveOrderDiscount}
                >
                  {text(sale.orderDiscountType ? 'Update discount' : 'Apply discount')}
                </DButton>
              </div>
            </section>
          </div>
        </DDialog>
      ) : null}
    </>
  );
}
