import {
  DBadge,
  DButton,
  DDataTable,
  DInfoNote,
  DRangeDatePicker,
  DSelect,
  type TableColumn,
} from '@digvation/ui';
import { ChartNoAxesColumnIncreasing, CircleDollarSign, Download, Hash, PackageCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  AnalyticsDonutChart,
  AnalyticsHorizontalBarChart,
  AnalyticsLineChart,
} from '../kit/analytics-charts';
import { AnalyticsKpiCard } from '../kit/analytics-kpi-card';
import { movementLabel, movements, type Movement } from '../kit/data';
import { rp, useBoard, useQty, useT } from '../kit/i18n';
import { BackofficePage, BackofficePageHeader, BackofficeShell } from '../kit/shells';
import { RecordPanel, RecordPanelBody, RecordPanelHeader, Stacked } from '../kit/ui';
import type { Board } from '../kit/viewer';

/* Markup copied from apps/backoffice/src/features/reporting/ui/{reports-page,report-controls,report-insights,report-records}.tsx */

type Kind = 'money' | 'count' | 'quantity';
interface Kpi {
  label: string;
  value: string;
  kind: Kind;
  tone?: 'danger';
}

const KPI_ICON: Record<Kind, typeof Hash> = { money: CircleDollarSign, count: Hash, quantity: PackageCheck };
const KPI_COLUMNS: Record<number, string> = { 3: 'xl:grid-cols-3', 5: 'xl:grid-cols-5', 6: 'xl:grid-cols-3', 9: 'xl:grid-cols-3' };

/** Report types in the select: the existing catalog, plus Inventory reports where the reader may see them. */
const EXISTING_TYPES = ['Business Performance', 'Transaction Report', 'Catalog Performance', 'Component Usage'];
const INVENTORY_TYPES = [
  'Stock Card Report',
  'Standard vs Actual Usage',
  'Voided After Work Started',
  'Stock Count Variance',
  'Cost of Goods and Gross Margin',
  'Purchasing Report',
];

function ReportControls({ type, filters, period = ['2026-12-01', '2026-12-09'], inventory = true }: { type: string; filters?: ReactNode; period?: [string, string]; inventory?: boolean }) {
  const t = useT();
  const { cost } = useBoard();
  const types = [
    ...EXISTING_TYPES,
    ...(inventory ? INVENTORY_TYPES.filter((label) => cost || label !== 'Cost of Goods and Gross Margin') : []),
  ];
  return (
    <RecordPanel padded={false}>
      <RecordPanelHeader
        title={t('Report & period')}
        trailing={
          <DButton variant="secondary" size="sm" leftIcon={<Download aria-hidden="true" className="size-4" />}>
            {t('Export')}
          </DButton>
        }
      />
      <RecordPanelBody>
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-4">
          <DSelect label={t('Report type')} value={type} options={types.map((label) => ({ value: label, label: t(label) }))} />
          <div className="min-w-0 xl:col-span-2">
            <DRangeDatePicker label={t('Period')} value={{ start: period[0], end: period[1] }} onChange={() => undefined} />
          </div>
          <DSelect label={t('Location')} value="kemang" options={[{ value: 'kemang', label: 'Nova Kemang' }]} />
          {filters}
        </div>
      </RecordPanelBody>
    </RecordPanel>
  );
}

function Kpis({ items }: { items: Kpi[] }) {
  const t = useT();
  return (
    <section aria-label={t('Summary')} className={`grid grid-cols-1 gap-3 md:grid-cols-2 ${KPI_COLUMNS[items.length] ?? 'xl:grid-cols-4'}`}>
      {items.map((kpi) => {
        const Icon = KPI_ICON[kpi.kind];
        return (
          <AnalyticsKpiCard
            key={kpi.label}
            label={t(kpi.label)}
            value={<span className={kpi.tone === 'danger' ? 'text-[var(--color-danger)]' : undefined}>{kpi.value}</span>}
            icon={
              <span className="flex size-8 items-center justify-center rounded-lg bg-[var(--color-accent-sky)] text-[var(--color-brand)]">
                <Icon aria-hidden="true" className="size-4" />
              </span>
            }
          />
        );
      })}
    </section>
  );
}

