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
  it('explains that waiting for price does not increase stock before posting', () => {
    const note =
      inventoryCopy['Stock increases only after the price is entered and the document is posted.'];
    expect(note?.id).toContain('melengkapi harga dan memposting dokumen');
    expect(note?.en).toContain('the document is posted');
    const pricing =
      inventoryCopy[
        'Fill in the price from the supplier note, then post. Stock increases when you post.'
      ];
    expect(pricing?.id).toContain('setelah dokumen berhasil diposting');
    expect(pricing?.en).toContain('only after successful posting');
    expect(inventoryCopy['Total of filled rows {total}']?.id).toBe('Total baris terisi {total}');
  });
  it('distinguishes posting from saving a draft for both document types', () => {
    expect(inventoryCopy['Post opening balance']?.id).toBe('Posting stok awal');
    expect(inventoryCopy['Post receipt']?.id).toBe('Posting barang masuk');
    expect(inventoryCopy['Opening balance posted.']?.id).toContain('berhasil diposting');
    expect(inventoryCopy['Receipt posted.']?.id).toContain('berhasil diposting');
  });
  it('preserves the approved stock status labels', () => {
    expect(inventoryCopy['In stock']?.id).toBe('Tersedia');
    expect(inventoryCopy['Low stock']?.id).toBe('Stok menipis');
    expect(inventoryCopy['Out of stock']?.id).toBe('Habis');
  });
});
