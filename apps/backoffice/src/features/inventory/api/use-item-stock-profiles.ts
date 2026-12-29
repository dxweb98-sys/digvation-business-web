import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';

import {
  copyDraft,
  copyDraftOnto,
  reconcileDraft,
  draftFromProfile,
  draftHasIssues,
  isDraftDirty,
  newStockProfileDraft,
  saveStockProfileDraft,
  type StockProfileDraft,
} from '../model/stock-profile-draft';
import type { InventoryApi, StockProfile } from './inventory-api';

/** One stock profile target: the item itself (no variants) or one of its variants. */
export interface StockTarget {
  key: string;
  variantId: string | null;
  name: string;
}

export const ITEM_TARGET_KEY = 'item';

/** How far one target's settings got in a save that could not finish. */
export type StockSaveState = 'saving' | 'saved' | 'failed' | 'pending';

/** Runtime holds settings this editor did not write; they are shown instead of overwritten. */
export class StockChangedElsewhere extends Error {
  constructor() {
    super('STOCK_SETTINGS_CHANGED');
  }
}

export const inventoryKeys = {
  settings: ['inventory', 'settings'] as const,
  itemProfiles: (itemId: string) => ['inventory', 'stock-profiles', itemId] as const,
};

function targetKeyOf(profile: StockProfile): string {
  return profile.catalogVariantId ?? ITEM_TARGET_KEY;
}

/**
 * Stock profiles of one Catalog item and the editor drafts per target. Drafts live for the
 * dialog's lifetime so switching tabs or variants never loses an edit; a saved profile
 * replaces its draft.
 */
