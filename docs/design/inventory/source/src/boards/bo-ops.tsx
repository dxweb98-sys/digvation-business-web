import {
  DButton,
  DConfirmDialog,
  DConnectionError,
  DCurrencyInput,
  DDataTable,
  DDatePicker,
  DDecimalInput,
  DDialog,
  DInfoNote,
  DInput,
  DRadio,
  DSelect,
  DSelectFilter,
  DTextarea,
  type TableColumn,
} from '@digvation/ui';
import { CheckCircle2, ClipboardCheck, Download, Eye, FileSpreadsheet, Pencil, Plus, Trash2, Truck, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { BackofficePage, BackofficePageHeader, BackofficeShell } from '../kit/shells';
import { StockHub } from './bo-stock';
import { rp, useBoard, useQty, useT } from '../kit/i18n';
import { counts, purchaseOrders, suppliers, type CountDoc, type PurchaseOrder } from '../kit/data';
import {
  DocStatus,
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
  RecordSectionLabel,
  Stacked,
} from '../kit/ui';
import type { Board } from '../kit/viewer';

/* ---------------- stock counts ---------------- */

function CountsPage({ dialog }: { dialog?: ReactNode }) {
  const t = useT();
  const { cost, state } = useBoard();
  const columns: TableColumn<CountDoc>[] = [
    { key: 'date', label: t('Date'), render: (c) => <span className="whitespace-nowrap">{c.date}</span> },
    { key: 'scope', label: t('Counted items'), render: (c) => <Stacked main={c.scope} sub={<span className="font-mono whitespace-nowrap">{c.number}</span>} /> },
    { key: 'status', label: t('Status'), render: (c) => <span className="whitespace-nowrap"><DocStatus value={c.status} /></span> },
    { key: 'progress', label: t('Progress'), render: (c) => <span className="whitespace-nowrap">{t('{counted} of {total} items', { counted: c.counted, total: c.items })}</span> },
    {
      key: 'counter',
      label: t('Counted by'),
      render: (c) => <Stacked main={c.counter} sub={c.poster ? `${t('Posted by')}: ${c.poster}` : undefined} />,
    },
    ...(cost
      ? [
          {
            key: 'variance',
            label: t('Variance value'),
            align: 'right' as const,
            render: (c: CountDoc) =>
              c.varianceValue === undefined ? (
                '—'
              ) : (
                <span className="block text-right whitespace-nowrap">
                  <span className="block font-medium tabular-nums">{rp(c.varianceValue)}</span>
                  {c.usedValue !== undefined ? (
                    <span className="block text-xs text-[var(--color-text-muted)]">{`${t('Used value')}: ${rp(c.usedValue)}`}</span>
                  ) : null}
                </span>
              ),
          },
        ]
      : []),
  ];
  return (
    <StockHub tab="counts" dialog={dialog}>
      {state === 'error' ? (
        <DConnectionError title={t('Could not load stock counts.')} message={t('Try loading the stock count list again.')} onRetry={() => undefined} />
      ) : (
        <DDataTable
          columns={columns}
          data={state === 'default' ? counts : []}
          loading={state === 'loading'}
          rowKey="number"
          filters={
            <DSelectFilter
              label={t('Status')}
              placeholder={t('All statuses')}
              options={['COUNTING', 'POSTED', 'CANCELLED'].map((value) => ({
                value,
                label: t({ COUNTING: 'Counting', POSTED: 'Posted', CANCELLED: 'Cancelled' }[value]!),
              }))}
            />
          }
          headerActions={<DButton leftIcon={<Plus aria-hidden="true" className="size-4" />}>{t('Start stock count')}</DButton>}
          actions={[
            { label: t('Continue counting'), icon: <Pencil aria-hidden="true" className="size-4" />, onClick: () => undefined, show: (c) => c.status === 'COUNTING' || c.status === 'DRAFT' },
            { label: t('View stock count'), icon: <Eye aria-hidden="true" className="size-4" />, onClick: () => undefined },
          ]}
          pagination={{ page: 1, pageSize: 20, total: state === 'default' ? counts.length : 0 }}
          emptyMessage={t('No stock count yet. Click Start stock count to count the first items.')}
        />
      )}
    </StockHub>
  );
}

interface CountRow {
  item: string;
  unit: string;
  counted: string;
  time: string;
  by: string;
  system?: number;
  base: string;
  periodic?: boolean;
  cost: number;
}

const countRows: CountRow[] = [
  { item: 'Hair Color Matrix SoColor 60 g · 5N', unit: 'tube', counted: '20', time: '9 Des 2026 09.12', by: 'Sari Wulandari', system: 1250, base: 'g', cost: 1250 },
  { item: 'Hair Color Matrix SoColor 60 g · 6N', unit: 'tube', counted: '7', time: '9 Des 2026 09.14', by: 'Sari Wulandari', system: 420, base: 'g', cost: 1250 },
  { item: 'Hair Color Matrix SoColor 60 g · 7N', unit: 'g', counted: '0', time: '9 Des 2026 09.15', by: 'Sari Wulandari', system: -15, base: 'g', cost: 1250 },
  { item: 'Developer Oxidant 6% 1 L', unit: 'ml', counted: '3.250', time: '9 Des 2026 09.20', by: 'Sari Wulandari', system: 3400, base: 'ml', cost: 85 },
  { item: 'Shampoo Sachet 10 ml', unit: 'pcs', counted: '300', time: '9 Des 2026 09.31', by: 'Sari Wulandari', system: 380, base: 'pcs', periodic: true, cost: 1500 },
  { item: 'Keratin Treatment Cream 500 ml', unit: 'ml', counted: '', time: '', by: '', base: 'ml', cost: 640 },
  { item: 'Kapas', unit: 'g', counted: '', time: '', by: '', base: 'g', cost: 90, periodic: true },
  { item: 'Pomade Nova Hold 80 g', unit: 'pcs', counted: '', time: '', by: '', base: 'pcs', cost: 42000 },
];

function countedBase(row: CountRow) {
  const n = Number(row.counted.replace('.', ''));
  return row.unit === 'tube' ? n * 60 : n;
}

function CountSteps({ step }: { step: 1 | 2 | 3 }) {
  const t = useT();
  const labels = [t('Count'), t('Check the difference'), t('Complete')];
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label={t('Stock count')}>
      {labels.map((label, i) => {
        const n = i + 1;
        const current = n === step;
        const done = n < step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-current={current ? 'step' : undefined}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-medium whitespace-nowrap ${
                current
                  ? 'border-[var(--color-brand)] bg-[var(--color-brand-soft,transparent)] text-[var(--color-brand)]'
                  : done
                    ? 'border-[var(--color-border)] text-[var(--color-text)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
              }`}
            >
              <span className="tabular-nums">{n}</span>
              {label}
            </span>
            {n < labels.length ? <span aria-hidden="true" className="text-[var(--color-text-muted)]">›</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

function CountShell({ status, step, children, actions }: { status: string; step: 1 | 2 | 3; children: ReactNode; actions?: ReactNode }) {
  const t = useT();
  return (
    <CountsPage
      dialog={
        <DDialog
          open
          onClose={() => undefined}
          size="full"
          title={
            <RecordDialogTitle title={`${t('Stock count')} OPN-2026-0003`}>
              <DocStatus value={status} />
            </RecordDialogTitle>
          }
          description="Nova Kemang · Pewarna, Perawatan"
          footer={<div className="flex flex-wrap justify-end gap-2">{actions ?? <DButton variant="secondary">{t('Close')}</DButton>}</div>}
        >
          <div className="space-y-4">
            <CountSteps step={step} />
            {children}
          </div>
        </DDialog>
      }
    />
  );
}

function CountEntryBoard() {
  const t = useT();
  const columns: TableColumn<CountRow>[] = [
    { key: 'item', label: t('Item'), render: (r) => <span className="font-medium">{r.item}</span> },
    {
      key: 'counted',
      label: t('Counted quantity'),
      render: (r) => (
        <div className="grid w-72 grid-cols-[minmax(0,1fr)_8rem] items-start gap-2">
          <DDecimalInput value={r.counted} scale={4} onValueChange={() => undefined} placeholder="0" aria-label={t('Counted quantity')} />
          <div>
            <DSelect clearable={false} value={r.unit} options={[{ value: r.unit, label: r.unit }]} aria-label={t('Unit of measure')} />
          </div>
        </div>
      ),
    },
    { key: 'time', label: t('Counted at'), render: (r) => (r.time ? <span className="whitespace-nowrap">{r.time}</span> : <span className="text-[var(--color-text-muted)]">{t('Not counted yet')}</span>) },
    { key: 'by', label: t('Counted by'), render: (r) => r.by || '—' },
  ];
  return (
    <CountShell
      status="COUNTING"
      step={1}
      actions={
        <>
          <DButton variant="secondary">{t('Cancel stock count')}</DButton>
          <DButton leftIcon={<ClipboardCheck className="size-4" />}>{t('Finish counting')}</DButton>
        </>
      }
    >
      <DInfoNote variant="info" title={t('System quantities are hidden while counting')}>
        {t('Selling continues. Each item is compared with its balance at the time it was counted, so a sale after counting does not create a false difference.')}
      </DInfoNote>
      <DInfoNote variant="warning">{t('Items without opening stock are not counted. Fill in their opening stock first.')}</DInfoNote>
      <DDataTable
        columns={columns}
        data={countRows}
        rowKey="item"
        searchable
        searchPlaceholder={t('Search item...')}
        emptyMessage={t('No matching items found.')}
      />
      <p className="text-xs text-[var(--color-text-muted)]">{t('{counted} of {total} items counted. Saved automatically.', { counted: 5, total: 8 })}</p>
    </CountShell>
  );
}

function CountReview({ posted }: { posted: boolean }) {
  const t = useT();
  const q = useQty();
  const { cost } = useBoard();
  const rows = countRows.filter((r) => r.counted !== '' && !r.periodic);
  const columns: TableColumn<CountRow>[] = [
    { key: 'item', label: t('Item'), render: (r) => <span className="font-medium">{r.item}</span> },
    { key: 'time', label: t('Counted at'), render: (r) => <span className="whitespace-nowrap">{r.time}</span> },
    { key: 'system', label: t('System at count time'), align: 'right', render: (r) => <span className="tabular-nums">{`${q(r.system ?? 0)} ${r.base}`}</span> },
    { key: 'counted', label: t('Counted'), align: 'right', render: (r) => <span className="tabular-nums">{`${q(countedBase(r))} ${r.base}`}</span> },
    {
      key: 'variance',
      label: t('Difference'),
      align: 'right',
      render: (r) => {
        const d = countedBase(r) - (r.system ?? 0);
        return <span className={`font-semibold tabular-nums ${d < 0 ? 'text-[var(--color-danger)]' : d > 0 ? 'text-[var(--color-success)]' : ''}`}>{`${d > 0 ? '+' : d < 0 ? '−' : ''}${q(Math.abs(d))} ${r.base}`}</span>;
      },
    },
    ...(cost
      ? [
          {
            key: 'value',
            label: t('Difference value'),
            align: 'right' as const,
            render: (r: CountRow) => <span className="tabular-nums">{rp((countedBase(r) - (r.system ?? 0)) * r.cost)}</span>,
          },
        ]
      : []),
  ];
  const periodic = [
    { item: 'Shampoo Sachet 10 ml', opening: 380, received: 0, counted: 300, base: 'pcs', cost: 1500 },
  ];
  return (
    <CountShell
      status={posted ? 'POSTED' : 'COUNTING'}
      step={posted ? 3 : 2}
      actions={
        posted ? null : (
          <>
            <DButton variant="secondary">{t('Back to counting')}</DButton>
            <DButton leftIcon={<CheckCircle2 className="size-4" />}>{t('Post stock count')}</DButton>
          </>
        )
      }
    >
      <div className={`grid gap-3 ${cost ? 'grid-cols-4' : 'grid-cols-3'}`}>
        <RecordInfoTile label={t('Counted by')} value="Sari Wulandari" />
        <RecordInfoTile label={posted ? t('Posted by') : t('Will be posted by')} value="Linda Hartono" hint={posted ? '9 Des 2026 10.05' : undefined} />
        <RecordInfoTile label={t('Items with a difference')} value="3" tone="warning" />
        {cost ? <RecordInfoTile label={t('Total difference value')} value={rp(-56500)} tone="danger" /> : null}
      </div>
      {posted ? (
        <DInfoNote variant="success" title={t('Posted')}>
          {t('Differences were recorded as Count variance movements. A posted stock count cannot be changed.')}
        </DInfoNote>
      ) : null}
      <RecordPanel padded={false}>
        <RecordPanelHeader title={t('Per transaction items')} count={rows.length} />
        <DDataTable columns={columns} data={rows} rowKey="item" emptyMessage={t('No item counted.')} />
      </RecordPanel>
      <RecordPanel padded={false}>
        <RecordPanelHeader title={t('Periodic items')} count={periodic.length} />
        <RecordPanelBody className="space-y-3">
          <p className="text-xs leading-5 text-[var(--color-text-muted)]">
            {t('Usage for the period = opening + received − counted. It is recorded as Periodic usage when you post.')}
          </p>
          {periodic.map((p) => (
            <div key={p.item} className="grid gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-5">
              <Stacked main={p.item} sub={t('Since {date}', { date: '30 Nov 2026' })} />
              <RecordInfoTile label={t('Opening')} value={`${p.opening} ${p.base}`} />
              <RecordInfoTile label={t('Received')} value={`${p.received} ${p.base}`} />
              <RecordInfoTile label={t('Counted')} value={`${p.counted} ${p.base}`} />
              <RecordInfoTile
                label={t('Usage')}
                value={`${p.opening + p.received - p.counted} ${p.base}`}
                hint={cost ? rp((p.opening + p.received - p.counted) * p.cost) : undefined}
              />
            </div>
          ))}
        </RecordPanelBody>
      </RecordPanel>
    </CountShell>
  );
}

function CountPostConfirm() {
  const t = useT();
  return (
    <>
      <CountReview posted={false} />
      <DConfirmDialog
        open
        onClose={() => undefined}
        onConfirm={() => undefined}
        variant="primary"
        title={t('Post stock count {number}?', { number: 'OPN-2026-0003' })}
        message={t('Differences are recorded as stock movements and periodic usage is calculated. A posted stock count cannot be changed. You are posting a count made by {name}.', { name: 'Sari Wulandari' })}
        confirmLabel={t('Post stock count')}
        cancelLabel={t('Cancel')}
      />
    </>
  );
}

/* ---------------- purchasing ---------------- */

function SuppliersPage({ dialog = false }: { dialog?: boolean }) {
  const t = useT();
  const { state } = useBoard();
  type Supplier = (typeof suppliers)[number];
  const columns: TableColumn<Supplier>[] = [
    { key: 'name', label: t('Name'), render: (s) => <span className="font-medium">{s.name}</span> },
    { key: 'phone', label: t('Phone'), render: (s) => s.phone },
    { key: 'note', label: t('Note'), render: (s) => s.note || '—' },
    { key: 'orders', label: t('Purchase orders'), align: 'right', render: (s) => <span className="tabular-nums">{s.orders}</span> },
  ];
  return (
    <BackofficeShell active="suppliers">
      <BackofficePage>
        <BackofficePageHeader eyebrow={t('Inventory')} title={t('Suppliers')} description={t('Who you buy stock from. Used on purchase orders and receipts.')} />
        <section className="mt-6">
          {state === 'error' ? (
            <DConnectionError title={t('Could not load suppliers.')} message={t('Try loading the supplier list again.')} onRetry={() => undefined} />
          ) : (
            <DDataTable
              columns={columns}
              data={state === 'default' ? suppliers : []}
              loading={state === 'loading'}
              rowKey="name"
              searchable
              searchPlaceholder={t('Search supplier...')}
              headerActions={<DButton leftIcon={<Plus aria-hidden="true" className="size-4" />}>{t('Add supplier')}</DButton>}
              actions={[{ label: t('Edit supplier'), icon: <Pencil aria-hidden="true" className="size-4" />, onClick: () => undefined }]}
              pagination={{ page: 1, pageSize: 20, total: state === 'default' ? suppliers.length : 0 }}
              emptyMessage={t('No supplier yet. Click Add supplier to add the first one.')}
            />
          )}
        </section>
      </BackofficePage>
      <DDialog open={dialog} onClose={() => undefined} size="md" title={<RecordDialogTitle title={t('Add supplier')} />} footer={<RecordDialogFooter />}>
        <div className="space-y-3">
          <DInput label={t('Supplier name')} value="Toko Kosmetik Abadi" onChange={() => undefined} placeholder={t('For example: Toko Kosmetik Abadi')} />
          <DInput label={`${t('Phone')} ${t('(optional)')}`} value="0812-8890-1122" onChange={() => undefined} placeholder={t('For example: 0812-3456-7890')} />
          <DTextarea label={`${t('Note')} ${t('(optional)')}`} value="Pewarna dan developer" onChange={() => undefined} />
        </div>
      </DDialog>
    </BackofficeShell>
  );
}

function PurchaseOrdersPage({ children }: { children?: ReactNode }) {
  const t = useT();
  const { cost, state } = useBoard();
  const columns: TableColumn<PurchaseOrder>[] = [
    { key: 'number', label: t('Number'), render: (p) => <span className="font-mono text-xs font-semibold">{p.number}</span> },
    { key: 'supplier', label: t('Supplier'), render: (p) => p.supplier },
    { key: 'status', label: t('Status'), render: (p) => <DocStatus value={p.status} /> },
    { key: 'date', label: t('Order date'), render: (p) => <span className="whitespace-nowrap">{p.date}</span> },
    { key: 'expected', label: t('Expected'), render: (p) => <span className="whitespace-nowrap">{p.expected}</span> },
    { key: 'lines', label: t('Items'), align: 'right', render: (p) => <span className="tabular-nums">{p.lines}</span> },
    ...(cost ? [{ key: 'total', label: t('Total'), align: 'right' as const, render: (p: PurchaseOrder) => <span className="whitespace-nowrap font-medium tabular-nums">{rp(p.total)}</span> }] : []),
  ];
  return (
    <BackofficeShell active="purchase-orders">
      <BackofficePage>
        <BackofficePageHeader eyebrow={t('Inventory')} title={t('Purchase orders')} description={t('Order stock from a supplier, then receive it in one or more deliveries.')} />
        <section className="mt-6">
          {state === 'error' ? (
            <DConnectionError title={t('Could not load purchase orders.')} message={t('Try loading the purchase order list again.')} onRetry={() => undefined} />
          ) : (
            <DDataTable
              columns={columns}
              data={state === 'default' ? purchaseOrders : []}
              loading={state === 'loading'}
              rowKey="number"
              searchable
              searchPlaceholder={t('Search number or supplier...')}
              filters={
                <DSelectFilter
                  label={t('Status')}
                  placeholder={t('All statuses')}
                  options={[
                    { value: 'DRAFT', label: t('Draft') },
                    { value: 'ORDERED', label: t('Ordered') },
                    { value: 'PARTIALLY_RECEIVED', label: t('Partly received') },
                    { value: 'RECEIVED', label: t('Received') },
                    { value: 'CANCELLED', label: t('Cancelled') },
                  ]}
                />
              }
              headerActions={<DButton leftIcon={<Plus aria-hidden="true" className="size-4" />}>{t('Create purchase order')}</DButton>}
              actions={[
                { label: t('Receive stock'), icon: <Truck aria-hidden="true" className="size-4" />, onClick: () => undefined, show: (p) => p.status === 'ORDERED' || p.status === 'PARTIALLY_RECEIVED' },
                { label: t('View purchase order'), icon: <Eye aria-hidden="true" className="size-4" />, onClick: () => undefined },
              ]}
              pagination={{ page: 1, pageSize: 20, total: state === 'default' ? purchaseOrders.length : 0 }}
              emptyMessage={t('No purchase order yet. Click Create purchase order to order stock from a supplier.')}
            />
          )}
        </section>
      </BackofficePage>
      {children}
    </BackofficeShell>
  );
}

function PurchaseOrderEditor() {
  const t = useT();
  const { cost } = useBoard();
  const lines = [
    { item: 'Keratin Treatment Cream 500 ml', variant: '', quantity: '2', unit: 'jar', units: ['ml', 'jar'], price: 320000 },
    { item: 'Hair Color Matrix SoColor 60 g', variant: '7N', quantity: '1', unit: 'box', units: ['g', 'tube', 'box'], price: 750000 },
  ];
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="xl"
      title={
        <RecordDialogTitle title={t('Purchase order')}>
          <span className="font-mono text-sm text-[var(--color-text-muted)]">PO-2026-0009</span>
          <DocStatus value="DRAFT" />
        </RecordDialogTitle>
      }
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DButton variant="ghost" className="mr-auto text-[var(--color-danger)]">{t('Cancel purchase order')}</DButton>
          <DButton variant="secondary">{t('Save draft')}</DButton>
          <DButton>{t('Mark as ordered')}</DButton>
        </div>
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <RecordSectionLabel>{t('Order context')}</RecordSectionLabel>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <DSelect label={t('Supplier')} value="keratin" options={[{ value: 'keratin', label: 'PT Keratin Indonesia' }]} />
            <DSelect label={t('Deliver to')} value="kemang" options={[{ value: 'kemang', label: 'Nova Kemang' }]} />
            <DDatePicker label={`${t('Expected')} ${t('(optional)')}`} value="2026-12-12" onChange={() => undefined} />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={t('Items')} count={lines.length} trailing={cost ? <span className="text-sm font-semibold tabular-nums">{t('Total')} {rp(1390000)}</span> : null} />
          <RecordPanelBody className="space-y-3">
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.item} className="rounded-xl border border-[var(--color-border)] p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_8rem_auto] items-start gap-3">
                    <DSelect label={t('Item')} value={l.item} options={[{ value: l.item, label: l.item }]} />
                    {l.variant ? (
                      <DSelect label={t('Variant')} value={l.variant} options={[{ value: l.variant, label: l.variant }]} />
                    ) : (
                      <div aria-hidden="true" />
                    )}
                    <DButton variant="ghost" size="sm" aria-label={t('Remove item')} className="mt-6">
                      <Trash2 className="size-4" aria-hidden="true" />
                    </DButton>
                  </div>
                  <div className={`mt-3 grid items-start gap-3 ${cost ? 'grid-cols-[8rem_9rem_14rem_minmax(0,1fr)]' : 'grid-cols-[8rem_9rem]'}`}>
                    <DDecimalInput label={t('Quantity')} value={l.quantity} scale={4} onValueChange={() => undefined} />
                    <DSelect label={t('Unit of measure')} value={l.unit} options={l.units.map((u) => ({ value: u, label: u }))} />
                    {cost ? <DCurrencyInput label={t('Price per {unit}', { unit: l.unit })} value={String(l.price)} onValueChange={() => undefined} /> : null}
                    {cost ? (
                      <div className="text-right">
                        <p className="text-xs font-medium text-[var(--color-text-muted)]">{t('Line total')}</p>
                        <p className="mt-2.5 text-sm font-semibold tabular-nums">{rp(l.price * Number(l.quantity))}</p>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            <DButton variant="outline" size="sm" leftIcon={<Plus className="size-4" />}>{t('Add item')}</DButton>
          </RecordPanelBody>
        </RecordPanel>
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {t('Order in any unit of the item. Stock changes only when the delivery is received.')}
        </p>
      </div>
    </DDialog>
  );
}

function ReceiveAgainstOrder() {
  const t = useT();
  const rows = [
    { item: 'Hair Color Matrix SoColor 60 g · 6N', ordered: '2 box', received: '1 box', receivedBase: '600 g', now: '10', unit: 'tube', units: ['g', 'tube', 'box'], hint: t('= {amount}, completes this line', { amount: '600 g' }) },
    { item: 'Developer Oxidant 6% 1 L', ordered: '10 botol', received: '5 botol', receivedBase: '5.000 ml', now: '3', unit: 'botol', units: ['ml', 'botol'], hint: t('{amount} still open after this receipt', { amount: '2 botol' }) },
    { item: 'Shampoo Sachet 10 ml', ordered: '2 karton', received: '0', receivedBase: '0 pcs', now: '0', unit: 'karton', units: ['pcs', 'pack', 'karton'], hint: t('Not delivered yet') },
  ];
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="xl"
      title={
        <RecordDialogTitle title={t('Receive from purchase order')}>
          <span className="font-mono text-sm text-[var(--color-text-muted)]">PO-2026-0008</span>
          <DocStatus value="PARTIALLY_RECEIVED" />
        </RecordDialogTitle>
      }
      footer={<RecordDialogFooter saveLabel={t('Post receipt')} />}
    >
      <div className="space-y-4">
        <RecordPanel>
          <div className="grid gap-3 sm:grid-cols-3">
            <RecordInfoTile label={t('Supplier')} value="Toko Kosmetik Abadi" />
            <RecordInfoTile label={t('Deliver to')} value="Nova Kemang" />
            <DDatePicker label={t('Received on')} value="2026-12-09" onChange={() => undefined} />
          </div>
        </RecordPanel>
        <RecordPanel padded={false}>
          <RecordPanelHeader title={t('Items')} count={rows.length} />
          <RecordPanelBody>
            <ul className="space-y-3">
              {rows.map((r) => (
                <li key={r.item} className="rounded-xl border border-[var(--color-border)] p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_9rem_8rem_9rem] items-start gap-3">
                    <Stacked main={r.item} sub={t('Ordered {ordered}', { ordered: r.ordered })} />
                    <RecordInfoTile label={t('Received so far')} value={r.received} hint={r.receivedBase} />
                    <DDecimalInput label={t('Receive now')} value={r.now} scale={4} onValueChange={() => undefined} />
                    <DSelect label={t('Unit of measure')} value={r.unit} options={r.units.map((u) => ({ value: u, label: u }))} />
                  </div>
                  <p className="mt-1.5 text-right text-xs text-[var(--color-text-muted)]">{r.hint}</p>
                </li>
              ))}
            </ul>
          </RecordPanelBody>
        </RecordPanel>
        <DInfoNote variant="info">
          {t('Receive any part of the order, in any unit. The order becomes Received when every line is complete.')}{' '}
          {t('The price comes from the purchase order.')}
        </DInfoNote>
      </div>
    </DDialog>
  );
}

/* ---------------- import ---------------- */

function StockBackdrop({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <BackofficeShell active="stock">
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={t('Inventory')}
          title={t('Stock')}
          description={t('Stock balance per item at the active location, from every recorded movement.')}
        />
      </BackofficePage>
      {children}
    </BackofficeShell>
  );
}

function ImportDialog({ result, kind = 'profiles' }: { result: boolean; kind?: 'profiles' | 'opening' }) {
  const t = useT();
  const errors =
    kind === 'opening'
      ? [
          { row: 7, column: 'kode_item', problem: t('This item already has an opening balance at this location. Use an adjustment to change the quantity.') },
          { row: 19, column: 'jumlah', problem: t('Quantity must be a number with up to 4 decimals. Example: 0,5') },
          { row: 31, column: 'kode_item', problem: t('Item code "{code}" is not in Catalog.', { code: 'HC-65' }) },
        ]
      : [
          { row: 12, column: 'satuan_isi', problem: t('Unit "{unit}" does not exist for this item. Example: fill satuan_isi with g.', { unit: 'tube' }) },
          { row: 19, column: 'jumlah', problem: t('Quantity must be a number with up to 4 decimals. Example: 0,5') },
          { row: 31, column: 'kode_item', problem: t('Item code "{code}" is not in Catalog.', { code: 'HC-65' }) },
        ];
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="xl"
      title={<RecordDialogTitle title={t('Import from spreadsheet')} />}
      footer={
        result ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <DButton variant="ghost" className="mr-auto" leftIcon={<Download className="size-4" />}>{t('Download problem list')}</DButton>
            <DButton variant="secondary">{t('Choose another file')}</DButton>
            <DButton>{t('Import {count} rows', { count: 43 })}</DButton>
          </div>
        ) : (
          <RecordDialogFooter saveLabel={t('Check file')} />
        )
      }
    >
      <div className="space-y-4">
        <RecordPanel>
          <RecordSectionLabel>{t('What to import')}</RecordSectionLabel>
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {[
              { title: t('Stock profiles'), body: t('Tracking, measure, packaging units, and minimum stock per item or variant.'), checked: kind === 'profiles' },
              { title: t('Opening balances'), body: t('Quantity and cost per item and location.'), checked: kind === 'opening' },
              { title: t('Service materials'), body: t('Materials, quantity, and unit per service.'), checked: false },
            ].map((o) => (
              <label key={o.title} className={`flex items-start gap-3 rounded-xl border p-3.5 ${o.checked ? 'border-[var(--color-brand)] bg-[var(--color-brand)]/5' : 'border-[var(--color-border)]'}`}>
                <DRadio checked={o.checked} onChange={() => undefined} className="mt-0.5" />
                <span>
                  <span className="block text-sm font-semibold">{o.title}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">{o.body}</span>
                </span>
              </label>
            ))}
          </div>
        </RecordPanel>
        {result ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <RecordInfoTile label={t('Rows read')} value="46" />
              <RecordInfoTile label={t('Ready to import')} value="43" />
              <RecordInfoTile label={t('Rows with a problem')} value="3" tone="danger" hint={t('Fix them in the file, or import the ready rows now.')} />
            </div>
            <RecordPanel padded={false}>
              <RecordPanelHeader title={t('Rows with a problem')} count={errors.length} />
              <DDataTable
                columns={[
                  { key: 'row', label: t('Row'), render: (e: (typeof errors)[number]) => <span className="tabular-nums">{e.row}</span> },
                  { key: 'column', label: t('Column'), render: (e: (typeof errors)[number]) => <span className="font-mono text-xs">{e.column}</span> },
                  { key: 'problem', label: t('Problem'), render: (e: (typeof errors)[number]) => e.problem },
                ]}
                data={errors}
                rowKey="row"
              />
            </RecordPanel>
            {kind === 'profiles' ? (
            <DInfoNote variant="warning" title={t('Service materials check')}>
              {t('{count} services use materials without a stock profile, so those materials will not reduce stock: {list}.', {
                count: 2,
                list: 'Hair Spa (Masker Rambut 1 kg), Creambath (Krim Creambath)',
              })}
            </DInfoNote>
            ) : null}
          </>
        ) : (
          <RecordPanel>
            <div className="flex flex-col items-center rounded-xl border border-dashed border-[var(--color-border)] px-6 py-8 text-center">
              <Upload className="size-6 text-[var(--color-brand)]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">{t('Drop an .xlsx or .csv file here, or click to choose')}</p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('Use the template so the columns match.')}</p>
              <DButton variant="outline" size="sm" className="mt-3" leftIcon={<FileSpreadsheet className="size-4" />}>
                {t('Download template')}
              </DButton>
            </div>
          </RecordPanel>
        )}
      </div>
    </DDialog>
  );
}

/* ---------------- finance expense ---------------- */

function ExpenseBoard() {
  const t = useT();
  return (
    <BackofficeShell active="expenses">
      <BackofficePage>
        <BackofficePageHeader eyebrow={t('Finance')} title={t('Expenses')} description={t('Record, review, and approve Finance expenses.')} />
      </BackofficePage>
      <DDialog open onClose={() => undefined} size="lg" title={<RecordDialogTitle title={t('Record expense')} />} footer={<RecordDialogFooter />}>
        <div className="space-y-4">
          <RecordPanel>
            <RecordSectionLabel>{t('Expense context')}</RecordSectionLabel>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <DSelect label={t('Selling location')} value="kemang" options={[{ value: 'kemang', label: 'Nova Kemang' }]} />
              <DDatePicker label={t('Date')} value="2026-12-09" onChange={() => undefined} />
            </div>
          </RecordPanel>
          <RecordPanel>
            <RecordSectionLabel>{t('Payment source')}</RecordSectionLabel>
            <div className="mt-4 space-y-3">
              <DSelect label={t('Source financial account')} value="bca" options={[{ value: 'bca', label: 'BCA Operasional' }]} />
              <div className="grid gap-3 sm:grid-cols-2">
                <DSelect
                  label={t('Category')}
                  value="INVENTORY_PURCHASE"
                  options={[
                    { value: 'OPERATIONS', label: t('Operations') },
                    { value: 'TRANSPORT', label: t('Transport') },
                    { value: 'SUPPLIES', label: t('Supplies') },
                    { value: 'INVENTORY_PURCHASE', label: t('Stock purchase') },
                    { value: 'OTHER', label: t('Other') },
                  ]}
                />
                <DCurrencyInput label={t('Amount')} value="2185000" onValueChange={() => undefined} placeholder={t('For example, 150000')} />
              </div>
              <DSelect
                label={`${t('Stock reference')} ${t('(optional)')}`}
                value="RCV-2026-0014"
                clearable
                options={[
                  { value: 'RCV-2026-0014', label: 'RCV-2026-0014 · Toko Kosmetik Abadi' },
                  { value: 'PO-2026-0008', label: 'PO-2026-0008 · Toko Kosmetik Abadi' },
                ]}
                hint={t('Link the receipt or purchase order this payment is for.')}
              />
              <DInfoNote variant="info">
                {t('This expense records the payment only. Stock increases from the receipt, not from the expense.')}
              </DInfoNote>
            </div>
          </RecordPanel>
          <RecordPanel>
            <DTextarea
              label={`${t('Description')} ${t('(optional)')}`}
              value="Bayar nota RCV-2026-0014"
              onChange={() => undefined}
              placeholder={t('For example, Operational supplies purchase')}
            />
          </RecordPanel>
        </div>
      </DDialog>
    </BackofficeShell>
  );
}

export const opsBoards: Board[] = [
  {
    id: 'C1',
    group: 'Hitung stok',
    title: 'Daftar stok opname',
    note: 'Menu Persediaan › Hitung stok (halaman sendiri). Status Sedang dihitung, Selesai, Dibatalkan. Kolom Nilai selisih (kurang atau lebih) dan Nilai terpakai (barang periodik) dipisah supaya pemakaian tidak terlihat seperti kehilangan. Penghitung dan yang menyelesaikan bisa berbeda.',
    states: ['default', 'empty', 'loading', 'error'],
    costAware: true,
    render: () => <CountsPage />,
  },
  {
    id: 'C2',
    group: 'Hitung stok',
    title: 'Menghitung: jumlah dan waktu hitung per item',
    note: 'Dialog di atas halaman Hitung stok (PO 2026-12-10: aksi memakai dialog), langkah 1 dari 3. Jumlah sistem disembunyikan saat menghitung. Waktu hitung per item dicatat otomatis. Item yang belum punya stok awal tidak ikut dihitung (PO 2026-12-10).',
    render: () => <CountEntryBoard />,
  },
  {
    id: 'C3',
    group: 'Hitung stok',
    title: 'Tinjau selisih (jumlah dan nilai)',
    note: 'Dialog yang sama, langkah 2 dari 3, untuk pengguna yang boleh menyelesaikan hitung stok. Saldo sistem pada waktu hitung vs hasil hitung; barang periodik menghitung yang terpakai. Nilai hilang tanpa izin biaya.',
    costAware: true,
    render: () => <CountReview posted={false} />,
  },
  {
    id: 'C4',
    group: 'Hitung stok',
    title: 'Konfirmasi posting (pemosting berbeda dari penghitung)',
    note: 'DConfirmDialog menyebut nama penghitung.',
    render: () => <CountPostConfirm />,
  },
  {
    id: 'C5',
    group: 'Hitung stok',
    title: 'Stok opname terposting (hanya baca)',
    note: 'Dialog yang sama, langkah 3 dari 3, selesai. Tanpa aksi; badge Selesai dan yang menyelesaikan tercatat.',
    costAware: true,
    render: () => <CountReview posted />,
  },
  {
    id: 'U1',
    group: 'Pembelian',
    title: 'Daftar pemasok',
    note: 'Hanya dengan INVENTORY_PURCHASING. DDataTable sederhana.',
    states: ['default', 'empty', 'loading', 'error'],
    render: () => <SuppliersPage />,
  },
  {
    id: 'U2',
    group: 'Pembelian',
    title: 'Tambah pemasok',
    note: 'DDialog md: nama, telepon, catatan.',
    render: () => <SuppliersPage dialog />,
  },
  {
    id: 'U3',
    group: 'Pembelian',
    title: 'Daftar pesanan pembelian',
    note: 'Status DRAFT → ORDERED → PARTIALLY_RECEIVED → RECEIVED, atau CANCELLED. Aksi Terima stok hanya untuk Dipesan dan Diterima sebagian.',
    states: ['default', 'empty', 'loading', 'error'],
    costAware: true,
    render: () => <PurchaseOrdersPage />,
  },
  {
    id: 'U4',
    group: 'Pembelian',
    title: 'Pesanan pembelian (draf)',
    note: 'Satuan apa pun per baris (jar, box). Aksi: Simpan draf, Tandai dipesan, Batalkan.',
    costAware: true,
    render: () => (
      <PurchaseOrdersPage>
        <PurchaseOrderEditor />
      </PurchaseOrdersPage>
    ),
  },
  {
    id: 'U5',
    group: 'Pembelian',
    title: 'Terima dari PO: sebagian, satuan lain',
    note: 'Dipesan 2 box, diterima 10 tube = 600 g. Sisa baris tetap terbuka.',
    render: () => (
      <PurchaseOrdersPage>
        <ReceiveAgainstOrder />
      </PurchaseOrdersPage>
    ),
  },
  {
    id: 'I1',
    group: 'Impor',
    title: 'Impor: pilih jenis dan file',
    note: 'Dibuka dari Stok › Impor. Tiga jenis: profil stok, saldo awal, bahan layanan (Catalog).',
    render: () => (
      <StockBackdrop>
        <ImportDialog result={false} />
      </StockBackdrop>
    ),
  },
  {
    id: 'I2',
    group: 'Impor',
    title: 'Impor: kesalahan per baris dan cek bahan layanan',
    note: 'Contoh perbaikan di setiap pesan. Peringatan jasa yang memakai bahan tanpa profil stok.',
    render: () => (
      <StockBackdrop>
        <ImportDialog result />
      </StockBackdrop>
    ),
  },
  {
    id: 'I3',
    group: 'Impor',
    title: 'Impor saldo awal: item yang sudah punya saldo awal',
    note: 'Satu saldo awal per item per lokasi (PO 2026-12-09). Baris untuk item yang sudah punya saldo awal di lokasi itu ditolak; baris lain tetap bisa diimpor. Pesan yang sama dipakai API saat saldo awal kedua diposting.',
    render: () => (
      <StockBackdrop>
        <ImportDialog result kind="opening" />
      </StockBackdrop>
    ),
  },
  {
    id: 'F1',
    group: 'Keuangan',
    title: 'Pengeluaran: kategori Pembelian persediaan',
    note: 'Dialog Pengeluaran yang ada + kategori baru dan referensi opsional ke penerimaan atau PO.',
    render: () => <ExpenseBoard />,
  },
];
