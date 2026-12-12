import { hasSessionFeature } from '@digvation/business-auth';
import { useAuth } from '@digvation/pos-auth';
import { useConnectivity, useRuntime } from '@digvation/pos-runtime';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import {
  referenceQueryPolicy,
  transactionQueryPolicy,
} from '../../../../app/data/operational-cache-policy';
import {
  operationalCopy,
  resolveOperationalLocale,
} from '../../../../app/localization/operational-localization';
import { useCashierSession } from '../../session/cashier-session-provider';
import {
  additionSignature,
  groupUnitAdditions,
  startAddition,
  type CartDraftAdditionalItem,
  type CartDraftSalesperson,
} from '../../cart/model/cart-draft';
import {
  MAX_CONFIGURATION_UNITS,
  opensItemConfigurator,
} from '../../cart/model/item-configurator-model';
import { awaitsSettlement, hasTrackedWork } from '../../transaction/model/sale-lifecycle';
import type { ItemConfiguration, ItemConfiguratorState } from '../../cart/ui/item-configurator';
import type { VariantPickerContext, VariantPickerState } from './variant-selection';
import {
  createCashierTransactionAdapter,
  isLocalCashierDemoEnabled,
} from '../../transaction/api/cashier-transaction-adapter-factory';
import {
  cashierTransactionErrorMessage,
  isApiErrorCode,
} from '../../transaction/api/cashier-transaction-errors';
import { cashierTransactionKeys } from '../../transaction/api/cashier-transaction-keys';
import type {
  CatalogItem,
  CatalogVariant,
  Payment,
  PaymentMethod,
  PaymentStatus,
  QueueSale,
  Sale,
  SaleLine,
} from '../../transaction/model/cashier-transaction.types';
import { isCompletedSaleSummary } from '../../transaction/model/completed-sale-visibility';
import type {
  OrderAdjustmentCommitInput,
  PaymentCorrectionInput,
  RefundDisbursementInput,
  OrderAdjustmentInput,
  AdditionPerformersDecision,
} from '../../transaction/api/cashier-transaction.adapter';
import { saleLineConfiguration } from '../../transaction/model/sale-line-additions';
import {
  fetchResolvedPrice,
  fetchResolvedVariantPrices,
} from '../../catalog/model/resolved-price-query';
import type { ServiceLineWorkPlan } from '../../performer/model/service-performer-allocation';
import { createSaleWorkspaceViewModel } from './sale-workspace-view-model';
import { useEmployeeOptions } from '../../performer/model/use-employee-options';
import { useSaleCommandCoordinator } from './use-sale-command-coordinator';
import { useSaleCoreController } from './use-sale-core-controller';
import { useSaleWorkspaceController } from './use-sale-workspace-controller';
import { useSellingCatalog } from '../../catalog/model/use-selling-catalog';