function Records<T>({ columns, data, rowKey, note, total, pageSize = 10 }: { columns: TableColumn<T>[]; data: T[]; rowKey: (row: T, index: number) => string; note?: string; total?: number; pageSize?: number }) {
  const t = useT();
  const { state } = useBoard();
  return (
    <section aria-label={t('Detailed records')} className="space-y-3">
      <header>
        <h2 className="text-sm font-semibold tracking-tight">{t('Detailed records')}</h2>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('Records for the selected report, period, and filters.')}</p>
      </header>
      {note ? (
        <DInfoNote variant="info" className="max-w-[80ch]">
          {note}
        </DInfoNote>
      ) : null}
      <DDataTable
        rowKey={rowKey}
        loading={state === 'loading'}
        data={state === 'default' ? data : []}
        columns={columns}
        pagination={{ page: 1, pageSize, total: state === 'default' ? (total ?? data.length) : 0 }}
        emptyMessage={t('No report data is available for this period.')}
      />
    </section>
  );
}

function ReportPage({ type, inventory = true, controls, children }: { type: string; inventory?: boolean; controls: ReactNode; children: ReactNode }) {
  const t = useT();
  const { state } = useBoard();
  return (
    <BackofficeShell active="reports" inventory={inventory}>
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={t('Reporting')}
          title={t(type)}
          description={
            inventory
              ? t('Business reports from recorded sales, stock, workforce, and finance activity.')
              : t('Business reports from recorded sales, workforce, and finance activity.')
          }
        />
        <div className="mt-5 space-y-5">
          {controls}
          {state === 'error' ? (
            <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-10 text-center">
              <p className="text-sm text-[var(--color-text-muted)]">{t('Could not load this report.')}</p>
              <DButton variant="secondary">{t('Try again')}</DButton>
            </div>
          ) : (
            children
          )}
        </div>
      </BackofficePage>
    </BackofficeShell>
  );
}

const g = (value: number, unit: string, lang: 'id' | 'en' = 'id') =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US').format(Math.abs(value))} ${unit}`;

/* ---------------- R1 stock card report ---------------- */

