import {
  DAutocomplete,
  DBadge,
  DButton,
  DConnectionError,
  DCurrencyInput,
  DDataTable,
  DDatePicker,
  DDecimalInput,
  DDialog,
  DEmptyState,
  DInfoNote,
  DSelect,
  DSelectFilter,
  DSkeleton,
  DTextarea,
  type TableColumn,
} from '@digvation/ui';
import { Boxes, Eye, FileSpreadsheet, PackageMinus, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { BackofficePage, BackofficePageHeader, BackofficeShell } from '../kit/shells';
import { rp, useBoard, useQty, useT } from '../kit/i18n';
import { counts, documents, movementLabel, movements, stockRows, type Movement, type StockDocument, type StockRow } from '../kit/data';
import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
  RecordSectionLabel,
  DocStatus,
  Stacked,
  StockStateBadge,
  trackingLabel,
} from '../kit/ui';
import type { Board } from '../kit/viewer';

/* ---------------- Persediaan pages ---------------- */

export type StockTab = 'stock' | 'history' | 'counts';

/** Stok, Riwayat, and Hitung stok are three pages in the sidebar (PO, 2026-12-10). Barang keluar and Barang masuk sit in the header of Stok and Riwayat. */
export function StockHub({ tab, children, dialog }: { tab: StockTab; children: ReactNode; dialog?: ReactNode }) {
  const t = useT();
  const page = {
    stock: { nav: 'stock' as const, title: t('Stock'), description: t('Stock left per item at this location.') },
    history: { nav: 'documents' as const, title: t('Stock documents'), description: t('Everything that came in or went out, and finished stock counts.') },
    counts: { nav: 'counts' as const, title: t('Stock counts'), description: t('Count what is on the shelf, then check the difference.') },
  }[tab];
  return (
    <BackofficeShell active={page.nav}>
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={t('Inventory')}
          title={page.title}
          description={page.description}
          actions={
            tab === 'counts' ? undefined : (
              <div className="flex flex-wrap justify-end gap-2">
                <DButton variant="outline" className="whitespace-nowrap" leftIcon={<PackageMinus aria-hidden="true" className="size-4" />}>
                  {t('Adjust stock')}
                </DButton>
                <DButton className="whitespace-nowrap" leftIcon={<PackagePlus aria-hidden="true" className="size-4" />}>
                  {t('Receive stock')}
                </DButton>
              </div>
            )
          }
        />
        <div className="mt-6 space-y-4">{children}</div>
      </BackofficePage>
      {dialog}
    </BackofficeShell>
  );
}

/* ---------------- stock list ---------------- */

function StockSummary() {
  const t = useT();
  const { cost, state } = useBoard();
  if (state === 'loading')
    return (
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <DSkeleton key={i} height={84} />
        ))}
      </div>
    );
  const empty = state === 'empty';
  return (
    <div className={`grid gap-3 ${cost ? 'grid-cols-4' : 'grid-cols-3'}`}>
      <RecordInfoTile label={t('Tracked items')} value={empty ? '0' : '8'} />
      <RecordInfoTile label={t('Low stock')} value={empty ? '0' : '2'} tone={empty ? undefined : 'warning'} />
      <RecordInfoTile label={t('Out of stock or below zero')} value={empty ? '0' : '2'} tone={empty ? undefined : 'danger'} />
      {cost ? <RecordInfoTile label={t('Stock value')} value={rp(empty ? 0 : 3215750)} hint={t('Moving average cost')} /> : null}
    </div>
  );
}

