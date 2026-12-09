import '@digvation/ui/styles.css';
import '../app.css';

import { DLocalizationProvider, DToastProvider } from '@digvation/ui';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BoardProvider, type BoardContext, type Lang } from './i18n';

export type BoardState = BoardContext['state'];

export interface Board {
  id: string;
  group: string;
  /** Review title in Indonesian (viewer chrome, not product copy). */
  title: string;
  /** Components represented and what to look at. */
  note: string;
  states?: BoardState[];
  /** The board changes when `inventory:read-cost` is missing. */
  costAware?: boolean;
  render: () => ReactNode;
}

export interface BoardSet {
  file: string;
  title: string;
  widths: Array<{ label: string; width: number; height: number }>;
  boards: Board[];
}

const stateLabel: Record<BoardState, string> = {
  default: 'Isi',
  empty: 'Kosong',
  loading: 'Memuat',
  error: 'Gagal',
};

/** Board parameters travel in the hash, so the files work from disk and from any static host. */
function params() {
  return new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
}

function Frame({ set }: { set: BoardSet }) {
  const p = params();
  const board = set.boards.find((b) => b.id === p.get('board')) ?? set.boards[0]!;
  const lang = (p.get('lang') as Lang) ?? 'id';
  const ctx: BoardContext = {
    lang,
    cost: p.get('cost') !== '0',
    state: (p.get('state') as BoardState) ?? 'default',
  };
  useEffect(() => {
    document.body.classList.add('frame');
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <DLocalizationProvider locale={lang === 'id' ? 'id-ID' : 'en-US'}>
      <DToastProvider>
        <BoardProvider value={ctx}>{board.render()}</BoardProvider>
      </DToastProvider>
    </DLocalizationProvider>
  );
}

function Viewer({ set }: { set: BoardSet }) {
  const p = params();
  const [boardId, setBoardId] = useState(p.get('board') ?? set.boards[0]!.id);
  const board = set.boards.find((b) => b.id === boardId) ?? set.boards[0]!;
  const [widthIndex, setWidthIndex] = useState(0);
  const [state, setState] = useState<BoardState>('default');
  const [cost, setCost] = useState(true);
  const [lang, setLang] = useState<Lang>('id');
  const size = set.widths[widthIndex]!;
  const host = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const measure = () => {
      const width = host.current?.clientWidth ?? size.width;
      setScale(Math.min(1, (width - 2) / size.width));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [size.width]);

  const states = board.states ?? ['default'];
  const activeState = states.includes(state) ? state : 'default';
  const src = `${window.location.pathname}#frame=1&board=${board.id}&state=${activeState}&cost=${cost ? 1 : 0}&lang=${lang}`;
  const groups = [...new Set(set.boards.map((b) => b.group))];

  const chip = (active: boolean) =>
    `rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
      active ? 'bg-(--color-brand) text-white' : 'bg-(--color-surface-muted) text-(--color-text-muted)'
    }`;

  return (
    <div className="flex h-screen min-h-0 bg-(--color-surface-muted)">
      <aside className="flex w-72 shrink-0 flex-col border-r border-(--color-border) bg-(--color-surface)">
        <div className="border-b border-(--color-border) px-4 py-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-(--color-brand)">
            Inventory Release 1
          </p>
          <h1 className="mt-1 text-base font-bold">{set.title}</h1>
          <p className="mt-1 text-xs leading-5 text-(--color-text-muted)">
            Papan desain untuk review. Semua teks produk diambil dari tabel copy.
          </p>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto p-3">
          {groups.map((group) => (
            <div key={group} className="mb-3">
              <p className="px-2 pb-1 text-[12px] font-semibold text-(--color-text-muted)">{group}</p>
              {set.boards
                .filter((b) => b.group === group)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBoardId(b.id)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${
                      b.id === board.id
                        ? 'bg-(--color-brand)/10 text-(--color-brand)'
                        : 'text-(--color-text) hover:bg-(--color-surface-muted)'
                    }`}
                  >
                    <span className="w-9 shrink-0 font-mono text-xs leading-5 opacity-70">{b.id}</span>
                    <span className="min-w-0 leading-5">{b.title}</span>
                  </button>
                ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-(--color-border) bg-(--color-surface) px-5 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              <span className="mr-2 font-mono text-(--color-brand)">{board.id}</span>
              {board.title}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-(--color-text-muted)">{board.note}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {set.widths.map((w, index) => (
              <button key={w.label} type="button" className={chip(index === widthIndex)} onClick={() => setWidthIndex(index)}>
                {w.label}
              </button>
            ))}
          </div>
          {states.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {states.map((s) => (
                <button key={s} type="button" className={chip(s === activeState)} onClick={() => setState(s)}>
                  {stateLabel[s]}
                </button>
              ))}
            </div>
          ) : null}
          {board.costAware ? (
            <div className="flex items-center gap-1.5">
              <button type="button" className={chip(cost)} onClick={() => setCost(true)}>
                Dengan biaya
              </button>
              <button type="button" className={chip(!cost)} onClick={() => setCost(false)}>
                Tanpa inventory:read-cost
              </button>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5">
            <button type="button" className={chip(lang === 'id')} onClick={() => setLang('id')}>
              ID
            </button>
            <button type="button" className={chip(lang === 'en')} onClick={() => setLang('en')}>
              EN
            </button>
          </div>
        </div>
        <div ref={host} className="min-h-0 flex-1 overflow-auto p-4">
          <div
            style={{ width: size.width * scale, height: size.height * scale }}
            className="mx-auto overflow-hidden rounded-xl border border-(--color-border) bg-white shadow-sm"
          >
            <iframe
              key={src}
              title={board.title}
              src={src}
              style={{
                width: size.width,
                height: size.height,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                border: 0,
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export function mountBoards(set: BoardSet) {
  // Read by source/scripts/check-boards.mjs to open every board, state, and cost variant.
  (window as unknown as { __boardIndex: unknown }).__boardIndex = {
    widths: set.widths,
    boards: set.boards.map((b) => ({ id: b.id, states: b.states ?? ['default'], costAware: Boolean(b.costAware) })),
  };
  const root = createRoot(document.getElementById('root')!);
  root.render(params().has('frame') ? <Frame set={set} /> : <Viewer set={set} />);
}
