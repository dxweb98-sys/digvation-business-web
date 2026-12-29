import { describe, expect, it } from 'vitest';

import { businessCopy } from '../../features/business/localization/business-copy';
import { catalogCopy } from '../../features/catalog/localization/catalog-copy';
import { catalogItemStatusHint } from '../../features/catalog/item-editor/model/catalog-item-status-hint';
import { sellingModelCopy } from '../../features/catalog/model/catalog-selling';
import { expensesCopy } from '../../features/expenses/localization/expenses-copy';
import { inventoryCopy } from '../../features/inventory/localization/inventory-copy';
import { financialAccountsCopy } from '../../features/financial-accounts/localization/financial-accounts-copy';
import { reportingCopy } from '../../features/reporting/localization/reporting-copy';
import { transactionHistoryCopy } from '../../features/transaction-history/localization/transaction-history-copy';
import { validateCommissionAmount } from '../../modules/commission/product-commission-model';
import { validateDraft } from '../../modules/loyalty/loyalty-configuration-model';
import { workforceCopy } from '../../modules/workforce/workforce-localization';
import { backofficeCopy } from './backoffice-localization-copy';

type Dictionary = Record<string, { id: string; en: string }>;

/**
 * A `copy('…')` key that is missing from the dictionary its lookup reads falls back to the key,
 * which shows English text in the Indonesian UI. Feature hooks read their own dictionary first,
 * then the global one; the base `useBackofficeLocalization().copy` reads only the global one.
 */
const featureScopes: Array<{ folder: string; hook: string; dictionary: Dictionary }> = [
  { folder: 'features/business/', hook: 'useBusinessLocalization', dictionary: businessCopy },
  { folder: 'features/catalog/', hook: 'useCatalogLocalization', dictionary: catalogCopy },
  { folder: 'features/expenses/', hook: 'useExpensesLocalization', dictionary: expensesCopy },
  {
    folder: 'features/financial-accounts/',
    hook: 'useFinancialAccountsLocalization',
    dictionary: financialAccountsCopy,
  },
  { folder: 'features/inventory/', hook: 'useInventoryLocalization', dictionary: inventoryCopy },
  { folder: 'features/reporting/', hook: 'useReportingLocalization', dictionary: reportingCopy },
  {
    folder: 'features/transaction-history/',
    hook: 'useTransactionHistoryLocalization',
    dictionary: transactionHistoryCopy,
  },
  { folder: 'modules/workforce/', hook: 'useWorkforceLocalization', dictionary: workforceCopy },
];

const sources = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const copyCall = /\bcopy\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1\s*[,)]/g;

function dictionariesFor(path: string, source: string): Dictionary[] {
  const scope = featureScopes.find((candidate) => path.includes(candidate.folder));
  if (!scope) return [backofficeCopy];
  // A file in a feature folder that only uses the base hook never reads the feature dictionary.
  const usesBaseOnly = /\buseBackofficeLocalization\b/.test(source) && !source.includes(scope.hook);
  // A file can also read another feature's dictionary by using that feature's hook.
  const borrowed = featureScopes
    .filter((other) => other !== scope && source.includes(other.hook))
    .map((other) => other.dictionary);
  return usesBaseOnly
    ? [...borrowed, backofficeCopy]
    : [scope.dictionary, ...borrowed, backofficeCopy];
}

function missingCopyKeys() {
  const missing: string[] = [];
  for (const [path, source] of Object.entries(sources)) {
    if (/\/localization\/[^/]*copy\.ts$/.test(path)) continue;
    // Promotions use a typed key lookup; TypeScript already rejects an unknown key there.
    if (path.includes('modules/promotions/')) continue;
    const dictionaries = dictionariesFor(path, source);
    for (const match of source.matchAll(copyCall)) {
      const key = match[2]!.replace(/\\(['"\\])/g, '$1');
      if (dictionaries.some((dictionary) => dictionary[key])) continue;
      const line = source.slice(0, match.index).split('\n').length;
      missing.push(`${path.replace('../../', '')}:${line} ${key}`);
    }
  }
  return missing;
}

describe('Backoffice localization keys', () => {
  it('scans the Backoffice sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
  });

  it('defines every literal copy() key in the dictionary its lookup reads', () => {
    expect(missingCopyKeys().join('\n')).toBe('');
  });

  it('defines the Catalog selling model copy', () => {
    const keys = Object.values(sellingModelCopy).flatMap((entry) => [
      entry.label,
      entry.description,
    ]);
    expect(keys.filter((key) => !catalogCopy[key] && !backofficeCopy[key])).toEqual([]);
  });

  it('defines every Catalog item status hint', () => {
    const hints = (['DRAFT', 'ACTIVE', 'INACTIVE'] as const).flatMap((lifecycle) =>
      (['PRODUCT', 'SERVICE'] as const).flatMap((type) =>
        [true, false].flatMap((directlySellable) =>
          [true, false].map((canSellProducts) =>
            catalogItemStatusHint({ lifecycle, type, directlySellable, canSellProducts }),
          ),
        ),
      ),
    );
    expect([...new Set(hints)].filter((key) => !catalogCopy[key])).toEqual([]);
  });

  it('defines the loyalty and commission validation messages', () => {
    const messages = [
      ...Object.values(
        validateDraft({
          pointValue: '',
          earningMode: 'TRANSACTION_TOTAL',
          behavior: 'FIXED',
          pointsPerUnit: 'x',
          amountPerStep: '0',
          pointsPerStep: '0',
          earnWhileRedeeming: false,
        }),
      ),
      ...Object.values(
        validateDraft({
          pointValue: '1',
          earningMode: 'PER_ITEM',
          behavior: 'FIXED',
          pointsPerUnit: 'x',
          amountPerStep: '',
          pointsPerStep: '',
          earnWhileRedeeming: false,
        }),
      ),
      validateCommissionAmount(''),
      validateCommissionAmount('0'),
    ].filter((message): message is string => Boolean(message));
    expect(messages.length).toBeGreaterThanOrEqual(6);
    expect(messages.filter((message) => !backofficeCopy[message])).toEqual([]);
  });

  it('keeps an Indonesian and an English text for every global entry', () => {
    const incomplete = Object.entries(backofficeCopy)
      .filter(([, entry]) => !entry.id.trim() || !entry.en.trim())
      .map(([key]) => key);
    expect(incomplete).toEqual([]);
  });
});