function StockListPage({ dialog }: { dialog?: ReactNode }) {
  const t = useT();
  const q = useQty();
  const { cost, state } = useBoard();
  const columns: TableColumn<StockRow>[] = [
    {
      key: 'item',
      label: t('Item'),
      render: (row) => (
        <Stacked main={row.name} sub={[row.code, row.variant, t(trackingLabel[row.tracking])].filter(Boolean).join(' · ')} />
      ),
    },
    { key: 'category', label: t('Category'), render: (row) => row.category },
    {
      key: 'balance',
      label: t('Stock'),
      align: 'right',
      render: (row) =>
        row.balance === null ? (
          <span className="text-[var(--color-text-muted)]">—</span>
        ) : (
          <span className="block text-right">
            <span className={`block font-semibold tabular-nums ${row.balance < 0 ? 'text-[var(--color-danger)]' : ''}`}>
              {q(row.balance)} {row.base}
            </span>
            {row.packaged ? <span className="block text-xs text-[var(--color-text-muted)]">{row.packaged}</span> : null}
          </span>
        ),
    },
    {
      key: 'min',
      label: t('Minimum'),
      align: 'right',
      render: (row) => (row.min === null ? '—' : <span className="tabular-nums">{`${q(row.min)} ${row.base}`}</span>),
    },
    ...(cost
      ? [
          {
            key: 'value',
            label: t('Value'),
            align: 'right' as const,
            render: (row: StockRow) =>
              row.balance === null || row.avgCost === null ? (
                '—'
              ) : (
                <span className="whitespace-nowrap font-medium tabular-nums">{rp(row.balance * row.avgCost)}</span>
              ),
          },
        ]
      : []),
    { key: 'state', label: t('Status'), render: (row) => <StockStateBadge state={row.state} /> },
  ];

  return (
    <StockHub tab="stock" dialog={dialog}>
      {state === 'error' ? (
        <DConnectionError title={t('Could not load stock.')} message={t('Try loading the stock list again.')} onRetry={() => undefined} />
      ) : state === 'empty' ? (
        <>
          <StockSummary />
          <RecordPanel>
            <DEmptyState
              icon={<Boxes className="size-6" />}
              title={t('No item is tracked yet')}
              description={t('Open an item in Catalog, choose the Stock tab, then click Track stock.')}
            />
          </RecordPanel>
        </>
      ) : (
        <>
          {state === 'default' ? (
            <DInfoNote variant="warning" title={t('{count} items have no opening stock yet', { count: 3 })}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{t('Their stock is only counted after the opening stock is filled in.')}</span>
                <DButton size="sm" variant="outline" className="whitespace-nowrap">
                  {t('Fill in opening stock')}
                </DButton>
              </div>
            </DInfoNote>
          ) : null}
          <StockSummary />
          <DDataTable
            columns={columns}
            data={state === 'loading' ? [] : stockRows}
            loading={state === 'loading'}
            rowKey="id"
            searchable
            searchPlaceholder={t('Search item, code, or variant...')}
            filters={
              <>
                <DSelectFilter
                  label={t('Status')}
                  placeholder={t('All statuses')}
                  options={[
                    { value: 'LOW', label: t('Low stock') },
                    { value: 'OUT', label: t('Out of stock') },
                    { value: 'NEGATIVE', label: t('Below zero') },
                  ]}
                />
                <DSelectFilter
                  label={t('Tracking')}
                  placeholder={t('All methods')}
                  options={[
                    { value: 'PER_TRANSACTION', label: t('Per transaction') },
                    { value: 'PERIODIC', label: t('Periodic') },
                  ]}
                />
              </>
            }
            actions={[{ label: t('Open stock card'), icon: <Eye aria-hidden="true" className="size-4" />, onClick: () => undefined }]}
            pagination={{ page: 1, pageSize: 20, total: stockRows.length }}
            emptyMessage={t('No matching items found.')}
          />
        </>
      )}
    </StockHub>
  );
}

/* ---------------- stock card ---------------- */

