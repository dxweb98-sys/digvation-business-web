import { describe, expect, it } from 'vitest';
import { inventoryCopy } from './inventory-copy';

describe('Inventory localization', () => {
  it('provides both languages and preserves parameters', () => {
    for (const [key, translations] of Object.entries(inventoryCopy)) {
      expect(translations.id, key).toBeTruthy();
      expect(translations.en, key).toBeTruthy();
      const params = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
      expect(params(translations.id), key).toEqual(params(translations.en));
    }
  });
  it('preserves the approved stock status labels', () => {
    expect(inventoryCopy['In stock']?.id).toBe('Tersedia');
    expect(inventoryCopy['Low stock']?.id).toBe('Stok menipis');
    expect(inventoryCopy['Out of stock']?.id).toBe('Habis');
  });
});