function StockCardReport() {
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
      render: (m) => <Stacked main={m.source} sub={m.service ? `${m.service} · ${t('performed by {name}', { name: m.performer! })}` : m.note} />,
    },
    { key: 'actor', label: t('Recorded by'), render: (m) => <span className="whitespace-nowrap">{m.actor}</span> },
    {
      key: 'change',
      label: t('In / out'),
      align: 'right',
      render: (m) => <span className={`font-semibold tabular-nums ${m.change < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}>{g(m.change, 'g')}</span>,
    },
    {
      key: 'balance',
      label: t('Balance'),
      align: 'right',
      render: (m) => (
        <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
          {m.index === firstNegative ? <DBadge variant="danger" className="whitespace-nowrap">{t('Went below zero')}</DBadge> : null}
          <span className={`font-semibold tabular-nums ${m.balance < 0 ? 'text-[var(--color-danger)]' : ''}`}>{q(m.balance)} g</span>
        </span>
      ),
    },
    ...(cost ? [{ key: 'cost', label: t('Cost per unit'), align: 'right' as const, render: (m: Movement) => <span className="whitespace-nowrap tabular-nums">{`${rp(m.unitCost)}/g`}</span> }] : []),
  ];
  const kpis: Kpi[] = [
    { label: 'Opening balance', value: '0 g', kind: 'quantity' },
    { label: 'In', value: '240 g', kind: 'quantity' },
    { label: 'Out', value: '255 g', kind: 'quantity' },
    { label: 'Closing balance', value: '−15 g', kind: 'quantity', tone: 'danger' },
    ...(cost ? [{ label: 'Closing value', value: rp(-18750), kind: 'money' as const, tone: 'danger' as const }] : []),
  ];
  return (
    <ReportPage
      type="Stock Card Report"
      controls={
        <ReportControls
          type="Stock Card Report"
          filters={
            <>
              <DSelect label={t('Item')} value="hc7" options={[{ value: 'hc7', label: 'Hair Color Matrix SoColor 60 g · 7N' }]} />
              <DSelect label={t('Movement')} value="" options={[{ value: '', label: t('All') }]} />
            </>
          }
        />
      }
    >
      <Kpis items={kpis} />
      <Records columns={columns} data={movements.map((m, index) => ({ ...m, index }))} rowKey={(m) => `${m.source}-${m.index}`} />
    </ReportPage>
  );
}

/* ---------------- R2 standard vs actual ---------------- */

interface UsageRow {
  time: string;
  sale: string;
  service: string;
  performer: string;
  material: string;
  standard: number;
  actual: number;
  unit: string;
  cost: number;
  reason?: string;
  adjustment?: string;
}

const usageRows: UsageRow[] = [
  { time: '9 Des 2026 11.20', sale: 'S-20261209-0042', service: 'Hair Coloring', performer: 'Rina', material: 'Hair Color Matrix SoColor 60 g · 7N', standard: 30, actual: 30, unit: 'g', cost: 1250 },
  { time: '9 Des 2026 11.20', sale: 'S-20261209-0042', service: 'Hair Coloring', performer: 'Rina', material: 'Developer Oxidant 6% 1 L', standard: 45, actual: 45, unit: 'ml', cost: 85 },
  { time: '8 Des 2026 16.45', sale: 'S-20261208-0019', service: 'Hair Coloring', performer: 'Rina', material: 'Hair Color Matrix SoColor 60 g · 6N', standard: 30, actual: 45, unit: 'g', cost: 1250, reason: 'Rambut tebal, perlu 45 g', adjustment: 'ADJ-2026-0004' },
  { time: '8 Des 2026 16.45', sale: 'S-20261208-0019', service: 'Hair Coloring', performer: 'Rina', material: 'Developer Oxidant 6% 1 L', standard: 45, actual: 45, unit: 'ml', cost: 85 },
  { time: '8 Des 2026 16.20', sale: 'S-20261208-0018', service: 'Hair Coloring', performer: 'Rina', material: 'Hair Color Matrix SoColor 60 g · 7N', standard: 30, actual: 30, unit: 'g', cost: 1250 },
  { time: '8 Des 2026 16.20', sale: 'S-20261208-0018', service: 'Hair Coloring', performer: 'Rina', material: 'Developer Oxidant 6% 1 L', standard: 45, actual: 45, unit: 'ml', cost: 85 },
  { time: '8 Des 2026 10.10', sale: 'S-20261208-0004', service: 'Hair Coloring', performer: 'Dewi', material: 'Hair Color Matrix SoColor 60 g · 7N', standard: 30, actual: 30, unit: 'g', cost: 1250 },
  { time: '8 Des 2026 10.10', sale: 'S-20261208-0004', service: 'Hair Coloring', performer: 'Dewi', material: 'Developer Oxidant 6% 1 L', standard: 45, actual: 45, unit: 'ml', cost: 85 },
  { time: '7 Des 2026 15.30', sale: 'S-20261207-0021', service: 'Hair Coloring', performer: 'Rina', material: 'Hair Color Matrix SoColor 60 g · 7N', standard: 30, actual: 30, unit: 'g', cost: 1250 },
  { time: '7 Des 2026 13.10', sale: 'S-20261207-0016', service: 'Keratin Treatment', performer: 'Dewi', material: 'Keratin Treatment Cream 500 ml', standard: 100, actual: 120, unit: 'ml', cost: 640, reason: 'Rambut panjang' },
];

function UsageReport() {
  const t = useT();
  const { cost, lang, state } = useBoard();
  const columns: TableColumn<UsageRow>[] = [
    { key: 'time', label: t('Date'), render: (r) => <span className="whitespace-nowrap">{r.time}</span> },
    { key: 'sale', label: t('Transaction'), render: (r) => <Stacked main={r.sale} sub={r.adjustment ? t('Adjusted by {number}', { number: r.adjustment }) : undefined} /> },
    { key: 'service', label: t('Service'), render: (r) => <Stacked main={r.service} sub={t('performed by {name}', { name: r.performer })} /> },
    { key: 'material', label: t('Material'), render: (r) => <span className="block max-w-[16rem] truncate">{r.material}</span> },
    { key: 'standard', label: t('Standard'), align: 'right', render: (r) => <span className="whitespace-nowrap tabular-nums">{`${r.standard} ${r.unit}`}</span> },
    { key: 'actual', label: t('Actual'), align: 'right', render: (r) => <span className="whitespace-nowrap tabular-nums">{`${r.actual} ${r.unit}`}</span> },
    {
      key: 'difference',
      label: t('Difference'),
      align: 'right',
      render: (r) => <span className={`whitespace-nowrap font-semibold tabular-nums ${r.actual > r.standard ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-muted)]'}`}>{g(r.actual - r.standard, r.unit, lang)}</span>,
    },
    { key: 'reason', label: t('Reason'), render: (r) => <span className="block min-w-[9rem]">{r.reason ?? '—'}</span> },
    ...(cost ? [{ key: 'value', label: t('Difference value'), align: 'right' as const, render: (r: UsageRow) => <span className="whitespace-nowrap tabular-nums">{rp((r.actual - r.standard) * r.cost)}</span> }] : []),
  ];
  const kpis: Kpi[] = cost
    ? [
        { label: 'Services with materials', value: '8', kind: 'count' },
        { label: 'Standard usage value', value: rp(353275), kind: 'money' },
        { label: 'Actual usage value', value: rp(403575), kind: 'money' },
        { label: 'Difference value', value: rp(50300), kind: 'money', tone: 'danger' },
      ]
    : [
        { label: 'Services with materials', value: '8', kind: 'count' },
        { label: 'Lines above standard', value: '3', kind: 'count' },
        { label: 'Lines below standard', value: '0', kind: 'count' },
      ];
  const empty = t('No analytics data is available for this period.');
  const format = (value: string) => (cost ? rp(Number(value)) : value);
  return (
    <ReportPage
      type="Standard vs Actual Usage"
      controls={
        <ReportControls
          type="Standard vs Actual Usage"
          filters={
            <>
              <DSelect label={t('Service')} value="" options={[{ value: '', label: t('All') }]} />
              <DSelect label={t('Employee')} value="" options={[{ value: '', label: t('All') }]} />
              <DSelect label={t('Material')} value="" options={[{ value: '', label: t('All') }]} />
            </>
          }
        />
      }
    >
      {state === 'loading' ? null : (
        <>
          <Kpis items={state === 'empty' ? kpis.map((k) => ({ ...k, value: k.kind === 'money' ? rp(0) : '0', tone: undefined })) : kpis} />
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-4 [&>*]:min-w-0">
            <AnalyticsHorizontalBarChart
              title={cost ? t('Difference value by employee') : t('Lines above standard by employee')}
              data={state === 'empty' ? [] : cost ? [{ label: 'Dewi', value: '31550' }, { label: 'Rina', value: '18750' }] : [{ label: 'Dewi', value: '2' }, { label: 'Rina', value: '1' }]}
              formatValue={format}
              emptyMessage={empty}
            />
            <AnalyticsHorizontalBarChart
              title={cost ? t('Difference value by service') : t('Lines above standard by service')}
              data={state === 'empty' ? [] : cost ? [{ label: 'Hair Coloring', value: '37500' }, { label: 'Keratin Treatment', value: '12800' }] : [{ label: 'Hair Coloring', value: '2' }, { label: 'Keratin Treatment', value: '1' }]}
              formatValue={format}
              emptyMessage={empty}
            />
          </section>
        </>
      )}
      <Records
        columns={columns}
        data={usageRows}
        total={15}
        rowKey={(r, i) => `${r.sale}-${i}`}
        note={t('Actual includes material recorded on the service line before completion and adjustments linked to the line afterwards. Periodic and untracked materials are not listed.')}
      />
    </ReportPage>
  );
}