function StockCardPage() {
  const t = useT();
  const q = useQty();
  const { cost } = useBoard();
  const firstNegative = movements.findIndex((m) => m.balance < 0);
  const columns: TableColumn<Movement & { index: number }>[] = [
    { key: 'time', label: t('Time'), render: (m) => <span className="whitespace-nowrap">{m.time}</span> },
    { key: 'type', label: t('Movement'), render: (m) => <span className="whitespace-nowrap">{t(movementLabel[m.type]!)}</span> },
    {
      key: 'source',
      label: t('Source'),
      render: (m) => (
        <Stacked
          main={m.source}
          sub={
            m.service
              ? `${m.service} · ${t('performed by {name}', { name: m.performer! })}${m.note ? ` · ${m.note}` : ''}`
              : m.note
          }
        />
      ),
    },
    { key: 'actor', label: t('Recorded by'), render: (m) => <span className="whitespace-nowrap">{m.actor}</span> },
    {
      key: 'change',
      label: t('In / out'),
      align: 'right',
      render: (m) => (
        <span className={`font-semibold tabular-nums ${m.change < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}>
          {m.change > 0 ? '+' : '−'}
          {q(Math.abs(m.change))} g
        </span>
      ),
    },
    {
      key: 'balance',
      label: t('Balance'),
      align: 'right',
      render: (m) => (
        <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
          {m.index === firstNegative ? <DBadge variant="danger" className="whitespace-nowrap">{t('Went below zero')}</DBadge> : null}
          <span className={`font-semibold tabular-nums ${m.balance < 0 ? 'text-[var(--color-danger)]' : ''}`}>
            {q(m.balance)} g
          </span>
        </span>
      ),
    },
    ...(cost
      ? [{ key: 'cost', label: t('Cost per unit'), align: 'right' as const, render: (m: Movement) => <span className="whitespace-nowrap tabular-nums">{`${rp(m.unitCost)}/g`}</span> }]
      : []),
  ];
  return (
    <StockListPage
      dialog={
        <DDialog
          open
          onClose={() => undefined}
          size="full"
          title={<RecordDialogTitle title={`${t('Stock card')}: Hair Color Matrix SoColor 60 g · 7N`} />}
          description={t('Every movement of this item at Nova Kemang, oldest first, with the running balance.')}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <DButton variant="secondary">{t('Close')}</DButton>
            </div>
          }
        >
          <div className="space-y-4">
            <div className={`grid gap-3 ${cost ? 'grid-cols-4' : 'grid-cols-2'}`}>
              <RecordInfoTile label={t('Current stock')} value="−15 g" tone="danger" hint={t('Below zero since {time}', { time: '9 Des 2026 11.20' })} />
              <RecordInfoTile label={t('Minimum stock')} value="600 g" />
              {cost ? <RecordInfoTile label={t('Average cost')} value={`${rp(1250)} / g`} /> : null}
              {cost ? <RecordInfoTile label={t('Stock value')} value={rp(-18750)} tone="danger" /> : null}
            </div>
            <DInfoNote variant="danger" title={t('Stock is below zero')}>
              {t('Sales were still recorded. Record a receipt or post a stock count to correct the balance.')}
            </DInfoNote>
            <DDataTable
              columns={columns}
              data={movements.map((m, index) => ({ ...m, index }))}
              rowKey={(m) => `${m.source}-${m.index}`}
              filters={
                <DSelectFilter
                  label={t('Movement')}
                  placeholder={t('All movements')}
                  options={Object.entries(movementLabel).map(([value, label]) => ({ value, label: t(label) }))}
                />
              }
              pagination={{ page: 1, pageSize: 20, total: movements.length }}
              emptyMessage={t('No movement yet.')}
            />
          </div>
        </DDialog>
      }
    />
  );
}

/* ---------------- documents ---------------- */

const documentLabel: Record<StockDocument['type'], string> = {
  OPENING_BALANCE: 'Opening balance',
  RECEIPT: 'Receipt',
  PURCHASE_RECEIPT: 'Purchase receipt',
  ADJUSTMENT: 'Adjustment',
};

type HistoryRow = StockDocument | { number: string; type: 'STOCK_COUNT'; date: string; location: string; lines: number; by: string; status: 'POSTED'; value: number | null; reference?: string };

const historyRows: HistoryRow[] = [
  ...documents,
  ...counts
    .filter((c) => c.status === 'POSTED')
    .map((c) => ({ number: c.number, type: 'STOCK_COUNT' as const, date: c.date, location: c.location, lines: c.items, by: c.poster ?? c.counter, status: 'POSTED' as const, value: c.varianceValue ?? null, reference: c.scope })),
];

function DocumentsPage({ children }: { children?: ReactNode }) {
  const t = useT();
  const { cost, state } = useBoard();
  const typeLabel = (r: HistoryRow) => (r.type === 'STOCK_COUNT' ? t('Stock count') : t(documentLabel[r.type]));
  const columns: TableColumn<HistoryRow>[] = [
    { key: 'date', label: t('Date'), render: (d) => <span className="whitespace-nowrap">{d.date}</span> },
    { key: 'type', label: t('Type'), render: (d) => <Stacked main={typeLabel(d)} sub={d.reference} /> },
    { key: 'number', label: t('Number'), render: (d) => <span className="whitespace-nowrap font-mono text-xs text-[var(--color-text-muted)]">{d.number}</span> },
    { key: 'lines', label: t('Items'), align: 'right', render: (d) => <span className="tabular-nums">{d.lines}</span> },
    { key: 'by', label: t('Recorded by'), render: (d) => <span className="whitespace-nowrap">{d.by}</span> },
    {
      key: 'status',
      label: t('Status'),
      render: (d) => (
        <span className="whitespace-nowrap">
          <DocStatus value={d.type === 'STOCK_COUNT' ? 'POSTED' : d.status === 'POSTED' ? 'SAVED' : d.status} />
        </span>
      ),
    },
    ...(cost
      ? [{ key: 'value', label: t('Value'), align: 'right' as const, render: (d: HistoryRow) => (d.value === null ? '—' : <span className="whitespace-nowrap font-medium tabular-nums">{rp(d.value)}</span>) }]
      : []),
  ];
  return (
    <StockHub tab="history" dialog={children}>
      {state === 'error' ? (
        <DConnectionError title={t('Could not load stock documents.')} message={t('Try loading the document list again.')} onRetry={() => undefined} />
      ) : (
        <DDataTable
          columns={columns}
          data={state === 'default' ? historyRows : []}
          loading={state === 'loading'}
          rowKey="number"
          searchable
          searchPlaceholder={t('Search number or reference...')}
          filters={
            <>
              <DSelectFilter
                label={t('Type')}
                placeholder={t('All types')}
                options={[
                  ...Object.entries(documentLabel).map(([value, label]) => ({ value, label: t(label) })),
                  { value: 'STOCK_COUNT', label: t('Stock count') },
                ]}
              />
              <DSelectFilter
                label={t('Status')}
                placeholder={t('All statuses')}
                options={[
                  { value: 'WAITING_FOR_PRICE', label: t('Waiting for price') },
                  { value: 'SAVED', label: t('Saved') },
                ]}
              />
            </>
          }
          actions={[
            {
              label: t('Complete price'),
              icon: <Pencil aria-hidden="true" className="size-4" />,
              onClick: () => undefined,
              show: (d) => cost && d.status === 'WAITING_FOR_PRICE',
            },
            { label: t('View document'), icon: <Eye aria-hidden="true" className="size-4" />, onClick: () => undefined },
          ]}
          pagination={{ page: 1, pageSize: 20, total: state === 'default' ? historyRows.length : 0 }}
          emptyMessage={t('No stock document yet. Start with an opening balance or receive stock.')}
        />
      )}
    </StockHub>
  );
}

/* ---------------- document dialogs ---------------- */

interface Line {
  item: string;
  variant?: string;
  quantity: string;
  unit: string;
  units: string[];
  price?: number;
  perBase?: string;
  measured?: string;
  error?: string;
  hint?: string;
}

function DocumentLines({ lines, priced, measuredFor }: { lines: Line[]; priced: boolean; measuredFor?: string }) {
  const t = useT();
  const { cost } = useBoard();
  const showPrice = priced && cost;
  const variants = lines.some((l) => l.variant);
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {lines.map((line) => (
          <li key={line.item} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <div className={`grid items-start gap-3 ${variants ? 'grid-cols-[minmax(0,1fr)_8rem_auto]' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
              <DAutocomplete label={t('Item')} value={line.item} options={[{ value: line.item, label: line.item }]} />
              {variants ? (
                line.variant ? (
                  <DSelect label={t('Variant')} value={line.variant} options={[{ value: line.variant, label: line.variant }]} />
                ) : (
                  <div aria-hidden="true" />
                )
              ) : null}
              <DButton variant="ghost" size="sm" aria-label={t('Remove item')} className="mt-6">
                <Trash2 className="size-4" aria-hidden="true" />
              </DButton>
            </div>
            <div className={`mt-3 grid items-start gap-3 ${showPrice ? 'grid-cols-[8rem_9rem_14rem]' : 'grid-cols-[8rem_9rem]'}`}>
              <DDecimalInput
                label={t('Quantity')}
                value={line.quantity}
                scale={4}
                onValueChange={() => undefined}
                error={line.error}
              />
              <DSelect label={t('Unit of measure')} value={line.unit} options={line.units.map((u) => ({ value: u, label: u }))} hint={line.hint} />
              {showPrice ? (
                <DCurrencyInput
                  label={t('Price per {unit}', { unit: line.unit })}
                  value={String(line.price ?? '')}
                  onValueChange={() => undefined}
                  hint={line.perBase}
                />
              ) : null}
            </div>
            {measuredFor && line.measured ? (
              <div className="mt-3 grid grid-cols-[14rem_minmax(0,1fr)] items-end gap-3 border-t border-[var(--color-border)] pt-3">
                <DDecimalInput
                  label={t('Measured amount (optional)')}
                  value={line.measured}
                  scale={4}
                  suffix={measuredFor}
                  onValueChange={() => undefined}
                />
                <p className="pb-2 text-xs leading-5 text-[var(--color-text-muted)]">
                  {t('{unit} is an approximate unit. Enter the weighed amount to replace the estimate.', { unit: line.unit })}
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <DButton variant="outline" size="sm" leftIcon={<Plus className="size-4" />}>
        {t('Add item')}
      </DButton>
    </div>
  );
}

function ContextPanel({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <RecordPanel>
      <RecordSectionLabel>{t('Document context')}</RecordSectionLabel>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{children}</div>
    </RecordPanel>
  );
}

function LocationSelect() {
  const t = useT();
  return <DSelect label={t('Location')} value="kemang" options={[{ value: 'kemang', label: 'Nova Kemang' }]} />;
}

function OpeningBalanceDialog() {
  const t = useT();
  const { cost } = useBoard();
  return (
    <DDialog open onClose={() => undefined} size="xl" title={<RecordDialogTitle title={t('Opening balance')} />} footer={<RecordDialogFooter saveLabel={cost ? t('Post opening balance') : t('Save as waiting for price')} />}>
      <div className="space-y-4">
        <ContextPanel>
          <LocationSelect />
          <DDatePicker label={t('Balance date')} value="2026-12-01" maxDate="2026-12-09" hint={t('For the record only. Stock changes when the document is posted.')} onChange={() => undefined} />
        </ContextPanel>
        <DInfoNote variant="info">{t('Each item gets one opening balance per location. Items that already have one are not listed here; change their quantity with an adjustment.')}</DInfoNote>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={t('Items')} count={3} trailing={<DButton variant="ghost" size="sm" leftIcon={<FileSpreadsheet className="size-4" />}>{t('Import from spreadsheet')}</DButton>} />
          <RecordPanelBody>
            <DocumentLines
              priced
              lines={[
                { item: 'Hair Color Matrix SoColor 60 g', variant: '7N', quantity: '4', unit: 'tube', units: ['g', 'tube', 'box'], price: 75000, perBase: `= ${rp(1250)} / g` },
                { item: 'Developer Oxidant 6% 1 L', quantity: '3', unit: 'botol', units: ['ml', 'botol'], price: 85000, perBase: `= ${rp(85)} / ml` },
                { item: 'Shampoo Sachet 10 ml', quantity: '2', unit: 'karton', units: ['pcs', 'pack', 'karton'], price: 360000, perBase: `= ${rp(1500)} / pcs` },
              ]}
            />
          </RecordPanelBody>
        </RecordPanel>
        {cost ? null : (
          <DInfoNote variant="info">{t('You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.')}</DInfoNote>
        )}
      </div>
    </DDialog>
  );
}

function ReceiptDialog() {
  const t = useT();
  const { cost } = useBoard();
  return (
    <DDialog open onClose={() => undefined} size="xl" title={<RecordDialogTitle title={t('Receive stock')} />} footer={<RecordDialogFooter saveLabel={cost ? t('Post receipt') : t('Save as waiting for price')} />}>
      <div className="space-y-4">
        <ContextPanel>
          <LocationSelect />
          <DDatePicker label={t('Received on')} value="2026-12-09" maxDate="2026-12-09" hint={t('For the record only. Stock changes when the document is posted.')} onChange={() => undefined} />
          <DSelect
            label={`${t('Supplier')} ${t('(optional)')}`}
            value="abadi"
            clearable
            options={[{ value: 'abadi', label: 'Toko Kosmetik Abadi' }]}
            hint={t('A receipt never needs a purchase order.')}
          />
        </ContextPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={t('Items')} count={3} trailing={cost ? <span className="text-sm font-semibold tabular-nums">{t('Total')} {rp(2185000)}</span> : null} />
          <RecordPanelBody>
            <DocumentLines
              priced
              measuredFor="g"
              lines={[
                { item: 'Hair Color Matrix SoColor 60 g', variant: '6N', quantity: '2', unit: 'box', units: ['g', 'tube', 'box'], price: 750000, perBase: `= ${rp(1250)} / g`, hint: '= 1.200 g' },
                { item: 'Kapas', quantity: '2', unit: 'bal', units: ['g', 'bal', 'dus'], price: 45000, perBase: `= ${rp(87)} / g`, measured: '1.040', hint: '≈ 1.000 g' },
                { item: 'Developer Oxidant 6% 1 L', quantity: '7', unit: 'botol', units: ['ml', 'botol'], price: 85000, perBase: `= ${rp(85)} / ml`, hint: '= 7.000 ml' },
              ]}
            />
          </RecordPanelBody>
        </RecordPanel>
        {cost ? null : (
          <DInfoNote variant="info">{t('You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.')}</DInfoNote>
        )}
      </div>
    </DDialog>
  );
}

function AdjustmentDialog({ linked = false }: { linked?: boolean }) {
  const t = useT();
  const q = useQty();
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="lg"
      title={<RecordDialogTitle title={linked ? t('Record material usage for a sale') : t('Adjust stock')} />}
      footer={<RecordDialogFooter saveLabel={t('Post adjustment')} />}
    >
      <div className="space-y-4">
        {linked ? (
          <RecordPanel>
            <RecordSectionLabel>{t('Completed sale')}</RecordSectionLabel>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <DAutocomplete label={t('Transaction')} value="S-20261208-0019" options={[{ value: 'S-20261208-0019', label: 'S-20261208-0019' }]} />
              <DSelect label={t('Service line')} value="l1" options={[{ value: 'l1', label: 'Hair Coloring · Rina' }]} />
            </div>
            <div className="mt-4 overflow-hidden rounded-xl border border-[var(--color-border)]">
              <div className="grid grid-cols-[minmax(0,1fr)_8rem] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
                <span>{t('Materials already recorded')}</span>
                <span className="text-right">{t('Quantity')}</span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_8rem] border-t border-[var(--color-border)] px-3 py-2 text-sm">
                <span>Hair Color Matrix SoColor 60 g · 6N</span>
                <span className="text-right tabular-nums">30 g</span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_8rem] border-t border-[var(--color-border)] px-3 py-2 text-sm">
                <span>Developer Oxidant 6% 1 L</span>
                <span className="text-right tabular-nums">45 ml</span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-[var(--color-text-muted)]">
              {t('The sale is completed, so extra material is recorded as an adjustment linked to this service line. The standard vs actual report includes it.')}
            </p>
          </RecordPanel>
        ) : (
          <RecordPanel>
            <RecordSectionLabel>{t('Document context')}</RecordSectionLabel>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <LocationSelect />
              <DDatePicker label={t('Date')} value="2026-12-09" maxDate="2026-12-09" hint={t('For the record only. Stock changes when the document is posted.')} onChange={() => undefined} />
            </div>
          </RecordPanel>
        )}
        <RecordPanel>
          <div className="grid gap-3 sm:grid-cols-2">
            <DSelect
              label={t('Reason')}
              value={linked ? 'CORRECTION' : 'DAMAGED'}
              options={[
                { value: 'DAMAGED', label: t('Damaged') },
                { value: 'LOST', label: t('Lost') },
                { value: 'INTERNAL_USE', label: t('Internal use') },
                { value: 'CORRECTION', label: t('Correction') },
              ]}
            />
          </div>
          <div className="mt-3">
            <DTextarea
              label={t('Note')}
              value={linked ? 'Rambut tebal, perlu 45 g' : 'Tube bocor saat dibuka'}
              onChange={() => undefined}
              placeholder={t('For example: Tube leaked when opened')}
            />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={linked ? t('Extra material used') : t('Items')} count={1} />
          <RecordPanelBody>
            <DocumentLines
              priced={false}
              lines={[
                linked
                  ? { item: 'Hair Color Matrix SoColor 60 g', variant: '6N', quantity: '15', unit: 'g', units: ['g', 'tube'] }
                  : {
                      item: 'Hair Color Matrix SoColor 60 g',
                      variant: '6N',
                      quantity: '480',
                      unit: 'g',
                      units: ['g', 'tube', 'box'],
                      error: t('Not enough stock: {available} available, {requested} requested.', {
                        available: `${q(420)} g`,
                        requested: `${q(480)} g`,
                      }),
                    },
              ]}
            />
          </RecordPanelBody>
        </RecordPanel>
        {linked ? null : (
          <DInfoNote variant="warning">
            {t('An adjustment cannot take stock below zero. Only sales may go below zero.')}
          </DInfoNote>
        )}
      </div>
    </DDialog>
  );
}

function CompletePriceDialog() {
  const t = useT();
  const lines = [
    { item: 'Hair Color Matrix SoColor 60 g', variant: '6N', qty: '2 box', base: '1.200 g', unit: 'box', price: '750000', perBase: `= ${rp(1250)} / g` },
    { item: 'Developer Oxidant 6% 1 L', variant: '', qty: '3 botol', base: '3.000 ml', unit: 'botol', price: '', perBase: undefined },
  ];
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="xl"
      title={
        <RecordDialogTitle title={t('Complete price')}>
          <span className="font-mono text-sm text-[var(--color-text-muted)]">RCV-2026-0015</span>
          <DocStatus value="WAITING_FOR_PRICE" />
        </RecordDialogTitle>
      }
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DButton variant="ghost" className="mr-auto text-[var(--color-danger)]">{t('Delete draft')}</DButton>
          <DButton variant="secondary">{t('Cancel')}</DButton>
          <DButton disabled>{t('Post receipt')}</DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <DInfoNote variant="info">{t('Fill in the price from the supplier note, then post. Stock increases when you post.')}</DInfoNote>
        <RecordPanel>
          <div className="grid grid-cols-4 gap-3">
            <RecordInfoTile label={t('Recorded by')} value="Sari Wulandari" hint="9 Des 2026 10.42" />
            <RecordInfoTile label={t('Location')} value="Nova Kemang" />
            <RecordInfoTile label={t('Received on')} value="9 Des 2026" />
            <RecordInfoTile label={t('Supplier')} value="Toko Kosmetik Abadi" />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={t('Items')} count={lines.length} />
          <RecordPanelBody>
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.item} className="grid grid-cols-[minmax(0,1fr)_10rem_14rem] items-start gap-3 rounded-xl border border-[var(--color-border)] p-3">
                  <Stacked main={l.item} sub={l.variant || undefined} />
                  <RecordInfoTile label={t('Quantity')} value={l.qty} hint={l.base} />
                  <DCurrencyInput
                    label={t('Price per {unit}', { unit: l.unit })}
                    value={l.price}
                    onValueChange={() => undefined}
                    hint={l.perBase}
                    error={l.price ? undefined : t('Fill in the price. Example: 85000')}
                  />
                </li>
              ))}
            </ul>
          </RecordPanelBody>
        </RecordPanel>
      </div>
    </DDialog>
  );
}