export function useCashierTransactionWorkspace(routeSaleId?: string) {
  const runtime = useRuntime();
  const operationalLocale = resolveOperationalLocale(runtime.locale);
  const copy = (value: string) => operationalCopy(value, operationalLocale);
  const { authPort, session } = useAuth();
  const productSelling = Boolean(session && hasSessionFeature(session.access, 'POS_PRODUCT_SALES'));
  const serviceSelling = Boolean(session && hasSessionFeature(session.access, 'POS_SERVICE_SALES'));
  const servicePerformerAccess =
    serviceSelling && Boolean(session?.access.permissions.includes('fulfillment:update'));
  const queryClient = useQueryClient();
  const connectivity = useConnectivity();
  const navigate = useNavigate();
  const { selectedLocationId, selectLocation, rememberSale } = useCashierSession();
  const [variantPicker, setVariantPicker] = useState<VariantPickerState | null>(null);
  const [itemConfigurator, setItemConfigurator] = useState<
    | (ItemConfiguratorState & {
        context: VariantPickerContext;
        targetSaleId?: string;
        /** Set when reopening a local cart line: the configuration replaces that line. */
        editLineId?: string;
        initial?: ItemConfiguration;
      })
    | null
  >(null);
  const [lineTaskId, setLineTaskId] = useState<string | null>(null);
  const [isCompletionOpen, setCompletionOpen] = useState(false);
  const [queueContextSale, setQueueContextSale] = useState<Sale | null>(null);
  const [areEmployeeOptionsEnabled, setEmployeeOptionsEnabled] = useState(true);
  const pendingPerformerIntent = useRef<{ lineId: string; token: symbol } | null>(null);
  const transactionAdapter = useMemo(
    () => createCashierTransactionAdapter(runtime, authPort.getAccessToken?.bind(authPort)),
    [authPort, runtime],
  );
  const effectiveConnectivity = isLocalCashierDemoEnabled() ? 'ONLINE' : connectivity.state;

  // The queue keeps itself fresh through its own polling query, which pauses
  // while the tab is in the background. A second timer here would refetch the
  // same list twice as often, including while nobody is looking at it.

  const command = useSaleCommandCoordinator({
    client: transactionAdapter,
    rememberSale,
    permissions: session?.access.permissions,
    capabilities: session?.access.capabilities,
  });

  const catalog = useSellingCatalog({
    query: transactionAdapter,
    locale: runtime.locale,
    sellingLocationId: selectedLocationId ?? '',
    currency: runtime.currency,
    enabledSelling: { PRODUCT: productSelling, SERVICE: serviceSelling },
  });

  const employeeOptions = useEmployeeOptions(
    transactionAdapter,
    areEmployeeOptionsEnabled && servicePerformerAccess,
  );
  const paymentRoutesQuery = useQuery({
    queryKey: cashierTransactionKeys.paymentRoutes(selectedLocationId ?? '', runtime.currency),
    queryFn: ({ signal }) =>
      transactionAdapter.listPaymentRoutes(
        { sellingLocationId: selectedLocationId!, currency: runtime.currency },
        signal,
      ),
    enabled: Boolean(selectedLocationId && runtime.currency),
    ...referenceQueryPolicy,
  });

  const refreshPaymentRoutes = async () => {
    const result = await paymentRoutesQuery.refetch();
    return (result.data?.items ?? []).filter((route) => route.status === 'ACTIVE');
  };

  const activeSaleId = routeSaleId ?? undefined;
  const saleWorkspace = useSaleWorkspaceController({
    client: transactionAdapter,
    command,
    ...(activeSaleId === undefined ? {} : { routeSaleId: activeSaleId }),
    selectedLocationId,
    currency: runtime.currency,
    locale: runtime.locale,
    connectivity: effectiveConnectivity,
    selectLocation,
    rememberSale,
  });

  // Queue detail is independent of the current cart. Observe its authoritative cache
  // while an item dialog is open so every command uses that Sale's latest version.
  const queueTask = queueContextSale?.lines.some((line) => line.id === lineTaskId)
    ? queueContextSale
    : null;
  const queueTaskQuery = useQuery({
    queryKey: cashierTransactionKeys.sale(queueTask?.id ?? 'idle'),
    queryFn: ({ signal }) => transactionAdapter.getSale(queueTask!.id, signal),
    enabled: Boolean(queueTask),
    ...(queueTask ? { initialData: queueTask } : {}),
    ...transactionQueryPolicy,
  });
  const lineTaskSale = queueTask ? (queueTaskQuery.data ?? queueTask) : saleWorkspace.sale;
  const core = useSaleCoreController({
    client: transactionAdapter,
    command,
    sale: saleWorkspace.sale,
    connectivity: effectiveConnectivity,
  });
  // The selected queue item has its own controller; cart payment/discount commands
  // must remain bound to the active cart Sale while this dialog is open.
  const queueLineCore = useSaleCoreController({
    client: transactionAdapter,
    command,
    sale: queueTask ? lineTaskSale : null,
    connectivity: effectiveConnectivity,
    onUpdated: (updated) => setQueueContextSale((current) => current?.id === updated.id ? updated : current),
  });
  const lineCore = queueTask ? queueLineCore : core;

  const lineTask =
    lineTaskSale?.lines.find((line) => line.id === lineTaskId && line.removedAt === null) ??
    null;

  const contributionPreviewQuery = useQuery({
    queryKey: cashierTransactionKeys.contributionPreview(
      lineTaskSale?.id ?? 'idle',
      lineTask?.id ?? 'idle',
    ),
    queryFn: ({ signal }) =>
      transactionAdapter.getSaleLineContributionPreview(
        lineTaskSale!.id,
        lineTask!.id,
        signal,
      ),
    enabled: Boolean(lineTaskSale && lineTask?.allowEmployeeContributionSnapshot),
    ...transactionQueryPolicy,
  });

  const cacheQueueContext = (sale: Sale) => {
    command.commitSale(sale);
    setQueueContextSale(sale);
    return sale;
  };

  const closeQueueContext = () => {
    setQueueContextSale(null);
    setVariantPicker(null);
    setCompletionOpen(false);
    setLineTaskId(null);
    command.clearAttention();
  };

  /**
   * Promotion eligibility is time-sensitive. Every explicit refresh uses a new
   * idempotency key so an earlier successful refresh can never freeze a later
   * eligibility decision, while Runtime remains the monetary authority.
   */
  const refreshPromotionEligibility = async (targetSale: Sale) => {
    command.clearNotice();
    try {
      const updated = await command.runMutation(() =>
        transactionAdapter.refreshPromotionEligibility(
          targetSale.id,
          targetSale.version,
          `cashier-promotion-refresh-${crypto.randomUUID()}`,
        ),
      );
      command.commitSale(updated);
      if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
      return updated;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  /**
   * The explicit "Update total" recovery for a transaction stored at a total priced by the previous
   * item Promotion rule: the existing Promotion refresh, sent only when the cashier asks for it.
   * A failure is reported by the refresh itself.
   */
  const updateRepricedTotal = async () => {
    const recovery = command.settlementRecovery;
    if (recovery?.refusal !== 'PROMOTION_REPRICE') return;
    const latest = await command.refetchSale(recovery.saleId);
    if (!latest || latest.status !== 'OPEN') return;
    try {
      await refreshPromotionEligibility(latest);
    } catch {
      // Already shown through the notice.
    }
  };

  const findCachedQueueSale = (saleId: string): Sale | null => {
    const direct = queryClient.getQueryData<Sale>(cashierTransactionKeys.sale(saleId));
    if (direct) return direct;
    const queue = queryClient.getQueryData<{ items: QueueSale[] }>(cashierTransactionKeys.sales());
    const entry = queue?.items.find((candidate) => candidate.id === saleId);
    // A completed-sale summary is not a Sale; the authoritative read decides access.
    return entry && !isCompletedSaleSummary(entry) ? entry : null;
  };

  const loadQueueContext = async (saleId: string) => {
    const cached = findCachedQueueSale(saleId);
    if (cached) setQueueContextSale(cached);
    const authoritative = await transactionAdapter.getSale(saleId);
    return cacheQueueContext(authoritative);
  };

  const openQueueContext = (saleId: string) => {
    setCompletionOpen(false);
    setLineTaskId(null);
    command.clearAttention();
    const cached = findCachedQueueSale(saleId);
    if (cached) setQueueContextSale(cached);
    void loadQueueContext(saleId).catch((error) => command.reportError(error));
  };

  const addCatalogItem = async (
    item: CatalogItem,
    catalogVariantId: string | undefined,
    context: VariantPickerContext,
    targetSaleId?: string,
    catalogVariant: CatalogVariant | null = null,
    selection: {
      quantity?: string;
      additionalComponents?: readonly CartDraftAdditionalItem[];
      unitAdditions?: readonly (readonly CartDraftAdditionalItem[])[];
      soldBy?: CartDraftSalesperson | null;
    } = {},
  ) => {
    if (context === 'TRANSACTION_ADJUSTMENT') {
      if (!targetSaleId) {
        throw new Error(
          copy('The transaction being adjusted is no longer active. Reopen the adjustment.'),
        );
      }
      const target =
        queueContextSale?.id === targetSaleId
          ? queueContextSale
          : (findCachedQueueSale(targetSaleId) ?? (await loadQueueContext(targetSaleId)));
      // Units with different additions are separate lines; identical units share one.
      const groups = selection.unitAdditions
        ? groupUnitAdditions(selection.unitAdditions).map((group) => ({
            quantity: String(group.quantity),
            additions: group.additionalComponents,
          }))
        : [
            {
              quantity: selection.quantity ?? '1',
              additions: selection.additionalComponents ?? [],
            },
          ];
      const updated = await command.runMutation(async () => {
        let expectedVersion = target.version;
        let latest: Sale | null = null;
        for (const group of groups) {
          latest = await transactionAdapter.addSaleLine(
            target.id,
            {
              expectedVersion,
              catalogItemId: item.id,
              ...(catalogVariantId ? { catalogVariantId } : {}),
              quantity: group.quantity,
              ...(selection.soldBy ? { soldByEmployeeId: selection.soldBy.employeeId } : {}),
              ...(group.additions.length
                ? {
                    additionalComponents: group.additions.map(startAddition),
                  }
                : {}),
            },
            `cashier-adjust-add-line-${crypto.randomUUID()}`,
          );
          expectedVersion = latest.version;
        }
        return latest!;
      });
      cacheQueueContext(updated);
      return;
    }

    if (!selectedLocationId) {
      saleWorkspace.addItem(item.id, catalogVariantId);
      return;
    }
    const resolvedPrice = await fetchResolvedPrice(queryClient, transactionAdapter, {
      catalogItemId: item.id,
      ...(catalogVariantId ? { catalogVariantId } : {}),
      sellingLocationId: selectedLocationId,
      currency: runtime.currency,
    });

    saleWorkspace.addItem(item.id, catalogVariantId, {
      catalogItem: item,
      catalogVariant,
      resolvedPrice,
      ...(selection.quantity ? { quantity: selection.quantity } : {}),
      ...(selection.additionalComponents
        ? { additionalComponents: selection.additionalComponents }
        : {}),
      ...(selection.unitAdditions ? { unitAdditions: selection.unitAdditions } : {}),
      ...(selection.soldBy ? { soldBy: selection.soldBy } : {}),
    });
  };

  /**
   * Everything the shared item configuration needs about one item at this location: its active
   * variants and the Runtime-resolved prices. Used by adding, editing and correcting an item, so
   * they can never disagree about what a selection costs.
   */
  const buildConfiguratorState = async (
    item: CatalogItem,
    knownVariants?: CatalogVariant[],
  ): Promise<ItemConfiguratorState> => {
    const variants = knownVariants ?? (await catalog.loadActiveVariants(item));
    const priceInput = {
      sellingLocationId: selectedLocationId ?? '',
      currency: runtime.currency,
    };
    const resolvedVariants = variants.length
      ? await fetchResolvedVariantPrices(queryClient, transactionAdapter, {
          catalogItemId: item.id,
          catalogVariantIds: variants.map((variant) => variant.id),
          ...priceInput,
        })
      : { pricesByVariantId: {}, unavailableVariantIds: [] };
    const ownPrice = await fetchResolvedPrice(queryClient, transactionAdapter, {
      catalogItemId: item.id,
      ...priceInput,
    }).then(
      (price) => price.amount,
      () => null,
    );
    // Only a Product can have a salesperson. Runtime decides who is eligible; Web never filters.
    const salespeople =
      item.type === 'PRODUCT'
        ? await queryClient
            .fetchQuery({
              queryKey: cashierTransactionKeys.productSalespeople(),
              queryFn: ({ signal }) => transactionAdapter.listProductSalespeople(signal),
              ...referenceQueryPolicy,
            })
            .then(
              (page) =>
                page.items.map((employee) => ({ id: employee.id, name: employee.displayName })),
              () => [],
            )
        : undefined;
    return {
      item,
      variants,
      ...(salespeople ? { salespeople } : {}),
      itemOption:
        variants.length > 0 && item.variantSelectionMode === 'OPTIONAL'
          ? { price: ownPrice }
          : null,
      itemPrice: variants.length === 0 ? ownPrice : null,
      pricesByVariantId: resolvedVariants.pricesByVariantId,
      unavailableVariantIds: resolvedVariants.unavailableVariantIds,
      locale: runtime.locale,
      currency: runtime.currency,
    };
  };

  const selectItem = async (
    item: CatalogItem,
    context: VariantPickerContext = 'CART',
    edit?: { lineId: string; initial: ItemConfiguration },
  ) => {
    command.clearNotice();
    try {
      const targetSaleId =
        context === 'TRANSACTION_ADJUSTMENT' ? (queueContextSale?.id ?? undefined) : undefined;
      if (context === 'TRANSACTION_ADJUSTMENT' && !targetSaleId) {
        throw new Error(
          copy('The transaction being adjusted is no longer active. Reopen the adjustment.'),
        );
      }
      const variants = await catalog.loadActiveVariants(item);
      if (opensItemConfigurator(context, item)) {
        if (!selectedLocationId) {
          saleWorkspace.addItem(item.id);
          return;
        }
        setItemConfigurator({
          ...(await buildConfiguratorState(item, variants)),
          context,
          ...(targetSaleId ? { targetSaleId } : {}),
          ...(edit ? { editLineId: edit.lineId, initial: edit.initial } : {}),
        });
        return;
      }
      if (variants.length > 0) {
        const resolvedVariants = selectedLocationId
          ? await fetchResolvedVariantPrices(queryClient, transactionAdapter, {
              catalogItemId: item.id,
              catalogVariantIds: variants.map((variant) => variant.id),
              sellingLocationId: selectedLocationId,
              currency: runtime.currency,
            })
          : { pricesByVariantId: {}, unavailableVariantIds: [] };
        // The item itself is a choice only when Catalog sells it without a variant.
        const itemOption =
          item.variantSelectionMode === 'OPTIONAL'
            ? {
                price: selectedLocationId
                  ? await fetchResolvedPrice(queryClient, transactionAdapter, {
                      catalogItemId: item.id,
                      sellingLocationId: selectedLocationId,
                      currency: runtime.currency,
                    }).then(
                      (price) => price.amount,
                      () => null,
                    )
                  : null,
              }
            : null;
        setVariantPicker({
          item,
          variants,
          itemOption,
          pricesByVariantId: resolvedVariants.pricesByVariantId,
          unavailableVariantIds: resolvedVariants.unavailableVariantIds,
          locale: runtime.locale,
          currency: runtime.currency,
          context,
          ...(targetSaleId ? { targetSaleId } : {}),
        });
        return;
      }
      await addCatalogItem(item, undefined, context, targetSaleId);
    } catch (error) {
      command.reportError(error);
    }
  };

  const confirmItemConfiguration = async (configuration: ItemConfiguration) => {
    if (!itemConfigurator) return;
    const { item, context, targetSaleId, variants, editLineId } = itemConfigurator;
    const catalogVariant =
      variants.find((variant) => variant.id === configuration.catalogVariantId) ?? null;
    setItemConfigurator(null);
    try {
      // A line of the persisted OPEN Sale is edited through Runtime, never with Web-side state.
      const persistedLine = editLineId
        ? saleWorkspace.sale?.lines.find(
            (line) => line.id === editLineId && line.removedAt === null,
          )
        : undefined;
      if (persistedLine) {
        saleWorkspace.replaceSaleLine(persistedLine, {
          catalogItemId: item.id,
          catalogVariantId: configuration.catalogVariantId,
          quantity: configuration.quantity,
          additionalComponents: configuration.additionalComponents,
          ...(configuration.unitAdditions ? { unitAdditions: configuration.unitAdditions } : {}),
          soldByEmployeeId: configuration.soldBy?.employeeId ?? null,
        });
        return;
      }
      if (editLineId && selectedLocationId) {
        const resolvedPrice = await fetchResolvedPrice(queryClient, transactionAdapter, {
          catalogItemId: item.id,
          ...(configuration.catalogVariantId
            ? { catalogVariantId: configuration.catalogVariantId }
            : {}),
          sellingLocationId: selectedLocationId,
          currency: runtime.currency,
        });
        saleWorkspace.replaceDraftLine(editLineId, {
          catalogItem: item,
          catalogVariant,
          resolvedPrice,
          quantity: configuration.quantity,
          additionalComponents: configuration.additionalComponents,
          ...(configuration.unitAdditions ? { unitAdditions: configuration.unitAdditions } : {}),
          soldBy: configuration.soldBy ?? null,
        });
        return;
      }
      await addCatalogItem(
        item,
        configuration.catalogVariantId ?? undefined,
        context,
        targetSaleId,
        catalogVariant,
        {
          quantity: configuration.quantity,
          additionalComponents: configuration.additionalComponents,
          ...(configuration.unitAdditions ? { unitAdditions: configuration.unitAdditions } : {}),
          ...(configuration.soldBy ? { soldBy: configuration.soldBy } : {}),
        },
      );
    } catch (error) {
      command.reportError(error);
    }
  };

  /** Reopens a local cart line in the configurator, prefilled with what the operator chose. */
  const editCartLine = async (lineId: string, options: { addUnit?: boolean } = {}) => {
    // What is being edited: a local draft line, or a line of the persisted OPEN Sale.
    const draftLine = saleWorkspace.getDraftLine(lineId);
    const persistedLine = draftLine
      ? undefined
      : saleWorkspace.sale?.lines.find((entry) => entry.id === lineId && entry.removedAt === null);
    const item =
      draftLine?.catalogItem ??
      (persistedLine ? catalog.findItem(persistedLine.catalogItemId) : null);
    if (!item) {
      if (persistedLine)
        command.reportError(new Error(copy('This item is no longer available for editing.')));
      return;
    }
    const source = draftLine
      ? {
          catalogVariantId: draftLine.catalogVariantId ?? null,
          quantity: draftLine.quantity,
          additionalComponents: [...(draftLine.additionalComponents ?? [])],
          unitAdditions: draftLine.unitAdditions,
          soldBy: draftLine.soldBy ?? null,
        }
      : { ...saleLineConfiguration(persistedLine!), unitAdditions: undefined };
    const whole = Number(source.quantity);
    const perUnit: (readonly CartDraftAdditionalItem[])[] | undefined = source.unitAdditions
      ? [...source.unitAdditions]
      : Number.isInteger(whole) && whole >= 1 && whole <= MAX_CONFIGURATION_UNITS
        ? Array.from({ length: whole }, () => source.additionalComponents)
        : undefined;
    // "+" on a line that carries additions opens the editor with one more, still empty, unit.
    const grown = options.addUnit && perUnit ? [...perUnit, []] : perUnit;
    await selectItem(item, 'CART', {
      lineId,
      initial: {
        catalogVariantId: source.catalogVariantId,
        quantity: grown ? String(grown.length) : source.quantity,
        additionalComponents: [...source.additionalComponents],
        ...(source.soldBy ? { soldBy: source.soldBy } : {}),
        ...(grown && new Set(grown.map((entry) => additionSignature(entry))).size > 1
          ? { unitAdditions: grown.map((entry) => [...entry]) }
          : {}),
      },
    });
  };

  const loadComponentCandidates = (q: string) => {
    if (!selectedLocationId || !transactionAdapter.getComponentCandidates)
      return Promise.resolve({ items: [] });
    return transactionAdapter.getComponentCandidates({
      sellingLocationId: selectedLocationId,
      currency: runtime.currency,
      ...(q ? { q } : {}),
    });
  };

  const selectVariant = async (catalogVariantId: string | null) => {
    if (!variantPicker) return;
    const item = variantPicker.item;
    const context = variantPicker.context ?? 'CART';
    const targetSaleId = variantPicker.targetSaleId;
    const catalogVariant =
      variantPicker.variants.find((variant) => variant.id === catalogVariantId) ?? null;
    setVariantPicker(null);
    try {
      await addCatalogItem(
        item,
        catalogVariantId ?? undefined,
        context,
        targetSaleId,
        catalogVariant,
      );
    } catch (error) {
      command.reportError(error);
    }
  };

  /**
   * A Sale that already received money but is not settled stays in the queue as awaiting
   * settlement, so leaving it is safe: its payments stay on it and it is resumed from the queue.
   */
  const isAwaitingSettlement = awaitsSettlement(saleWorkspace.sale);

  /** `deferred`: the cashier already chose to continue this payment later, so no confirmation. */
  const newSale = ({ deferred = false }: { deferred?: boolean } = {}) => {
    if (saleWorkspace.sale?.status === 'OPEN' && !deferred) {
      const confirmed = window.confirm(
        copy(
          isAwaitingSettlement
            ? 'Start a new transaction? This transaction stays in the queue as awaiting settlement.'
            : 'Start a new transaction? The current transaction will remain open.',
        ),
      );
      if (!confirmed) return false;
    }
    navigate('/sell');
    closeQueueContext();
    saleWorkspace.clearDraft();
    return true;
  };

  /** Makes a Sale awaiting settlement the active transaction again, exactly as it was left. */
  const resumeSale = (saleId: string) => {
    if (saleWorkspace.sale?.id === saleId) return true;
    // An unsaved cart would be lost; an OPEN Sale would stay open but leave the screen.
    if (saleWorkspace.cart.isLocalDraft) {
      if (
        !window.confirm(copy('Continue that payment? The items in the current cart are removed.'))
      )
        return false;
    } else if (saleWorkspace.sale?.status === 'OPEN' && !isAwaitingSettlement) {
      if (!window.confirm(copy('Continue that payment? The current transaction will remain open.')))
        return false;
    }
    closeQueueContext();
    saleWorkspace.clearDraft();
    navigate(`/sell/${saleId}`);
    return true;
  };

  const clearProcessedDraft = () => {
    if (queueContextSale) {
      closeQueueContext();
      return;
    }
    navigate('/sell');
    setCompletionOpen(false);
    setLineTaskId(null);
    command.clearAttention();
    saleWorkspace.clearDraft();
  };

  const hydrateQueuedSale = async (saleId: string) => {
    setCompletionOpen(false);
    setLineTaskId(null);
    command.clearAttention();
    try {
      return await loadQueueContext(saleId);
    } catch (error) {
      command.reportError(error);
      throw new Error(copy('The latest transaction could not be loaded.'), { cause: error });
    }
  };

  const hydrateQueuedPayment = async (saleId: string) => {
    const hydrated = await hydrateQueuedSale(saleId);
    const current =
      hydrated.status === 'OPEN' ? await refreshPromotionEligibility(hydrated) : hydrated;
    const readiness = createSaleWorkspaceViewModel(
      current,
      effectiveConnectivity,
      'CLEAN',
      runtime.locale,
    );
    if (readiness.paymentMutation.state !== 'AVAILABLE') {
      throw new Error(copy('The latest transaction cannot accept another payment.'));
    }
    return { sale: current, availableToPay: readiness.availableToPay };
  };

  const cachedCardDisplayPrice = (itemId: string) =>
    catalog.items.find((candidate) => candidate.id === itemId)?.displayPrice ?? null;

  const cachedCardPrice = (itemId: string): string | null =>
    cachedCardDisplayPrice(itemId)?.amount ?? null;

  const retryLastCommand = () => {
    if (core.canRetryLastCoreCommand) core.retryLastCoreCommand();
    else saleWorkspace.retryLastAdd();
  };

  const openLineTask = (line: SaleLine) => {
    setEmployeeOptionsEnabled(true);
    employeeOptions.refresh();
    setLineTaskId(line.id);
  };

  const changeQuantity = (line: SaleLine, quantity: string) => {
    if (!queueContextSale || queueContextSale.id !== line.saleId) {
      saleWorkspace.changeQuantity(line, quantity);
      return;
    }
    const target = queueContextSale;
    void command
      .runMutation(() =>
        transactionAdapter.setSaleLineQuantity(target.id, line.id, {
          expectedVersion: target.version,
          quantity,
        }),
      )
      .then(cacheQueueContext)
      .catch((error) => command.reportError(error));
  };

  const removeLine = (line: SaleLine) => {
    if (!queueContextSale || queueContextSale.id !== line.saleId) {
      saleWorkspace.removeLine(line);
      return;
    }
    const target = queueContextSale;
    void command
      .runMutation(() => transactionAdapter.removeSaleLine(target.id, line.id, target.version))
      .then(cacheQueueContext)
      .catch((error) => command.reportError(error));
  };

  /** Runtime's read-only impact of an adjustment draft; nothing is saved. */
  const previewOrderAdjustment = (
    saleId: string,
    input: OrderAdjustmentInput,
    signal?: AbortSignal,
  ) => {
    if (!transactionAdapter.previewOrderAdjustment)
      throw new Error(copy('Item correction is not available.'));
    return transactionAdapter.previewOrderAdjustment(saleId, input, signal);
  };

  /**
   * Saves an adjustment draft atomically. Only Runtime's saved Sale replaces the queued one; while
   * the draft is edited, and when saving fails, the queue keeps the persisted Sale.
   */
  const commitOrderAdjustment = async (
    saleId: string,
    input: OrderAdjustmentCommitInput,
    idempotencyKey: string,
  ) => {
    if (!transactionAdapter.commitOrderAdjustment)
      throw new Error(copy('Item correction is not available.'));
    const result = await command.runMutation(() =>
      transactionAdapter.commitOrderAdjustment!(saleId, input, idempotencyKey),
    );
    cacheQueueContext(result.sale);
    return result;
  };

  /**
   * Corrects how received money was recorded. Only Runtime's updated Sale replaces the displayed
   * one; when the correction fails, the persisted Sale stays exactly as it was.
   */
  const correctPayments = async (
    saleId: string,
    input: PaymentCorrectionInput,
    idempotencyKey: string,
  ) => {
    if (!transactionAdapter.correctPayments)
      throw new Error(copy('Payment correction is not available.'));
    const sale = await command.runMutation(() =>
      transactionAdapter.correctPayments!(saleId, input, idempotencyKey),
    );
    cacheQueueContext(sale);
    return sale;
  };

  const transitionQueuedFulfillment = async (
    sale: Sale,
    line: SaleLine,
    status: 'IN_PROGRESS' | 'COMPLETED',
  ) => {
    command.clearNotice();
    try {
      const updated = await command.runMutation(() =>
        transactionAdapter.transitionSaleLineFulfillment(sale.id, line.id, {
          expectedVersion: sale.version,
          status,
        }),
      );
      command.commitSale(updated);
      if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
      return updated;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  const startQueuedFulfillment = async (sale: Sale, preferredLine: SaleLine) => {
    command.clearNotice();
    try {
      let current = (await command.refetchSale(sale.id)) ?? sale;
      const waitingLineIds = current.lines
        .filter(
          (line) =>
            line.removedAt === null &&
            line.fulfillmentBehaviorSnapshot === 'TRACKED' &&
            line.fulfillment?.status === 'WAITING',
        )
        .map((line) => line.id);
      const orderedLineIds = [
        preferredLine.id,
        ...waitingLineIds.filter((lineId) => lineId !== preferredLine.id),
      ].filter((lineId) => waitingLineIds.includes(lineId));
      if (!orderedLineIds.length) {
        throw new Error(copy('No queued work remains to start.'));
      }
      for (const lineId of orderedLineIds) {
        current = await command.runMutation(() =>
          transactionAdapter.transitionSaleLineFulfillment(current.id, lineId, {
            expectedVersion: current.version,
            status: 'IN_PROGRESS',
          }),
        );
      }
      command.commitSale(current);
      if (queueContextSale?.id === current.id) setQueueContextSale(current);
      return current;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  const queueSale = async (sale: Sale) => {
    const updated = await command.runMutation(() =>
      transactionAdapter.queueSale(sale.id, sale.version, `cashier-queue-${crypto.randomUUID()}`),
    );
    command.commitSale(updated);
    return updated;
  };

  const startSaleWork = async (sale: Sale) => {
    const authoritative = await transactionAdapter.getSale(sale.id);
    const updated = await command.runMutation(() =>
      transactionAdapter.startSaleWork(
        authoritative.id,
        authoritative.version,
        `cashier-start-work-${crypto.randomUUID()}`,
      ),
    );
    command.commitSale(updated);
    if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
    return updated;
  };

  const setCurrentPerformers = async (
    line: SaleLine,
    performers: Array<{ employeeId: string; shareRate?: string }>,
  ) => {
    const current = lineTaskSale?.lines.some((entry) => entry.id === line.id)
      ? lineTaskSale
      : saleWorkspace.sale;
    if (!current || current.status !== 'OPEN') return;
    command.clearNotice();
    try {
      const updated = await command.runMutation(() =>
        transactionAdapter.setSaleLinePerformers(current.id, line.id, {
          expectedVersion: current.version,
          performers,
        }),
      );
      command.commitSale(updated);
      if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
      void queryClient.invalidateQueries({
        queryKey: cashierTransactionKeys.contributionPreview(current.id, line.id),
      });
    } catch (error) {
      await command.recoverFailure(error, current.id);
    }
  };

  const setAssignments = (line: SaleLine, employeeIds: string[]) => {
    if (line.itemTypeSnapshot !== 'SERVICE') {
      core.setAssignments(line, employeeIds);
      return;
    }
    const token = Symbol(line.id);
    pendingPerformerIntent.current = { lineId: line.id, token };
    queueMicrotask(() => {
      const pending = pendingPerformerIntent.current;
      if (!pending || pending.lineId !== line.id || pending.token !== token) return;
      pendingPerformerIntent.current = null;
      void setCurrentPerformers(
        line,
        employeeIds.map((employeeId) => ({ employeeId })),
      );
    });
  };

  const setContributions = (
    line: SaleLine,
    contributors: Array<{ employeeId: string; shareRate?: string }>,
  ) => {
    if (line.itemTypeSnapshot !== 'SERVICE') {
      core.setContributions(line, contributors);
      return;
    }
    pendingPerformerIntent.current = null;
    void setCurrentPerformers(line, contributors);
  };

  /**
   * Persists who performs each unit of the given service lines and their share
   * of it. Lines are saved one after another on the latest Sale version.
   */
  const setQueuedWorkUnits = async (sale: Sale, plans: readonly ServiceLineWorkPlan[]) => {
    command.clearNotice();
    try {
      if (!transactionAdapter.setSaleLineWorkUnits)
        throw new Error(copy('Work units are not available for this transaction.'));
      let current = await transactionAdapter.getSale(sale.id);
      for (const plan of plans) {
        const liveLine = current.lines.find(
          (candidate) => candidate.id === plan.lineId && candidate.removedAt === null,
        );
        if (!liveLine) throw new Error(copy('The service line is no longer available.'));
        const base = current;
        current = await command.runMutation(() =>
          transactionAdapter.setSaleLineWorkUnits!(base.id, liveLine.id, {
            expectedVersion: base.version,
            units: plan.units.map((performers) => ({ performers })),
          }),
        );
        command.commitSale(current);
      }
      if (queueContextSale?.id === current.id) setQueueContextSale(current);
      return current;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  /** Decides who performs one selected addition of a queued Service line, on the latest Sale. */
  const setQueuedAdditionPerformers = async (
    sale: Sale,
    lineId: string,
    componentId: string,
    input: AdditionPerformersDecision,
  ) => {
    command.clearNotice();
    try {
      if (!transactionAdapter.setSaleLineComponentPerformers)
        throw new Error(copy('Performers are not available for this transaction.'));
      const base = await transactionAdapter.getSale(sale.id);
      const current = await command.runMutation(() =>
        transactionAdapter.setSaleLineComponentPerformers!(base.id, lineId, componentId, {
          ...input,
          expectedVersion: base.version,
        }),
      );
      command.commitSale(current);
      if (queueContextSale?.id === current.id) setQueueContextSale(current);
      return current;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  /**
   * Completes an exactly settled all-INSTANT Sale straight from checkout: the same authoritative
   * finalize command, with no queue, no work state and no fake fulfillment. Sales with tracked
   * work never take this path.
   */
  const finalizeInstantSale = async (sale: Sale) => {
    command.clearNotice();
    try {
      const current = (await command.refetchSale(sale.id)) ?? sale;
      if (hasTrackedWork(current))
        throw new Error(copy('This transaction has work to complete before it can be finished.'));
      const updated = await command.runMutation(() =>
        transactionAdapter.finalizeSale(
          current.id,
          current.version,
          `cashier-finalize-${crypto.randomUUID()}`,
        ),
      );
      command.commitSale(updated);
      return updated;
    } catch (error) {
      if (isApiErrorCode(error, 'SALE_NOT_SETTLED')) await command.recoverFailure(error, sale.id);
      else command.reportError(error);
      throw error;
    }
  };

  const finalizeQueuedSale = async (sale: Sale) => {
    command.clearNotice();
    try {
      let current = (await command.refetchSale(sale.id)) ?? sale;
      const trackedLines = current.lines.filter(
        (line) => line.removedAt === null && line.fulfillmentBehaviorSnapshot === 'TRACKED',
      );
      // A corrected replacement is worked on its retired historical source line; never a second record.
      const workLines = trackedLines.map(
        (line) =>
          (line.workLineage
            ? current.lines.find((candidate) => candidate.id === line.workLineage!.sourceLineId)
            : null) ?? line,
      );
      if (workLines.some((line) => line.fulfillment?.status === 'WAITING')) {
        throw new Error(copy('Start all work before completing the transaction.'));
      }
      if (workLines.some((line) => !line.fulfillment || line.fulfillment.status === 'CANCELED')) {
        throw new Error(copy('Canceled work cannot be completed as an active transaction.'));
      }
      for (const trackedLine of workLines) {
        const liveLine = current.lines.find((line) => line.id === trackedLine.id);
        if (liveLine?.fulfillment?.status !== 'IN_PROGRESS') continue;
        current = await command.runMutation(() =>
          transactionAdapter.transitionSaleLineFulfillment(current.id, liveLine.id, {
            expectedVersion: current.version,
            status: 'COMPLETED',
          }),
        );
      }
      const updated = await command.runMutation(() =>
        transactionAdapter.finalizeSale(
          current.id,
          current.version,
          `cashier-finalize-${crypto.randomUUID()}`,
        ),
      );
      command.commitSale(updated);
      if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
      return updated;
    } catch (error) {
      if (isApiErrorCode(error, 'SALE_NOT_SETTLED')) await command.recoverFailure(error, sale.id);
      else command.reportError(error);
      throw error;
    }
  };

  const createQueuedPayment = async (
    targetSale: Sale,
    method: PaymentMethod,
    appliedAmount: string,
    tenderedAmount?: string,
    providerReference?: string,
    paymentRouteId?: string,
  ) => {
    command.clearNotice();
    try {
      const authoritative = await transactionAdapter.getSale(targetSale.id);
      if (authoritative.payments.some((payment) => payment.status === 'PENDING'))
        throw new Error(
          copy('A payment is still pending. Wait for it to settle before trying again.'),
        );
      const updated = await command.runMutation(() =>
        transactionAdapter.createSalePayment(
          authoritative.id,
          {
            expectedVersion: authoritative.version,
            method,
            ...(paymentRouteId ? { paymentRouteId } : {}),
            appliedAmount,
            ...(tenderedAmount ? { tenderedAmount } : {}),
            ...(providerReference ? { providerReference } : {}),
          },
          `cashier-payment-${crypto.randomUUID()}`,
        ),
      );
      cacheQueueContext(updated);
      return updated;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  const transitionQueuedPayment = async (
    targetSale: Sale,
    payment: Payment,
    status: Exclude<PaymentStatus, 'PENDING'>,
  ) => {
    command.clearNotice();
    try {
      const authoritative = await transactionAdapter.getSale(targetSale.id);
      const livePayment = authoritative.payments.find((candidate) => candidate.id === payment.id);
      if (!livePayment || livePayment.status !== 'PENDING')
        throw new Error(copy('The pending payment is no longer available.'));
      const updated = await command.runMutation(() =>
        transactionAdapter.transitionSalePayment(authoritative.id, livePayment.id, {
          expectedVersion: authoritative.version,
          status,
        }),
      );
      cacheQueueContext(updated);
      return updated;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  const createPayment = (
    method: PaymentMethod,
    appliedAmount: string,
    tenderedAmount?: string,
    providerReference?: string,
    paymentRouteId?: string,
  ) => core.createPayment(method, appliedAmount, tenderedAmount, providerReference, paymentRouteId);

  const voidQueuedSale = async (
    targetSale: Sale,
    refundDisbursement?: RefundDisbursementInput,
    moneyReturned?: boolean,
  ) => {
    command.clearNotice();
    try {
      const authoritative = await transactionAdapter.getSale(targetSale.id);
      const updated = await command.runMutation(() =>
        transactionAdapter.voidSale(
          authoritative.id,
          authoritative.version,
          `cashier-void-${crypto.randomUUID()}`,
          refundDisbursement,
          moneyReturned,
        ),
      );
      cacheQueueContext(updated);
      return updated;
    } catch (error) {
      command.reportError(error);
      throw error;
    }
  };

  return {
    locale: runtime.locale,
    currency: runtime.currency,
    items: catalog.items,
    activeItems: catalog.activeItems,
    categories: catalog.categories,
    employees: employeeOptions.employees,
    paymentRoutes: (paymentRoutesQuery.data?.items ?? []).filter(
      (route) => route.status === 'ACTIVE',
    ),
    refreshPaymentRoutes,
    refreshPromotionEligibility,
    settlementRecovery: command.settlementRecovery,
    updateRepricedTotal,
    selectedLocationId: selectedLocationId ?? '',
    search: catalog.search,
    itemType: catalog.itemType,
    notice:
      command.notice ??
      (saleWorkspace.saleQueryError
        ? cashierTransactionErrorMessage(saleWorkspace.saleQueryError, runtime.locale)
        : catalog.error
          ? cashierTransactionErrorMessage(catalog.error, runtime.locale)
          : null),
    variantPicker,
    itemConfigurator,
    lineTask,
    lineTaskSale,
    lineTaskViewModel: createSaleWorkspaceViewModel(
      lineTaskSale,
      effectiveConnectivity,
      saleWorkspace.viewModel.synchronization,
      runtime.locale,
    ),
    updateLineTaskSale: (updated: Sale) => {
      command.commitSale(updated);
      if (queueContextSale?.id === updated.id) setQueueContextSale(updated);
    },
    contributionPreview: contributionPreviewQuery.data ?? null,
    isContributionPreviewLoading: contributionPreviewQuery.isLoading,
    isCompletionOpen,
    /**
     * The workspace's own Sale (cart, checkout and its payment): one authority for every amount
     * the checkout shows and every payment it records. A queued Sale opened from the queue is
     * never part of it; that Sale is `queueContextSale`, read only by the queue's own dialogs.
     */
    viewModel: saleWorkspace.viewModel,
    /** The queued Sale a queue dialog (payment, adjustment, detail) is working on, if any. */
    queueContextSale,
    isLoadingCatalog: catalog.isLoading,
    isLoadingEmployees: employeeOptions.isLoading,
    isLoadingPaymentRoutes: paymentRoutesQuery.isLoading,
    isLoadingSale: saleWorkspace.isLoading,
    isCoreMutating: core.isPending || queueLineCore.isPending || command.isMutating,
    canRetryLastCommand: core.canRetryLastCoreCommand || saleWorkspace.canRetryLastAdd,
    setSearch: catalog.setSearch,
    setItemType: catalog.setItemType,
    selectItem,
    selectVariant,
    cachedCardDisplayPrice,
    cachedCardPrice,
    requestEmployeeOptions: () => {
      setEmployeeOptionsEnabled(true);
      employeeOptions.refresh();
    },
    closeVariantPicker: () => setVariantPicker(null),
    closeItemConfigurator: () => setItemConfigurator(null),
    confirmItemConfiguration,
    loadConfiguratorState: buildConfiguratorState,
    editCartLine,
    loadComponentCandidates,
    changeQuantity,
    removeLine,
    previewOrderAdjustment,
    commitOrderAdjustment,
    correctPayments,
    changeDraftQuantity: saleWorkspace.changeDraftQuantity,
    removeDraftLine: saleWorkspace.removeDraftLine,
    commitDraft: saleWorkspace.commitDraft,
    customer: saleWorkspace.customer,
    isCustomerPending: saleWorkspace.isCustomerPending,
    isLoyaltyRedemptionPending: saleWorkspace.isLoyaltyRedemptionPending,
    applyLoyaltyRedemption: saleWorkspace.applyLoyaltyRedemption,
    removeLoyaltyRedemption: saleWorkspace.removeLoyaltyRedemption,
    changeCustomer: saleWorkspace.changeCustomer,
    cart: saleWorkspace.cart,
    openLineTask,
    closeLineTask: () => setLineTaskId(null),
    setPriceOverride: lineCore.setPriceOverride,
    clearPriceOverride: lineCore.clearPriceOverride,
    setLineDiscount: lineCore.setLineDiscount,
    clearLineDiscount: lineCore.clearLineDiscount,
    setAssignments,
    setContributions,
    transitionFulfillment: lineCore.transitionFulfillment,
    startQueuedFulfillment,
    queueSale,
    startSaleWork,
    transitionQueuedFulfillment,
    setQueuedWorkUnits,
    setQueuedAdditionPerformers,
    finalizeQueuedSale,
    createQueuedPayment,
    transitionQueuedPayment,
    openCompletion: () => setCompletionOpen(true),
    closeCompletion: () => setCompletionOpen(false),
    setOrderDiscount: core.setOrderDiscount,
    clearOrderDiscount: core.clearOrderDiscount,
    createPayment,
    transitionPayment: core.transitionPayment,
    finalizeSale: core.finalizeSale,
    voidSale: core.voidSale,
    voidQueuedSale,
    newSale,
    resumeSale,
    isAwaitingSettlement,
    finalizeInstantSale,
    clearProcessedDraft,
    openQueueContext,
    closeQueueContext,
    hydrateQueuedSale,
    hydrateQueuedPayment,
    acknowledgeLatestState: command.acknowledgeLatestState,
    retryLastCommand,
  };
}