/* ---------------- R3 voided after work started ---------------- */

function VoidedReport() {
  const t = useT();
  const { cost } = useBoard();
  const rows = [
    { time: '9 Des 2026 14.05', sale: 'S-20261209-0051', service: 'Hair Coloring', performer: 'Rina', status: 'In progress', materials: 'Hair Color 7N 30 g, Developer 45 ml', value: 41325, by: 'Sari Wulandari', reason: 'Pelanggan alergi, pewarnaan dihentikan' },
    { time: '6 Des 2026 17.40', sale: 'S-20261206-0033', service: 'Keratin Treatment', performer: 'Dewi', status: 'Completed', materials: 'Keratin Treatment Cream 100 ml', value: 64000, by: 'Sari Wulandari', reason: 'Transaksi dobel' },
  ];
  type Row = (typeof rows)[number];
  const columns: TableColumn<Row>[] = [
    { key: 'time', label: t('Voided at'), render: (r) => <span className="whitespace-nowrap">{r.time}</span> },
    { key: 'sale', label: t('Transaction'), render: (r) => r.sale },
    { key: 'service', label: t('Service'), render: (r) => <Stacked main={r.service} sub={t('performed by {name}', { name: r.performer })} /> },
    { key: 'status', label: t('Work status'), render: (r) => <DBadge variant={r.status === 'Completed' ? 'success' : 'info'}>{t(r.status)}</DBadge> },
    { key: 'materials', label: t('Standard materials, not recorded'), render: (r) => r.materials },
    ...(cost ? [{ key: 'value', label: t('Standard value'), align: 'right' as const, render: (r: Row) => <span className="tabular-nums">{rp(r.value)}</span> }] : []),
    { key: 'by', label: t('Voided by'), render: (r) => <Stacked main={r.by} sub={r.reason} /> },
  ];
  return (
    <ReportPage type="Voided After Work Started" controls={<ReportControls type="Voided After Work Started" filters={<DSelect label={t('Service')} value="" options={[{ value: '', label: t('All') }]} />} />}>
      <Kpis
        items={[
          { label: 'Voided transactions', value: '2', kind: 'count' },
          { label: 'Services voided after work started', value: '2', kind: 'count' },
          ...(cost ? [{ label: 'Standard materials value', value: rp(105325), kind: 'money' as const }] : []),
        ]}
      />
      <Records
        columns={columns}
        data={rows}
        rowKey={(r) => r.sale}
        note={t('A transaction voided before completion does not reduce stock. Its standard materials are listed so stock count differences can be traced.')}
      />
    </ReportPage>
  );
}