export const stockBoards: Board[] = [
  {
    id: 'L1',
    group: 'Stok',
    title: 'Daftar stok',
    note: 'Menu Persediaan › Stok. Stok, Riwayat, dan Hitung stok adalah tiga halaman terpisah di menu, tanpa tab (PO 2026-12-10). Barang keluar dan Barang masuk di header halaman Stok dan Riwayat. Pengingat item tanpa stok awal; tombol Isi stok awal membuka D2. Metode pelacakan di baris kedua nama item. Kolom Kategori hanya tampil jika ada item berkategori. Kolom Nilai dan ubin Nilai stok hilang tanpa izin biaya.',
    states: ['default', 'empty', 'loading', 'error'],
    costAware: true,
    render: () => <StockListPage />,
  },
  {
    id: 'L2',
    group: 'Stok',
    title: 'Riwayat barang (dialog): titik saldo menjadi minus',
    note: 'Dialog di atas halaman Stok (PO 2026-12-10: aksi memakai dialog, bukan halaman baru), dibuka dari aksi baris Lihat riwayat barang dan dari tab Stok di Katalog. Waktu memakai format tanggal dan jam dari pengaturan Bisnis. Lokasi ada di deskripsi, bukan kolom. Sumber, jasa, karyawan, pencatat, saldo berjalan; DBadge "Mulai minus" pada pergerakan yang membuat saldo minus.',
    costAware: true,
    render: () => <StockCardPage />,
  },
  {
    id: 'D1',
    group: 'Riwayat',
    title: 'Riwayat: semua yang tercatat',
    note: 'Menu Persediaan › Riwayat (halaman sendiri): stok awal, barang masuk, barang keluar, dan hitung stok yang sudah selesai. Aksi ada di header halaman, bukan di tabel. Status Tersimpan atau Harga belum diisi; aksi Lengkapi harga untuk pengguna dengan izin biaya.',
    states: ['default', 'empty', 'loading', 'error'],
    costAware: true,
    render: () => <DocumentsPage />,
  },
  {
    id: 'D2',
    group: 'Riwayat',
    title: 'Stok awal',
    note: 'DDialog xl, pola RecordPanel seperti Pengeluaran. Tanggal hanya keterangan (PO 2026-12-10): default hari ini, tidak boleh tanggal masa depan, stok bergerak saat posting. Satu saldo awal per item per lokasi (PO 2026-12-09): item yang sudah punya saldo awal, termasuk yang Menunggu harga, tidak muncul di pilihan item; koreksi lewat Penyesuaian. Biaya per satuan dikonversi ke biaya per satuan dasar. Tanpa izin biaya: tombol menjadi Simpan, menunggu harga.',
    costAware: true,
    render: () => (
      <DocumentsPage>
        <OpeningBalanceDialog />
      </DocumentsPage>
    ),
  },
  {
    id: 'D3',
    group: 'Riwayat',
    title: 'Barang masuk (box, bal ≈, botol)',
    note: 'Penerimaan tanpa PO. Tanggal terima hanya keterangan; stok bertambah saat posting. Pemasok hanya tampil dengan INVENTORY_PURCHASING. Satuan apa pun; jumlah terukur untuk satuan perkiraan. Tanpa izin biaya: harga tidak tampil dan tombol menjadi Simpan, menunggu harga.',
    costAware: true,
    render: () => (
      <DocumentsPage>
        <ReceiptDialog />
      </DocumentsPage>
    ),
  },
  {
    id: 'D6',
    group: 'Riwayat',
    title: 'Lengkapi harga barang masuk yang harganya belum diisi',
    note: 'Penerimaan manual dari pengguna tanpa izin biaya tersimpan dengan status Menunggu harga. Pengguna dengan izin biaya mengisi harga lalu posting; stok bertambah saat posting. Tombol Posting nonaktif sampai semua harga terisi.',
    render: () => (
      <DocumentsPage>
        <CompletePriceDialog />
      </DocumentsPage>
    ),
  },
  {
    id: 'D4',
    group: 'Riwayat',
    title: 'Barang keluar dengan alasan, ditolak karena stok kurang',
    note: 'Barang keluar: hanya mengurangi stok (tidak ada pilihan Tambah stok; kelebihan stok dibetulkan lewat Hitung stok). Alasan wajib: Rusak, Hilang, Dipakai sendiri, Koreksi. Error inline di Jumlah saat barang keluar akan membuat stok minus.',
    render: () => (
      <DocumentsPage>
        <AdjustmentDialog />
      </DocumentsPage>
    ),
  },
  {
    id: 'D5',
    group: 'Riwayat',
    title: 'Barang keluar terhubung ke baris jasa (setelah transaksi selesai)',
    note: 'Pemakaian bahan tambahan setelah transaksi selesai dicatat sebagai penyesuaian dengan referensi transaksi dan baris jasa. Butuh izin inventory:adjust; transaksinya tidak berubah.',
    render: () => (
      <DocumentsPage>
        <AdjustmentDialog linked />
      </DocumentsPage>
    ),
  },
];
