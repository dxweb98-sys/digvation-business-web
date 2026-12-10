import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import {
  copyDraftOnto,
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
        .filter((key) => edits[key] !== undefined && isDraftDirty(edits[key])),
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

  /** Saves every changed draft, one target at a time. Stops at the first failure. */
  const saveAll = useCallback(async () => {
    const saved: string[] = [];
    try {
      for (const key of dirtyKeys) {
        const target = targets.find((candidate) => candidate.key === key)!;
        await saveStockProfileDraft(
          api,
          { catalogItemId: itemId!, catalogVariantId: target.variantId },
          edits[key]!,
        );
        saved.push(key);
      }
    } finally {
      if (saved.length) await refresh(saved);
    }
  }, [api, dirtyKeys, edits, itemId, refresh, targets]);

  /** Copies one target's saved settings to other targets with the existing endpoints. */
  const copyTo = useCallback(
    async (sourceKey: string, targetKeys: readonly string[]) => {
      const source = savedByTarget.get(sourceKey);
      if (!source) return 0;
      const done: string[] = [];
      try {
        for (const key of targetKeys) {
          const target = targets.find((candidate) => candidate.key === key)!;
          const saved = savedByTarget.get(key);
          await saveStockProfileDraft(
            api,
            { catalogItemId: itemId!, catalogVariantId: target.variantId },
            copyDraftOnto(source, saved ? draftFromProfile(saved) : null),
          );
          done.push(key);
        }
      } finally {
        await refresh(done.length ? done : []);
      }
      return done.length;
    },
    [api, itemId, refresh, savedByTarget, targets],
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
    copyTo,
    refresh,
  };
}

export type ItemStockProfiles = ReturnType<typeof useItemStockProfiles>;