/* ---------------- R4 count variance ---------------- */

function CountVarianceReport() {
  const t = useT();
  const { cost, lang } = useBoard();
  const rows = [
    { item: 'Hair Color Matrix SoColor 60 g · 5N', system: '1.310 g', counted: '1.250 g', diff: -60, unit: 'g', value: -75000 },
    { item: 'Hair Color Matrix SoColor 60 g · 6N', system: '360 g', counted: '420 g', diff: 60, unit: 'g', value: 75000 },
    { item: 'Developer Oxidant 6% 1 L', system: '3.900 ml', counted: '3.400 ml', diff: -500, unit: 'ml', value: -42500 },
    { item: 'Pomade Nova Hold 80 g', system: '5 pcs', counted: '3 pcs', diff: -2, unit: 'pcs', value: -84000 },
    { item: 'Hair Spray 200 ml', system: '13 pcs', counted: '12 pcs', diff: -1, unit: 'pcs', value: -45000 },
  ];
  type Row = (typeof rows)[number];
  const columns: TableColumn<Row>[] = [
    { key: 'count', label: t('Stock count'), render: () => <Stacked main="OPN-2026-0002" sub="30 Nov 2026 18.20" /> },
    { key: 'item', label: t('Item'), render: (r) => r.item },
    { key: 'system', label: t('System at count time'), align: 'right', render: (r) => <span className="tabular-nums">{r.system}</span> },
    { key: 'counted', label: t('Counted'), align: 'right', render: (r) => <span className="tabular-nums">{r.counted}</span> },
    {
      key: 'diff',
      label: t('Difference'),
      align: 'right',
      render: (r) => <span className={`font-semibold tabular-nums ${r.diff < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}>{g(r.diff, r.unit, lang)}</span>,
    },
    ...(cost ? [{ key: 'value', label: t('Difference value'), align: 'right' as const, render: (r: Row) => <span className="tabular-nums">{rp(r.value)}</span> }] : []),
    { key: 'people', label: t('Counted by'), render: () => <Stacked main="Sari Wulandari" sub={t('Posted by {name}', { name: 'Linda Hartono' })} /> },
  ];
  return (
    <ReportPage type="Stock Count Variance" controls={<ReportControls type="Stock Count Variance" period={['2026-11-30', '2026-12-09']} />}>
      <Kpis
        items={[
          { label: 'Posted stock counts', value: '1', kind: 'count' },
          { label: 'Items with a difference', value: '5', kind: 'count' },
          ...(cost
            ? [
                { label: 'Shortage value', value: rp(-246500), kind: 'money' as const, tone: 'danger' as const },
                { label: 'Surplus value', value: rp(75000), kind: 'money' as const },
                { label: 'Net difference value', value: rp(-171500), kind: 'money' as const, tone: 'danger' as const },
              ]
            : []),
        ]}
      />
      {cost ? (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <AnalyticsHorizontalBarChart
            title={t('Shortage value by item')}
            data={[
              { label: 'Pomade Nova Hold 80 g', value: '84000' },
              { label: 'Hair Color Matrix SoColor 60 g · 5N', value: '75000' },
              { label: 'Hair Spray 200 ml', value: '45000' },
              { label: 'Developer Oxidant 6% 1 L', value: '42500' },
            ]}
            formatValue={(v) => rp(Number(v))}
            emptyMessage={t('No analytics data is available for this period.')}
          />
        </section>
      ) : null}
      <Records columns={columns} data={rows} rowKey={(r) => r.item} />
    </ReportPage>
  );
}

/* ---------------- R5 cost of goods and gross margin ---------------- */

function MarginReport() {
  const t = useT();
  const rows = [
    { item: 'Hair Coloring', type: 'Service', qty: 7, revenue: 2450000, hpp: 326775 },
    { item: 'Keratin Treatment', type: 'Service', qty: 1, revenue: 600000, hpp: 76800 },
    { item: 'Pomade Nova Hold 80 g', type: 'Product', qty: 9, revenue: 765000, hpp: 378000 },
    { item: 'Shampoo Nova 250 ml', type: 'Product', qty: 6, revenue: 570000, hpp: 312000 },
    { item: 'Hair Serum Argan 50 ml', type: 'Product', qty: 4, revenue: 480000, hpp: 280000 },
    { item: 'Hair Vitamin 30 kapsul', type: 'Product', qty: 5, revenue: 325000, hpp: 190000 },
    { item: 'Hair Spray 200 ml', type: 'Product', qty: 3, revenue: 234000, hpp: 135000 },
  ];
  type Row = (typeof rows)[number];
  const pct = (r: Row) => `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(((r.revenue - r.hpp) / r.revenue) * 100)}%`;
  const columns: TableColumn<Row>[] = [
    { key: 'item', label: t('Item'), render: (r) => <Stacked main={r.item} sub={t(r.type)} /> },
    { key: 'qty', label: t('Quantity sold'), align: 'right', render: (r) => <span className="tabular-nums">{r.qty}</span> },
    { key: 'revenue', label: t('Revenue'), align: 'right', render: (r) => <span className="tabular-nums">{rp(r.revenue)}</span> },
    { key: 'hpp', label: t('Cost of goods (HPP)'), align: 'right', render: (r) => <span className="tabular-nums">{rp(r.hpp)}</span> },
    { key: 'gp', label: t('Gross profit'), align: 'right', render: (r) => <span className="font-semibold tabular-nums">{rp(r.revenue - r.hpp)}</span> },
    { key: 'margin', label: t('Gross margin'), align: 'right', render: (r) => <span className="tabular-nums">{pct(r)}</span> },
  ];
  return (
    <ReportPage
      type="Cost of Goods and Gross Margin"
      controls={<ReportControls type="Cost of Goods and Gross Margin" filters={<DSelect label={t('Item type')} value="" options={[{ value: '', label: t('All') }]} />} />}
    >
      <Kpis
        items={[
          { label: 'Revenue', value: rp(5424000), kind: 'money' },
          { label: 'Cost of goods (HPP)', value: rp(1698575), kind: 'money' },
          { label: 'Gross profit', value: rp(3725425), kind: 'money' },
          { label: 'Gross margin', value: '68,7%', kind: 'count' },
        ]}
      />
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <AnalyticsHorizontalBarChart
          title={t('Gross profit by item')}
          data={rows.map((r) => ({ label: r.item, value: String(r.revenue - r.hpp) })).sort((a, b) => Number(b.value) - Number(a.value)).slice(0, 5)}
          formatValue={(v) => rp(Number(v))}
          emptyMessage={t('No analytics data is available for this period.')}
        />
      </section>
      <Records
        columns={columns}
        data={rows}
        rowKey={(r) => r.item}
        note={t('HPP uses the cost recorded when the stock left. A service uses the materials actually used. Items without stock tracking have no HPP and are not listed.')}
      />
    </ReportPage>
  );
}

/* ---------------- R6 purchasing ---------------- */

function PurchasingReport() {
  const t = useT();
  const { cost } = useBoard();
  const rows = [
    { po: 'PO-2026-0008', supplier: 'Toko Kosmetik Abadi', status: 'Partly received', variant: 'warning' as const, date: '7 Des 2026', ordered: 3070000, received: 1175000, lines: '1 / 3' },
    { po: 'PO-2026-0007', supplier: 'CV Salon Supply Jaya', status: 'Ordered', variant: 'info' as const, date: '6 Des 2026', ordered: 3880000, received: 0, lines: '0 / 2' },
    { po: 'PO-2026-0006', supplier: 'Toko Kosmetik Abadi', status: 'Received', variant: 'success' as const, date: '2 Des 2026', ordered: 1500000, received: 1500000, lines: '2 / 2' },
  ];
  type Row = (typeof rows)[number];
  const columns: TableColumn<Row>[] = [
    { key: 'po', label: t('Purchase order'), render: (r) => <Stacked main={r.po} sub={r.date} /> },
    { key: 'supplier', label: t('Supplier'), render: (r) => r.supplier },
    { key: 'status', label: t('Status'), render: (r) => <DBadge variant={r.variant}>{t(r.status)}</DBadge> },
    { key: 'lines', label: t('Lines received'), align: 'right', render: (r) => <span className="tabular-nums">{r.lines}</span> },
    ...(cost
      ? [
          { key: 'ordered', label: t('Ordered value'), align: 'right' as const, render: (r: Row) => <span className="tabular-nums">{rp(r.ordered)}</span> },
          { key: 'received', label: t('Received value'), align: 'right' as const, render: (r: Row) => <span className="tabular-nums">{rp(r.received)}</span> },
          { key: 'open', label: t('Open value'), align: 'right' as const, render: (r: Row) => <span className="font-semibold tabular-nums">{rp(r.ordered - r.received)}</span> },
        ]
      : []),
  ];
  return (
    <ReportPage type="Purchasing Report" controls={<ReportControls type="Purchasing Report" filters={<DSelect label={t('Supplier')} value="" options={[{ value: '', label: t('All') }]} />} />}>
      <Kpis
        items={
          cost
            ? [
                { label: 'Purchase orders', value: '3', kind: 'count' },
                { label: 'Ordered value', value: rp(8450000), kind: 'money' },
                { label: 'Received value', value: rp(2675000), kind: 'money' },
                { label: 'Open value', value: rp(5775000), kind: 'money' },
                { label: 'Receipts without a purchase order', value: rp(2185000), kind: 'money' },
              ]
            : [
                { label: 'Purchase orders', value: '3', kind: 'count' },
                { label: 'Lines still open', value: '4', kind: 'count' },
                { label: 'Receipts without a purchase order', value: '1', kind: 'count' },
              ]
        }
      />
      {cost ? (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <AnalyticsHorizontalBarChart
            title={t('Ordered value by supplier')}
            data={[
              { label: 'Toko Kosmetik Abadi', value: '4570000' },
              { label: 'CV Salon Supply Jaya', value: '3880000' },
            ]}
            formatValue={(v) => rp(Number(v))}
            emptyMessage={t('No analytics data is available for this period.')}
          />
        </section>
      ) : null}
      <Records
        columns={columns}
        data={rows}
        rowKey={(r) => r.po}
        note={t('Draft and cancelled purchase orders are not counted. Values use the purchase order price.')}
      />
    </ReportPage>
  );
}

/* ---------------- R7, R8 business performance ---------------- */

const trend = [
  ['1 Des', 1250000], ['2 Des', 1480000], ['3 Des', 1120000], ['4 Des', 1560000], ['5 Des', 1390000],
  ['6 Des', 1710000], ['7 Des', 1330000], ['8 Des', 1420000], ['9 Des', 1190000],
].map(([label, value]) => ({ label: String(label), value: String(value) }));

function BusinessPerformance({ inventory }: { inventory: boolean }) {
  const t = useT();
  const { cost } = useBoard();
  const kpis: Kpi[] = inventory
    ? [
        { label: 'Revenue', value: rp(12450000), kind: 'money' },
        { label: 'Transactions', value: '86', kind: 'count' },
        { label: 'Average transaction', value: rp(144767), kind: 'money' },
        { label: 'Items sold', value: '131', kind: 'quantity' },
        ...(cost ? [{ label: 'Cost of goods (HPP)', value: rp(1698575), kind: 'money' as const }] : []),
        ...(cost ? [{ label: 'Gross profit', value: rp(10751425), kind: 'money' as const }] : []),
        { label: 'Operating expenses', value: rp(1850000), kind: 'money' },
        { label: 'Cash spent on stock', value: rp(3685000), kind: 'money' },
        ...(cost ? [{ label: 'Net revenue', value: rp(8901425), kind: 'money' as const }] : []),
      ]
    : [
        { label: 'Revenue', value: rp(12450000), kind: 'money' },
        { label: 'Transactions', value: '86', kind: 'count' },
        { label: 'Average transaction', value: rp(144767), kind: 'money' },
        { label: 'Items sold', value: '131', kind: 'quantity' },
        { label: 'Approved expenses', value: rp(5535000), kind: 'money' },
        { label: 'Net revenue', value: rp(6915000), kind: 'money' },
      ];
  const empty = t('No analytics data is available for this period.');
  return (
    <ReportPage type="Business Performance" inventory={inventory} controls={<ReportControls type="Business Performance" inventory={inventory} />}>
      <Kpis items={kpis} />
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <AnalyticsLineChart
          title={t('Revenue trend')}
          subtitle={`${t('Selected period')}: 1 Des 2026 — 9 Des 2026`}
          data={trend}
          formatValue={(v) => rp(Number(v))}
          emptyMessage={empty}
          pointsLabel={t('data points')}
        />
        <div className="grid min-w-0 content-start gap-4">
          <AnalyticsDonutChart
            title={t('Payment mix')}
            data={[
              { label: t('QRIS'), value: '6200000' },
              { label: t('Cash'), value: '4150000' },
              { label: t('Bank transfer'), value: '2100000' },
            ]}
            emptyMessage={empty}
            totalLabel={t('Total')}
            formatValue={(v) => rp(v)}
          />
          {inventory ? (
            <AnalyticsDonutChart
              title={t('Spending split')}
              data={[
                { label: t('Operating expenses'), value: '1850000' },
                { label: t('Cash spent on stock'), value: '3685000' },
              ]}
              emptyMessage={empty}
              totalLabel={t('Total')}
              formatValue={(v) => rp(v)}
            />
          ) : null}
        </div>
      </section>
      {inventory ? (
        <DInfoNote variant="info" className="max-w-[80ch]">
          {t('Stock purchases are not operating expenses. They are shown as cash spent on stock; their cost reaches the report as HPP when the stock is sold or used.')}{' '}
          {cost ? t('Net revenue is revenue minus HPP and operating expenses.') : t('Gross profit and net revenue use HPP, so they are shown only to users who can see costs.')}
        </DInfoNote>
      ) : null}
    </ReportPage>
  );
}

export const reportBoards: Board[] = [
  {
    id: 'R1',
    group: 'Laporan persediaan',
    title: 'Laporan kartu stok',
    note: 'Jenis laporan baru di halaman Laporan yang ada (ReportControls, AnalyticsKpiCard, DDataTable). Saldo awal, masuk, keluar, saldo akhir; titik saldo menjadi minus. Nilai hanya dengan izin biaya.',
    costAware: true,
    render: () => <StockCardReport />,
  },
  {
    id: 'R2',
    group: 'Laporan persediaan',
    title: 'Pemakaian standar vs aktual (per jasa dan per karyawan)',
    note: 'Peringkat selisih per karyawan dan per jasa (AnalyticsHorizontalBarChart). Baris per bahan; aktual memakai catatan bahan terpakai dan penyesuaian terhubung. Tanpa izin biaya: hitungan baris, bukan nilai.',
    states: ['default', 'empty', 'loading', 'error'],
    costAware: true,
    render: () => <UsageReport />,
  },
  {
    id: 'R3',
    group: 'Laporan persediaan',
    title: 'Batal setelah dikerjakan',
    note: 'Transaksi yang dibatalkan sebelum selesai padahal pekerjaannya sudah dimulai (scope: tanpa pergerakan stok). Bahan standar ditampilkan untuk menelusuri selisih opname.',
    costAware: true,
    render: () => <VoidedReport />,
  },
  {
    id: 'R4',
    group: 'Laporan persediaan',
    title: 'Selisih stok opname',
    note: 'Per stok opname yang diposting: saldo sistem saat dihitung, hasil hitung, selisih, penghitung dan pemosting.',
    costAware: true,
    render: () => <CountVarianceReport />,
  },
  {
    id: 'R5',
    group: 'Laporan persediaan',
    title: 'HPP dan margin kotor per Produk dan Jasa',
    note: 'Hanya untuk pengguna dengan inventory:read-cost; tanpa izin ini jenis laporannya tidak muncul di pilihan.',
    render: () => <MarginReport />,
  },
  {
    id: 'R6',
    group: 'Laporan persediaan',
    title: 'Laporan pembelian',
    note: 'Dengan INVENTORY_PURCHASING. Nilai dipesan, diterima, sisa per PO dan per pemasok; penerimaan tanpa PO terpisah.',
    costAware: true,
    render: () => <PurchasingReport />,
  },
  {
    id: 'R7',
    group: 'Ringkasan kinerja bisnis',
    title: 'Dengan Inventory: pembelian persediaan dipisah',
    note: 'Pengeluaran operasional tanpa kategori Pembelian persediaan; pembelian stok tampil terpisah. Dengan izin biaya: HPP, laba kotor, dan pendapatan bersih = pendapatan − HPP − pengeluaran operasional (PO 2026-12-09). Tanpa izin biaya: ketiganya tidak tampil karena HPP bisa dihitung mundur dari pendapatan bersih.',
    costAware: true,
    render: () => <BusinessPerformance inventory />,
  },
  {
    id: 'R8',
    group: 'Ringkasan kinerja bisnis',
    title: 'Tanpa Inventory: tetap seperti hari ini',
    note: 'Enam KPI dan grafik yang ada, tanpa perubahan.',
    render: () => <BusinessPerformance inventory={false} />,
  },
];