export function useItemStockProfiles({
  api,
  itemId,
  targets,
  enabled,
}: {
  api: InventoryApi;
  itemId: string | null;
  targets: readonly StockTarget[];
  enabled: boolean;
}) {
  const queryClient = useQueryClient();
  const profiles = useQuery({
    queryKey: inventoryKeys.itemProfiles(itemId ?? ''),
    queryFn: () => api.listItemProfiles(itemId!),
    enabled: enabled && Boolean(itemId),
  });
  const [edits, setEdits] = useState<Record<string, StockProfileDraft>>({});
  const [states, setStates] = useState<Record<string, StockSaveState>>({});
  // Failed writes stay uncertain while their label shows the progress of a retry.
  const uncertain = useRef(new Set<string>());

  const savedByTarget = useMemo(() => {
    const map = new Map<string, StockProfile>();
    for (const profile of profiles.data ?? []) map.set(targetKeyOf(profile), profile);
    return map;
  }, [profiles.data]);

  const draftOf = useCallback(
    (key: string): StockProfileDraft | null => {
      const edited = edits[key];
      if (edited) return edited;
      const saved = savedByTarget.get(key);
      return saved ? draftFromProfile(saved) : null;
    },
    [edits, savedByTarget],
  );

  const dirtyKeys = useMemo(
    () =>
      targets
        .map((target) => target.key)
        .filter((key) => {
          const draft = edits[key];
          // Tracking switched on and off again before the first save leaves nothing to create.
          return (
            draft !== undefined &&
            (draft.profile !== null || draft.trackingMethod !== 'NOT_TRACKED') &&
            isDraftDirty(draft)
          );
        }),
    [edits, targets],
  );

  const setDraft = useCallback((key: string, draft: StockProfileDraft) => {
    setEdits((current) => ({ ...current, [key]: draft }));
  }, []);

  const startTracking = useCallback(
    (key: string) => setDraft(key, newStockProfileDraft()),
    [setDraft],
  );

  const refresh = useCallback(
    async (keys: readonly string[]) => {
      setEdits((current) => {
        const next = { ...current };
        for (const key of keys) delete next[key];
        return next;
      });
      if (itemId)
        await queryClient.invalidateQueries({ queryKey: inventoryKeys.itemProfiles(itemId) });
    },
    [itemId, queryClient],
  );

  /**
   * Saves every changed draft, one target at a time, and stops at the first failure.
   * `created` is given while a new Product is being saved: its targets have only just received
   * their Runtime ids, so saved drafts stay in the editor instead of being reloaded by item.
   */
  const saveAll = useCallback(
    async (created?: { itemId: string; targets: readonly StockTarget[] }) => {
      const owner = created?.itemId ?? itemId!;
      const known = created?.targets ?? targets;
      const outstanding = known.filter((target) => {
        const draft = edits[target.key];
        return (
          draft !== undefined &&
          (draft.profile !== null || draft.trackingMethod !== 'NOT_TRACKED') &&
          isDraftDirty(draft)
        );
      });
      const saved: string[] = [];
      if (created) {
        setStates((current) => {
          const next = { ...current };
          for (const target of outstanding) next[target.key] = 'pending';
          return next;
        });
      }
      try {
        for (const target of outstanding) {
          let draft = edits[target.key]!;
          if (created) setStates((current) => ({ ...current, [target.key]: 'saving' }));
          try {
            // A failed request may still have been applied: read before writing again.
            if (uncertain.current.has(target.key)) {
              const persisted = (await api.listItemProfiles(owner)).find(
                (profile) => profile.catalogVariantId === target.variantId,
              );
              const reconciled = reconcileDraft(draft, persisted);
              if (!reconciled) {
                if (persisted) setDraft(target.key, draftFromProfile(persisted));
                throw new StockChangedElsewhere();
              }
              draft = reconciled;
              setDraft(target.key, draft);
            }
            const result = await saveStockProfileDraft(
              api,
              { catalogItemId: owner, catalogVariantId: target.variantId },
              draft,
            );
            if (created) setDraft(target.key, draftFromProfile(result));
            uncertain.current.delete(target.key);
            setStates((current) => ({ ...current, [target.key]: 'saved' }));
            saved.push(target.key);
          } catch (error) {
            uncertain.current.add(target.key);
            setStates((current) => ({ ...current, [target.key]: 'failed' }));
            throw Object.assign(error as object, { stockTargetKey: target.key });
          }
        }
      } finally {
        if (saved.length && !created) await refresh(saved);
      }
    },
    [api, edits, itemId, refresh, setDraft, targets],
  );

  /**
   * Copies one target's settings to other targets. Saved settings are written at once; before
   * the item exists the copy only fills the drafts, which the dialog's Save then writes.
   */
  const copyTo = useCallback(
    async (sourceKey: string, targetKeys: readonly string[]) => {
      if (!itemId || states[sourceKey] !== undefined) {
        const source = draftOf(sourceKey);
        if (!source) return 0;
        for (const key of targetKeys) setDraft(key, copyDraft(source, draftOf(key)));
        return targetKeys.length;
      }
      const source = savedByTarget.get(sourceKey);
      if (!source) return 0;
      const done: string[] = [];
      try {
        for (const key of targetKeys) {
          const target = targets.find((candidate) => candidate.key === key)!;
          const saved = savedByTarget.get(key);
          await saveStockProfileDraft(
            api,
            { catalogItemId: itemId, catalogVariantId: target.variantId },
            copyDraftOnto(source, saved ? draftFromProfile(saved) : null),
          );
          done.push(key);
        }
      } finally {
        await refresh(done.length ? done : []);
      }
      return done.length;
    },
    [api, draftOf, itemId, refresh, savedByTarget, setDraft, states, targets],
  );

  return {
    loading: profiles.isLoading,
    failed: profiles.isError,
    retry: () => void profiles.refetch(),
    saved: savedByTarget,
    draftOf,
    setDraft,
    startTracking,
    dirty: dirtyKeys.length > 0,
    dirtyKeys,
    hasIssues: dirtyKeys.some((key) => draftHasIssues(edits[key]!)),
    saveAll,
    states,
    copyTo,
    refresh,
  };
}

export type ItemStockProfiles = ReturnType<typeof useItemStockProfiles>;
