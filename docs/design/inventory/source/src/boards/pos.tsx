import {
  DBadge,
  DButton,
  DConfirmDialog,
  DConnectionError,
  DCurrencyInput,
  DDataTable,
  DDecimalInput,
  DDialog,
  DInfoNote,
  DInput,
  DRadio,
  DSearchInput,
  DSelect,
  DTextarea,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FlaskConical,
  Plus,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { OperationalShell, type OperationalNavKey, type OperationalNavOptions } from '../kit/shells';
import { rp, useBoard, useQty, useT } from '../kit/i18n';
import { stockRows, type StockRow } from '../kit/data';
import { DocStatus, Stacked, StockStateBadge } from '../kit/ui';
import type { Board } from '../kit/viewer';

const compactNav: OperationalNavOptions = { inventory: true, placement: 'compact' };

/* ---------------- sell workspace (background and stock warning) ---------------- */

interface SellItem {
  code: string;
  name: string;
  price: number;
  stock?: { state: 'OK' | 'LOW' | 'OUT' | 'NEGATIVE'; quantity: string };
}

const products: SellItem[] = [
  { code: 'PMD-80', name: 'Pomade Nova Hold 80 g', price: 85000, stock: { state: 'LOW', quantity: '3' } },
  { code: 'SRM-50', name: 'Hair Serum Argan 50 ml', price: 120000, stock: { state: 'OUT', quantity: '0' } },
  { code: 'SHP-250', name: 'Shampoo Nova 250 ml', price: 95000, stock: { state: 'NEGATIVE', quantity: '−2' } },
  { code: 'VIT-30', name: 'Hair Vitamin 30 kapsul', price: 65000, stock: { state: 'OK', quantity: '24' } },
  { code: 'CND-250', name: 'Conditioner Nova 250 ml', price: 98000 },
  { code: 'SPR-200', name: 'Hair Spray 200 ml', price: 78000, stock: { state: 'OK', quantity: '11' } },
];

function monogram(name: string) {
  const words = name.trim().split(/\s+/);
  return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
}

function StockPill({ stock }: { stock: NonNullable<SellItem['stock']> }) {
  const t = useT();
  const label =
    stock.state === 'OUT'
      ? t('Out of stock')
      : stock.state === 'NEGATIVE'
        ? t('Below zero')
        : stock.state === 'LOW'
          ? t('{quantity} left', { quantity: stock.quantity })
          : t('Stock {quantity}', { quantity: stock.quantity });
  const variant = stock.state === 'OK' ? 'secondary' : stock.state === 'LOW' ? 'warning' : 'danger';
  return (
    <span className="absolute right-2 top-2">
      <DBadge variant={variant} className="shadow-sm">
        {label}
      </DBadge>
    </span>
  );
}

/** apps/operational/src/features/sell/catalog/ui/reference-catalog-card.tsx, plus the stock pill. */
function CatalogCard({ item, stock }: { item: SellItem; stock: boolean }) {
  const t = useT();
  return (
    <button
      type="button"
      className="cursor-pointer group flex h-full flex-col overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-surface) text-left transition-all hover:border-(--color-brand)/40 hover:shadow-md"
    >
      <span
        aria-hidden="true"
        className="relative block aspect-4/3 w-full overflow-hidden border-b sm:aspect-3/2 border-(--color-border) bg-[linear-gradient(135deg,color-mix(in_srgb,var(--color-accent-mint)_70%,var(--color-surface))_0%,color-mix(in_srgb,var(--color-accent-mint)_30%,var(--color-surface))_100%)] text-(--color-text)"
      >
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-14 place-items-center rounded-full bg-(--color-surface)/70 text-lg font-semibold tracking-wide shadow-sm ring-1 ring-inset ring-current/10 sm:size-16 sm:text-xl">
            {monogram(item.name)}
          </span>
        </span>
        {stock && item.stock ? <StockPill stock={item.stock} /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-3 p-3">
        <span className="block min-w-0">
          <span className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-(--color-text-muted)">
            <span className="truncate font-mono tracking-tight">{item.code}</span>
          </span>
          <span className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-(--color-text)">{item.name}</span>
        </span>
        <span className="mt-auto block border-t border-(--color-border)/70 pt-2.5">
          <span className="flex items-baseline gap-1 tabular-nums">
            <span className="text-sm font-bold text-(--color-text)">{rp(item.price)}</span>
          </span>
          <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold leading-4 text-(--color-brand)">
            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
            {t('Add')}
          </span>
        </span>
      </span>
    </button>
  );
}

function SellWorkspace({ stock = true, cartCount = 0 }: { stock?: boolean; cartCount?: number }) {
  const t = useT();
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden px-3 pb-3 pt-3 sm:px-4 sm:pb-4 lg:px-5 lg:pb-5">
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 pb-2">
          <div className="flex flex-wrap items-center gap-2 border-b border-(--color-border) pb-2 lg:flex-nowrap">
            <div className="grid shrink-0 grid-cols-2 rounded-xl bg-(--color-surface-muted)/75 p-1 sm:inline-flex sm:items-center">
              <button type="button" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold sm:px-4 bg-[var(--color-background)] text-[var(--color-brand)] shadow-sm ring-1 ring-[var(--color-border)]">
                <ShoppingBag className="size-3.5" />
                {t('Product')}
              </button>
              <button type="button" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold sm:px-4 text-[var(--color-text-muted)]">
                <Sparkles className="size-3.5" />
                {t('Service')}
              </button>
            </div>
            <div className="shrink-0">
              <DSearchInput value="" onChange={() => undefined} placeholder={t('Search item or variant...')} />
            </div>
            <div className="order-3 min-w-0 flex-1 basis-full lg:order-0 lg:basis-0">
              <div className="no-scrollbar flex h-9 items-center gap-1.5 overflow-x-auto border-l border-(--color-border)/70 pl-2 lg:border-l-0 lg:pl-0">
                <button type="button" className="inline-flex h-9 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold bg-(--color-brand) text-white">
                  {t('All')}
                </button>
                {['Styling', 'Perawatan', 'Vitamin'].map((c) => (
                  <button key={c} type="button" className="inline-flex h-9 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold bg-(--color-surface-muted) text-(--color-text-muted)">
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 pr-1">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {products.map((item) => (
              <CatalogCard key={item.code} item={item} stock={stock} />
            ))}
          </div>
        </div>
      </section>
      <button
        type="button"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-3 rounded-2xl bg-[var(--color-brand)] px-4 py-3 text-white shadow-[0_16px_40px_rgb(37_99_235_/_0.28)]"
      >
        <div className="relative">
          <ShoppingBag className="size-5" />
          {cartCount ? (
            <span className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[var(--color-brand)] shadow">
              {cartCount}
            </span>
          ) : null}
        </div>
        <div className="text-left">
          <p className="text-xs font-bold leading-none">{t('Cart')}</p>
          <p className="mt-1 text-[11px] opacity-90">{rp(cartCount ? 120000 : 0)}</p>
        </div>
      </button>
    </div>
  );
}

function SellPage({ nav = compactNav, stock = true, navOpen = false, children }: { nav?: OperationalNavOptions; stock?: boolean; navOpen?: boolean; children?: ReactNode }) {
  return (
    <OperationalShell active="sell" nav={nav} navOpen={navOpen}>
      <SellWorkspace stock={stock && nav.inventory} />
      {children}
    </OperationalShell>
  );
}

function OutOfStockToast() {
  const t = useT();
  const { showToast } = useToast();
  useEffect(() => {
    showToast({
      variant: 'warning',
      title: t('{item} is recorded as out of stock', { item: 'Hair Serum Argan 50 ml' }),
      description: t('The sale continues. The next stock count corrects the balance.'),
      duration: 600000,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/* ---------------- operational pages ---------------- */

function OperationalPage({
  active,
  eyebrow,
  title,
  description,
  nav = compactNav,
  children,
  footer,
}: {
  active: OperationalNavKey;
  eyebrow: string;
  title: string;
  description: string;
  nav?: OperationalNavOptions;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <OperationalShell active={active} nav={nav}>
      <div className="p-5 md:p-6 lg:p-8">
        <header>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-(--color-brand)">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-bold text-(--color-text)">{title}</h1>
          <p className="mt-1 text-sm text-(--color-text-muted)">{description}</p>
        </header>
        <section className="mt-6 space-y-4">{children}</section>
        {footer ? <div className="h-20" /> : null}
      </div>
      {footer ? (
        <div className="absolute inset-x-0 bottom-0 z-20 border-t border-(--color-border) bg-(--color-surface) px-5 py-3 md:static md:border-0 md:bg-transparent md:px-8 md:pb-8 md:pt-0">
          {footer}
        </div>
      ) : null}
    </OperationalShell>
  );
}

function StockLookupPage({ nav = compactNav }: { nav?: OperationalNavOptions }) {
  const t = useT();
  const q = useQty();
  const { state } = useBoard();
  const rows = stockRows.filter((r) => r.tracking !== 'NOT_TRACKED');
  const columns: TableColumn<StockRow>[] = [
    { key: 'item', label: t('Item'), render: (r) => <Stacked main={r.name} sub={[r.code, r.variant].filter(Boolean).join(' · ')} /> },
    {
      key: 'balance',
      label: t('Stock'),
      align: 'right',
      render: (r) => (
        <span className="block text-right">
          <span className={`block font-semibold tabular-nums ${r.balance! < 0 ? 'text-[var(--color-danger)]' : ''}`}>{`${q(r.balance!)} ${r.base}`}</span>
          {r.packaged ? <span className="block text-xs text-[var(--color-text-muted)]">{r.packaged}</span> : null}
        </span>
      ),
    },
    { key: 'state', label: t('Status'), render: (r) => <StockStateBadge state={r.state} /> },
  ];
  return (
    <OperationalPage
      active="stock"
      nav={nav}
      eyebrow={t('Inventory')}
      title={t('Stock lookup')}
      description={t('Current stock at this location. Updated with every sale and receipt.')}
    >
      {state === 'error' ? (
        <DConnectionError title={t('Could not load stock.')} message={t('Try loading the stock list again.')} onRetry={() => undefined} />
      ) : (
        <DDataTable
          columns={columns}
          data={state === 'default' ? rows : []}
          loading={state === 'loading'}
          rowKey="id"
          searchable
          searchPlaceholder={t('Search item, code, or variant...')}
          pagination={{ page: 1, pageSize: 20, total: state === 'default' ? rows.length : 0 }}
          emptyMessage={state === 'empty' ? t('No item is tracked at this location yet.') : t('No matching items found.')}
        />
      )}
    </OperationalPage>
  );
}

function ReceivePage() {
  const t = useT();
  const { cost } = useBoard();
  const lines = [
    { item: 'Hair Color Matrix SoColor 60 g', variant: '6N', qty: '2', unit: 'box', units: ['g', 'tube', 'box'], price: '750000', hint: '= 1.200 g' },
    { item: 'Developer Oxidant 6% 1 L', variant: '', qty: '3', unit: 'botol', units: ['ml', 'botol'], price: '85000', hint: '= 3.000 ml' },
  ];
  return (
    <OperationalPage
      active="receive"
      eyebrow={t('Inventory')}
      title={t('Receive stock')}
      description={t('Record goods that arrived at this location. To receive against a purchase order, open Purchase orders.')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary">{t('Cancel')}</DButton>
          <DButton leftIcon={<Truck className="size-4" />}>{cost ? t('Post receipt') : t('Save as waiting for price')}</DButton>
        </div>
      }
    >
      <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 shadow-sm">
        <DSelect
          label={`${t('Supplier')} ${t('(optional)')}`}
          value="abadi"
          clearable
          options={[{ value: 'abadi', label: 'Toko Kosmetik Abadi' }]}
        />
      </div>
      {lines.map((l) => (
        <div key={l.item} className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <Stacked main={l.item} sub={l.variant || undefined} />
            <DButton variant="ghost" size="sm" aria-label={t('Remove item')} className="px-2">
              <Trash2 className="size-4" />
            </DButton>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <DDecimalInput label={t('Quantity')} value={l.qty} scale={4} onValueChange={() => undefined} hint={l.hint} />
            <DSelect label={t('Unit of measure')} value={l.unit} options={l.units.map((u) => ({ value: u, label: u }))} />
          </div>
          {cost ? (
            <div className="mt-3">
              <DCurrencyInput label={t('Price per {unit}', { unit: l.unit })} value={l.price} onValueChange={() => undefined} />
            </div>
          ) : null}
        </div>
      ))}
      <DButton variant="outline" fullWidth leftIcon={<Plus className="size-4" />}>
        {t('Add item')}
      </DButton>
      {cost ? null : (
        <DInfoNote variant="info">{t('You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.')}</DInfoNote>
      )}
    </OperationalPage>
  );
}

function CountPage() {
  const t = useT();
  const rows = [
    { item: 'Hair Color Matrix SoColor 60 g · 5N', qty: '20', unit: 'tube', at: '09.12' },
    { item: 'Hair Color Matrix SoColor 60 g · 6N', qty: '7', unit: 'tube', at: '09.14' },
    { item: 'Keratin Treatment Cream 500 ml', qty: '', unit: 'ml', at: '' },
    { item: 'Kapas', qty: '', unit: 'bal', at: '' },
  ];
  return (
    <OperationalPage
      active="count"
      eyebrow={t('Stock count')}
      title="OPN-2026-0003"
      description={t('Count what is on the shelf. Selling can continue while you count.')}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-(--color-text-muted)">{t('{counted} of {total} items counted. Saved automatically.', { counted: 5, total: 8 })}</p>
          <DButton leftIcon={<ClipboardCheck className="size-4" />}>{t('Finish counting')}</DButton>
        </div>
      }
    >
      <DInfoNote variant="info" title={t('System quantities are hidden while counting')}>
        {t('After you finish, a user allowed to post stock counts reviews the difference, here or in Backoffice.')}
      </DInfoNote>
      <DSearchInput value="" onChange={() => undefined} placeholder={t('Search item...')} />
      {rows.map((r) => (
        <div key={r.item} className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold">{r.item}</p>
            {r.at ? (
              <span className="shrink-0 text-[11px] text-(--color-text-muted)">{t('Counted at {time}', { time: r.at })}</span>
            ) : (
              <DBadge variant="secondary">{t('Not counted yet')}</DBadge>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <DDecimalInput label={t('Counted quantity')} value={r.qty} scale={4} placeholder="0" onValueChange={() => undefined} />
            <DSelect label={t('Unit of measure')} value={r.unit} options={[{ value: r.unit, label: r.unit }]} />
          </div>
        </div>
      ))}
    </OperationalPage>
  );
}

function OrdersPage({ receiving = false }: { receiving?: boolean }) {
  const t = useT();
  const orders = [
    { number: 'PO-2026-0008', supplier: 'Toko Kosmetik Abadi', status: 'PARTIALLY_RECEIVED', expected: '10 Des 2026', open: t('{count} lines open', { count: 2 }) },
    { number: 'PO-2026-0007', supplier: 'CV Salon Supply Jaya', status: 'ORDERED', expected: '11 Des 2026', open: t('{count} lines open', { count: 2 }) },
  ];
  return (
    <OperationalPage
      active="orders"
      eyebrow={t('Inventory')}
      title={t('Purchase orders')}
      description={t('Orders waiting for delivery at this location. Orders are created in Backoffice.')}
    >
      {orders.map((o) => (
        <button key={o.number} type="button" className="flex w-full items-center gap-3 rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 text-left shadow-sm">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold">{o.number}</span>
              <DocStatus value={o.status} />
            </div>
            <p className="mt-1 truncate text-sm font-semibold">{o.supplier}</p>
            <p className="mt-0.5 text-xs text-(--color-text-muted)">
              {t('Expected {date}', { date: o.expected })} · {o.open}
            </p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-(--color-text-muted)" />
        </button>
      ))}
      <DDialog
        open={receiving}
        onClose={() => undefined}
        ariaLabel={t('Receive from purchase order')}
        className="w-full max-w-lg rounded-t-2xl bg-(--color-surface) shadow-xl sm:rounded-xl"
        title={t('Receive from purchase order')}
        description="PO-2026-0008 · Toko Kosmetik Abadi"
        footer={
          <div className="flex justify-end gap-2">
            <DButton variant="outline">{t('Back')}</DButton>
            <DButton leftIcon={<Truck className="size-4" />}>{t('Post receipt')}</DButton>
          </div>
        }
      >
        <div className="mt-2 space-y-3">
          {[
            { item: 'Hair Color Matrix SoColor 60 g · 6N', note: t('Ordered {ordered}, received {received}', { ordered: '2 box', received: '1 box' }), qty: '10', unit: 'tube', hint: t('= {amount}, completes this line', { amount: '600 g' }) },
            { item: 'Developer Oxidant 6% 1 L', note: t('Ordered {ordered}, received {received}', { ordered: '10 botol', received: '5 botol' }), qty: '3', unit: 'botol', hint: t('{amount} still open after this receipt', { amount: '2 botol' }) },
          ].map((l) => (
            <div key={l.item} className="rounded-xl border border-(--color-border) p-3">
              <Stacked main={l.item} sub={l.note} />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <DDecimalInput label={t('Receive now')} value={l.qty} scale={4} onValueChange={() => undefined} hint={l.hint} />
                <DSelect label={t('Unit of measure')} value={l.unit} options={[{ value: l.unit, label: l.unit }]} />
              </div>
            </div>
          ))}
          <p className="text-xs text-(--color-text-muted)">{t('The price comes from the purchase order.')}</p>
        </div>
      </DDialog>
    </OperationalPage>
  );
}

function CountReviewPage({ confirm = false }: { confirm?: boolean }) {
  const t = useT();
  const { cost } = useBoard();
  const rows = [
    { item: 'Hair Color Matrix SoColor 60 g · 5N', at: '09.12', system: '1.250 g', counted: '1.200 g', diff: '−50 g', value: -62500 },
    { item: 'Hair Color Matrix SoColor 60 g · 7N', at: '09.15', system: '−15 g', counted: '0 g', diff: '+15 g', value: 18750 },
    { item: 'Developer Oxidant 6% 1 L', at: '09.20', system: '3.400 ml', counted: '3.250 ml', diff: '−150 ml', value: -12750 },
    { item: 'Hair Color Matrix SoColor 60 g · 6N', at: '09.14', system: '420 g', counted: '420 g', diff: '0 g', value: 0 },
  ];
  return (
    <OperationalPage
      active="count"
      eyebrow={t('Stock count')}
      title="OPN-2026-0003"
      description={t('Review the difference, then post.')}
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="secondary">{t('Back to counting')}</DButton>
          <DButton leftIcon={<CheckCircle2 className="size-4" />}>{t('Post stock count')}</DButton>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-(--color-text-muted)">{t('Counted by')}</p>
          <p className="mt-1.5 text-sm font-semibold">Sari Wulandari</p>
        </div>
        <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-(--color-text-muted)">{t('Items with a difference')}</p>
          <p className="mt-1.5 text-sm font-semibold text-(--color-warning)">3</p>
          {cost ? <p className="mt-1 text-xs text-(--color-danger)">{rp(-56500)}</p> : null}
        </div>
      </div>
      {rows.map((r) => (
        <div key={r.item} className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{r.item}</p>
              <p className="mt-0.5 text-xs text-(--color-text-muted)">{t('Counted at {time}', { time: r.at })}</p>
            </div>
            <span
              className={`shrink-0 text-sm font-semibold tabular-nums ${r.diff.startsWith('−') ? 'text-(--color-danger)' : r.diff.startsWith('+') ? 'text-(--color-success)' : 'text-(--color-text-muted)'}`}
            >
              {r.diff}
            </span>
          </div>
          <p className="mt-2 text-xs text-(--color-text-muted)">
            {t('System {system}, counted {counted}', { system: r.system, counted: r.counted })}
            {cost && r.value !== 0 ? ` · ${rp(r.value)}` : ''}
          </p>
        </div>
      ))}
      <div className="rounded-2xl border border-(--color-border) bg-(--color-surface) p-4 shadow-sm">
        <p className="text-sm font-semibold">{t('Periodic items')}</p>
        <p className="mt-1 text-xs leading-5 text-(--color-text-muted)">
          {t('Usage for the period = opening + received − counted. It is recorded as Periodic usage when you post.')}
        </p>
        <div className="mt-3 flex items-start justify-between gap-3 border-t border-(--color-border) pt-3">
          <Stacked main="Shampoo Sachet 10 ml" sub={t('System {system}, counted {counted}', { system: '380 pcs', counted: '300 pcs' })} />
          <span className="shrink-0 text-right">
            <span className="block text-sm font-semibold tabular-nums">80 pcs</span>
            <span className="block text-[11px] text-(--color-text-muted)">{t('Usage')}</span>
          </span>
        </div>
      </div>
      <DConfirmDialog
        open={confirm}
        onClose={() => undefined}
        onConfirm={() => undefined}
        variant="primary"
        title={t('Post stock count {number}?', { number: 'OPN-2026-0003' })}
        message={t('Differences are recorded as stock movements and periodic usage is calculated. A posted stock count cannot be changed. You are posting a count made by {name}.', { name: 'Sari Wulandari' })}
        confirmLabel={t('Post stock count')}
        cancelLabel={t('Cancel')}
      />
    </OperationalPage>
  );
}

/* ---------------- material usage on a service line ---------------- */

function MaterialUsageDialog({ missingReason = false }: { missingReason?: boolean }) {
  const t = useT();
  const rows = [
    { item: 'Hair Color Matrix SoColor 60 g · 6N', standard: '30 g', actual: '45', unit: 'g', units: ['g', 'tube'], changed: true },
    { item: 'Developer Oxidant 6% 1 L', standard: '45 ml', actual: '45', unit: 'ml', units: ['ml', 'botol'], changed: false },
    { item: 'Shampoo Sachet 10 ml', standard: '1 pcs', actual: '1', unit: 'pcs', units: ['pcs'], changed: false, periodic: true },
  ];
  return (
    <DDialog
      open
      onClose={() => undefined}
      ariaLabel={`${t('Transaction item')}: Hair Coloring`}
      className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-[var(--radius-card)]"
    >
      <header className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] p-4 sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-brand)]">{t('Transaction item')}</p>
          <h2 className="mt-2 text-xl font-bold">Hair Coloring</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {t('Configure service workers, work status, materials used, price, or item discount.')}
          </p>
        </div>
        <DButton variant="ghost" aria-label={t('Close')} className="px-3">
          <X className="size-5" />
        </DButton>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--color-background)] p-4 sm:p-5">
        {missingReason ? (
          <div className="mb-5 rounded-[var(--radius-control)] bg-[var(--color-accent-coral)]/25 px-4 py-3 text-sm font-semibold">
            {t('Enter the reason the material used differs from the standard. Example: thick hair.')}
          </div>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <UserRound className="size-4" />
              <h3 className="font-bold">{t('Service workers')}</h3>
            </div>
            <p className="mt-2 text-sm">Rina</p>
          </article>
          <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm">
            <h3 className="font-bold">{t('Work status')}</h3>
            <p className="mt-2 text-sm">
              {t('Current status')}: <strong>{t('In progress')}</strong>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <DButton variant="secondary">
                <CheckCircle2 className="mr-2 size-4" />
                {t('Mark complete')}
              </DButton>
              <DButton variant="secondary">
                <Square className="mr-2 size-4" />
                {t('Cancel work')}
              </DButton>
            </div>
          </article>

          <article className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm lg:col-span-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="size-4" />
              <h3 className="font-bold">{t('Materials used')}</h3>
            </div>
            <p className="mt-2 text-xs leading-5 text-[var(--color-text-muted)]">
              {t('Standard comes from the service materials. Change Actual when more or less was used. Stock is reduced by the actual amount when the transaction is completed.')}
            </p>
            <div className="mt-4 space-y-2">
              {rows.map((r) => (
                <div key={r.item} className="grid items-start gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[minmax(0,1fr)_6rem_7rem_6.5rem]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.item}</p>
                    {r.periodic ? (
                      <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">{t('Periodic: recorded for the report, stock is settled at the count.')}</p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-muted)]">{t('Standard')}</p>
                    <p className="mt-2 text-sm tabular-nums">{r.standard}</p>
                  </div>
                  <DDecimalInput
                    label={t('Actual')}
                    value={r.actual}
                    scale={4}
                    onValueChange={() => undefined}
                    className={r.changed ? 'font-semibold' : ''}
                  />
                  <DSelect label={t('Unit of measure')} value={r.unit} options={r.units.map((u) => ({ value: u, label: u }))} />
                </div>
              ))}
              <div className="grid items-start gap-3 rounded-xl border border-dashed border-[var(--color-brand)]/50 bg-[var(--color-brand)]/5 p-3 sm:grid-cols-[minmax(0,1fr)_6rem_7rem_6.5rem]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">Hair Vitamin 30 kapsul</p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">{t('Not in the standard materials')}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[var(--color-text-muted)]">{t('Standard')}</p>
                  <p className="mt-2 text-sm">—</p>
                </div>
                <DDecimalInput label={t('Actual')} value="2" scale={4} onValueChange={() => undefined} />
                <DSelect label={t('Unit of measure')} value="pcs" options={[{ value: 'pcs', label: 'pcs' }]} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <DButton variant="outline" size="sm" leftIcon={<Plus className="size-4" />}>
                {t('Add material')}
              </DButton>
            </div>
            <label className="mt-4 block text-xs font-semibold text-[var(--color-text-muted)]">
              {t('Reason for the difference')}
              <DInput
                aria-label={t('Reason for the difference')}
                value={missingReason ? '' : 'Rambut tebal'}
                onChange={() => undefined}
                placeholder={t('Example: thick hair')}
                error={missingReason ? t('Reason is required when Actual differs from Standard.') : undefined}
                className="mt-1.5"
              />
            </label>
            <div className="mt-4 flex gap-2">
              <DButton variant="secondary">{t('Save materials')}</DButton>
            </div>
          </article>
        </div>
      </div>
    </DDialog>
  );
}

/* ---------------- reversal question ---------------- */

function ReversalDialog({ answered }: { answered: 'DONE' | 'NOT_DONE' | null }) {
  const t = useT();
  return (
    <DDialog
      open
      title={t('Cancel transaction')}
      description="S-20261209-0042"
      onClose={() => undefined}
      ariaLabel={t('Cancel transaction')}
      className="pos-reference-dialog w-full max-w-md rounded-t-2xl bg-(--color-surface) shadow-xl sm:rounded-xl"
      footer={
        <div className="flex justify-end gap-2">
          <DButton variant="outline">{t('Back')}</DButton>
          <DButton variant="danger" disabled={answered === null}>
            {t('Confirm cancellation')}
          </DButton>
        </div>
      }
    >
      <>
        <div className="mt-4 rounded-xl border border-(--color-border) px-3 py-3">
          <p className="text-sm font-semibold">{t('Was the service actually performed?')}</p>
          <p className="mt-0.5 text-xs text-(--color-text-muted)">Hair Coloring · {t('performed by {name}', { name: 'Rina' })}</p>
          <div className="mt-3 space-y-2">
            {[
              { value: 'DONE', title: t('Yes, it was performed'), body: t('Materials were used. Stock does not come back.') },
              { value: 'NOT_DONE', title: t('No, it was not performed'), body: t('Materials go back to stock.') },
            ].map((o) => (
              <label
                key={o.value}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm ${answered === o.value ? 'bg-(--color-brand)/5 ring-1 ring-(--color-brand)' : 'bg-(--color-surface-muted)/60'}`}
              >
                <DRadio name="performed" checked={answered === o.value} onChange={() => undefined} className="mt-0.5" />
                <span>
                  <span className="block font-semibold">{o.title}</span>
                  <span className="mt-0.5 block text-xs text-(--color-text-muted)">{o.body}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-(--color-surface-muted)/60 px-3 py-2.5 text-xs leading-5 text-(--color-text-muted)">
          {t('Products in this transaction go back to stock: {items}.', { items: 'Pomade Nova Hold 80 g × 1' })}
        </div>
        <label className="mt-5 block text-sm font-medium">
          {t('Cancellation reason')}
          <DTextarea className="mt-1.5 h-10 rounded-lg" value="Pelanggan alergi, pewarnaan dihentikan" onChange={() => undefined} placeholder={t('Example: Customer request')} />
        </label>
      </>
    </DDialog>
  );
}

export const posBoards: Board[] = [
  {
    id: 'POS-0',
    group: 'Tanpa Inventory',
    title: 'Tenant tanpa Inventory: POS tetap seperti hari ini',
    note: 'Menu tanpa grup Persediaan; kartu katalog tanpa label stok.',
    render: () => <SellPage nav={{ inventory: false }} stock={false} />,
  },
  {
    id: 'O1',
    group: 'Menu POS',
    title: 'Menu POS dengan grup Persediaan (ringkas)',
    note: 'Grup baru di menu Operasional; tiap item tampil hanya dengan izinnya. Di ponsel menu dibuka dari tombol ☰.',
    render: () => <SellPage navOpen />,
  },
  {
    id: 'W1',
    group: 'Saat menjual',
    title: 'Label stok di kartu produk',
    note: 'Presentasi saja; menjual tidak pernah diblokir. Sisa sedikit (warning), habis dan minus (danger), stok cukup (abu). Produk tanpa pelacakan tanpa label.',
    render: () => <SellPage />,
  },
  {
    id: 'W2',
    group: 'Saat menjual',
    title: 'Menambah produk yang stoknya habis',
    note: 'Toast warning dari DToastProvider; item tetap masuk keranjang.',
    render: () => (
      <SellPage>
        <OutOfStockToast />
      </SellPage>
    ),
  },
  {
    id: 'M1',
    group: 'Saat menjual',
    title: 'Bahan terpakai di baris jasa (standar vs aktual)',
    note: 'Kartu baru "Bahan terpakai" di dialog Item transaksi yang ada. Tambah bahan di luar standar, alasan wajib bila berbeda.',
    render: () => (
      <SellPage>
        <MaterialUsageDialog />
      </SellPage>
    ),
  },
  {
    id: 'M2',
    group: 'Saat menjual',
    title: 'Bahan terpakai: alasan belum diisi',
    note: 'Pola error yang ada (banner coral) + error di input alasan.',
    render: () => (
      <SellPage>
        <MaterialUsageDialog missingReason />
      </SellPage>
    ),
  },
  {
    id: 'V1',
    group: 'Pembatalan',
    title: 'Batalkan transaksi selesai: pertanyaan jasa dikerjakan',
    note: 'Dialog Batalkan transaksi yang ada + pertanyaan per baris jasa yang sudah dimulai. Tombol konfirmasi nonaktif sampai dijawab.',
    render: () => (
      <SellPage>
        <ReversalDialog answered={null} />
      </SellPage>
    ),
  },
  {
    id: 'V2',
    group: 'Pembatalan',
    title: 'Batalkan transaksi: jasa belum dikerjakan',
    note: 'Jawaban "Belum dikerjakan" mengembalikan bahan ke stok.',
    render: () => (
      <SellPage>
        <ReversalDialog answered="NOT_DONE" />
      </SellPage>
    ),
  },
  {
    id: 'K1',
    group: 'Pekerjaan stok',
    title: 'Cek stok',
    note: 'Halaman Operasional baru dengan pola halaman Pelanggan (DDataTable, kartu di ponsel). Tanpa biaya.',
    states: ['default', 'empty', 'loading', 'error'],
    render: () => <StockLookupPage />,
  },
  {
    id: 'K2',
    group: 'Pekerjaan stok',
    title: 'Terima stok',
    note: 'Form per baris dalam kartu; tombol menempel di bawah di ponsel. Dengan izin biaya: isi harga lalu Posting penerimaan. Tanpa izin biaya: harga tidak tampil dan tombol menjadi Simpan, menunggu harga.',
    costAware: true,
    render: () => <ReceivePage />,
  },
  {
    id: 'K3',
    group: 'Pekerjaan stok',
    title: 'Stok opname: menghitung',
    note: 'Peran dengan inventory:count. Jumlah sistem disembunyikan; waktu hitung per item. Setelah selesai, peran dengan inventory:count-post meninjau dan memposting di POS (K6) atau Backoffice (C3).',
    render: () => <CountPage />,
  },
  {
    id: 'K6',
    group: 'Pekerjaan stok',
    title: 'Stok opname: tinjau dan posting di POS',
    note: 'Untuk peran dengan inventory:count-post (mis. manajer toko tanpa akses Backoffice). Jumlah sistem tampil setelah Selesai menghitung. Nilai hilang tanpa izin biaya.',
    costAware: true,
    render: () => <CountReviewPage />,
  },
  {
    id: 'K7',
    group: 'Pekerjaan stok',
    title: 'Stok opname: konfirmasi posting di POS',
    note: 'DConfirmDialog yang sama dengan Backoffice (C4).',
    render: () => <CountReviewPage confirm />,
  },
  {
    id: 'K4',
    group: 'Pekerjaan stok',
    title: 'Pesanan pembelian menunggu kiriman',
    note: 'Hanya PO Dipesan dan Diterima sebagian di lokasi ini; PO dibuat di Backoffice.',
    render: () => <OrdersPage />,
  },
  {
    id: 'K5',
    group: 'Pekerjaan stok',
    title: 'Terima dari PO (sebagian, satuan lain)',
    note: 'Dialog gaya POS (rounded-t di ponsel).',
    render: () => <OrdersPage receiving />,
  },
];
