import { createContext, useContext, type ReactNode } from 'react';
import { copy } from '../copy.mjs';

export type Lang = 'id' | 'en';

export interface BoardContext {
  lang: Lang;
  /** The viewer holds `inventory:read-cost`; without it no cost or value appears anywhere. */
  cost: boolean;
  /** Screen state the board renders. */
  state: 'default' | 'empty' | 'loading' | 'error';
}

const Ctx = createContext<BoardContext>({ lang: 'id', cost: true, state: 'default' });

export function BoardProvider({ value, children }: { value: BoardContext; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBoard() {
  return useContext(Ctx);
}

const missing = new Set<string>();

/** Every user-facing text goes through the copy table; a missing key is a board defect. */
export function useT() {
  const { lang } = useBoard();
  return (key: string, params?: Record<string, string | number>) => {
    const entry = (copy as Record<string, { id: string; en: string }>)[key];
    if (!entry) {
      if (!missing.has(key)) {
        missing.add(key);
        console.error(`COPY_KEY_MISSING: ${key}`);
      }
      return `⟦${key}⟧`;
    }
    let text = entry[lang];
    if (params)
      for (const [name, value] of Object.entries(params))
        text = text.replaceAll(`{${name}}`, String(value));
    return text;
  };
}

const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Rupiah as the apps format it (`Rp 150.000`). */
export function rp(amount: number) {
  return idr.format(amount);
}

/** Quantity with up to four decimals, Indonesian grouping (`1.250`, `0,5`). */
export function qty(value: number, lang: Lang = 'id') {
  return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US', {
    maximumFractionDigits: 4,
  }).format(value);
}

export function useQty() {
  const { lang } = useBoard();
  return (value: number) => qty(value, lang);
}
