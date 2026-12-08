import { describe, expect, it } from 'vitest';

import { customerCopy } from '../../features/customers/customer-copy';
import { operationalBaseCopy } from './operational-localization-base';
import { operationalMemberCopy } from './operational-member-copy';
import { operationalPosCopy } from './operational-pos-copy';

/**
 * A lookup key missing from the dictionary it reads falls back to the key itself, which shows
 * English text in the Indonesian UI. `copy()` and `operationalCopy()` read the global
 * dictionaries; a component `text()` reads its own `localCopy` first, then the global ones.
 */
const sources = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const globalCall = /\b(?:copy|operationalCopy)\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1\s*[,)]/g;
const localCall = /\btext\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1\s*[,)]/g;
const localKey = /^ {2}(?:'((?:[^'\\]|\\.)*)'|([A-Za-z_]\w*)):/gm;

function unescape(value: string) {
  return value.replace(/\\(['"\\])/g, '$1');
}

function inGlobal(key: string) {
  return Boolean(
    operationalBaseCopy[key] ??
    operationalPosCopy(key, 'id-ID') ??
    operationalMemberCopy(key, 'id-ID'),
  );
}

function localKeys(source: string) {
  const start = source.indexOf('const localCopy');
  if (start < 0) return new Set<string>();
  const block = source.slice(start, source.indexOf('\n};', start));
  return new Set([...block.matchAll(localKey)].map((m) => unescape(m[1] ?? m[2]!)));
}

function missingKeys() {
  const missing: string[] = [];
  for (const [path, source] of Object.entries(sources)) {
    if (path.includes('/localization/')) continue;
    const local = localKeys(source);
    // The Customers page reads its own dictionary before the global ones.
    const feature = path.includes('features/customers/') ? customerCopy : {};
    const report = (match: RegExpMatchArray, known: boolean) => {
      if (known) return;
      const line = source.slice(0, match.index).split('\n').length;
      missing.push(`${path.replace('../../', '')}:${line} ${unescape(match[2]!)}`);
    };
    for (const match of source.matchAll(globalCall)) {
      const key = unescape(match[2]!);
      report(match, key in feature || inGlobal(key));
    }
    if (!local.size) continue;
    for (const match of source.matchAll(localCall)) {
      const key = unescape(match[2]!);
      report(match, local.has(key) || inGlobal(key));
    }
  }
  return missing;
}

describe('Operational localization keys', () => {
  it('scans the Operational sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });

  it('defines every literal lookup key in the dictionary it reads', () => {
    expect(missingKeys().join('\n')).toBe('');
  });

  it('keeps an Indonesian and an English text for every base entry', () => {
    const incomplete = Object.entries(operationalBaseCopy)
      .filter(([, entry]) => !entry['id-ID'].trim() || !entry['en-US'].trim())
      .map(([key]) => key);
    expect(incomplete).toEqual([]);
  });
});
