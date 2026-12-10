import {
  DBadge,
  DButton,
  DCheckbox,
  DDecimalInput,
  DDialog,
  DInfoNote,
  DInput,
  DRadio,
  DSelect,
} from '@digvation/ui';
import { ArrowRightLeft, Lock, PackagePlus, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { BackofficePage, BackofficePageHeader, BackofficeShell } from '../kit/shells';
import { rp, useBoard, useT } from '../kit/i18n';
import {
  CatalogPanel,
  CatalogTabs,
  PanelHeading,
  RecordDialogFooter,
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
} from '../kit/ui';
import type { Board } from '../kit/viewer';

/* ---------------- shared pieces ---------------- */

function CatalogBackdrop() {
  const t = useT();
  return (
    <BackofficePage>
      <BackofficePageHeader eyebrow={t('Master Data')} title={t('Catalog')} />
    </BackofficePage>
  );
}

function ItemDialog({
  code,
  name,
  tabs,
  active,
  children,
}: {
  code: string;
  name: string;
  tabs: Array<{ value: string; label: string; count?: number }>;
  active: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <DDialog
      open
      onClose={() => undefined}
      size="xl"
      title={
        <span className="flex flex-wrap items-center gap-2">
          <span className="size-2 rounded-full bg-[var(--color-brand)]" aria-hidden="true" />
          <span>{t('Edit item')}</span>
          <DBadge variant="info">{code}</DBadge>
          <DBadge variant="success">{t('Active')}</DBadge>
        </span>
      }
      footer={<RecordDialogFooter />}
    >
      <div className="space-y-5">
        <CatalogPanel className="p-5">
          <div className="min-w-0 space-y-3">
            <DInput label={t('Item name')} value={name} onChange={() => undefined} />
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <DInput label={t('Item code')} value={code} disabled hint={t('Locked')} onChange={() => undefined} />
              <DSelect
                label={t('Status')}
                value="ACTIVE"
                options={[
                  { label: t('Active'), value: 'ACTIVE' },
                  { label: t('Inactive'), value: 'INACTIVE' },
                ]}
              />
            </div>
          </div>
        </CatalogPanel>
        <CatalogPanel>
          <CatalogTabs value={active} tabs={tabs} />
          {children}
        </CatalogPanel>
      </div>
    </DDialog>
  );
}

function productTabs(t: ReturnType<typeof useT>, variants: number, stock = true) {
  return [
    { value: 'additional', label: t('Additional information') },
    { value: 'pricing', label: t('Pricing & variants'), count: variants },
    ...(stock ? [{ value: 'stock', label: t('Stock') }] : []),
  ];
}

/** A selectable option card built from DRadio (the Design System has no radio card; follow-up). */
function OptionCard({
  checked,
  title,
  description,
  disabled = false,
  badge,
}: {
  checked: boolean;
  title: string;
  description: string;
  disabled?: boolean;
  badge?: ReactNode;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
        checked
          ? 'border-[var(--color-brand)] bg-[var(--color-brand)]/5'
          : 'border-[var(--color-border)] bg-[var(--color-surface)]'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      <DRadio checked={checked} disabled={disabled} onChange={() => undefined} className="mt-0.5" />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          {title}
          {badge}
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">{description}</span>
      </span>
    </label>
  );
}

function TrackingChoice({
  value,
  pending,
}: {
  value: 'PER_TRANSACTION' | 'PERIODIC' | 'NOT_TRACKED';
  pending?: 'PER_TRANSACTION' | 'PERIODIC';
}) {
  const t = useT();
  return (
    <div className="space-y-3">
      <PanelHeading
        title={t('Stock tracking')}
        description={t('Choose how this item reduces stock.')}
      />
      <div className="grid gap-2 md:grid-cols-3">
        <OptionCard
          checked={value === 'PER_TRANSACTION'}
          title={t('Per transaction')}
          description={t('Stock goes down each time the item is sold or used by a service.')}
        />
        <OptionCard
          checked={value === 'PERIODIC'}
          title={t('Periodic')}
          description={t('Stock does not go down per transaction. Usage is calculated when a stock count is posted.')}
        />
        <OptionCard
          checked={value === 'NOT_TRACKED'}
          title={t('Not tracked')}
          description={t('No stock is kept. A receipt records the purchase cost only.')}
        />
      </div>
      {pending ? (
        <DInfoNote variant="info" title={t('Waiting: {method}', { method: pending === 'PERIODIC' ? t('Periodic') : t('Per transaction') })}>
          {t('The new tracking method applies after the next posted stock count that includes this item.')}
        </DInfoNote>
      ) : (
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          {t('A switch between Per transaction and Periodic takes effect when the next stock count is posted.')}
        </p>
      )}
    </div>
  );
}

interface UnitRow {
  name: string;
  contains: string;
  of: string;
  type: 'FIXED' | 'APPROXIMATE' | 'BULK';
}

function UnitsSection({
  measure,
  base,
  rows,
  chain,
  locked,
}: {
  measure: 'WEIGHT' | 'VOLUME' | 'LENGTH' | 'COUNT';
  base: string;
  rows: UnitRow[];
  chain: string;
  locked: boolean;
}) {
  const t = useT();
  const measureOptions = [
    { value: 'WEIGHT', label: t('Weight') },
    { value: 'VOLUME', label: t('Volume') },
    { value: 'LENGTH', label: t('Length') },
    { value: 'COUNT', label: t('Count') },
  ];
  const typeOptions = [
    { value: 'FIXED', label: t('Fixed') },
    { value: 'APPROXIMATE', label: t('Approximate (≈)') },
    { value: 'BULK', label: t('Bulk') },
  ];
  const unitOptions = [base, ...rows.map((row) => row.name)].map((value) => ({ value, label: value }));
  return (
    <div className="space-y-3">
      <PanelHeading title={t('Units')} description={t('Stock is kept in the base unit. Packaging units convert to it.')} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <DSelect
          label={t('Measured by')}
          value={measure}
          options={measureOptions}
          disabled={locked}
          hint={
            locked
              ? t('Locked after the first stock movement.')
              : t('The base unit follows the measure and cannot be chosen.')
          }
        />
        <RecordInfoTile
          label={t('Base unit')}
          value={
            <span className="inline-flex items-center gap-1.5">
              {base}
              {locked ? <Lock className="size-3.5 text-[var(--color-text-muted)]" aria-label={t('Locked')} /> : null}
            </span>
          }
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          {t('Packaging units')}
        </p>
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.name} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_7rem_8rem_minmax(0,1fr)_auto] md:items-start">
                <DInput label={t('Unit name')} value={row.name} onChange={() => undefined} />
                <DDecimalInput label={t('Contains')} value={row.contains} scale={4} onValueChange={() => undefined} />
                <DSelect label={t('Of unit')} value={row.of} options={unitOptions.filter((o) => o.value !== row.name)} />
                <DSelect label={t('Unit type')} value={row.type} options={typeOptions} />
                <DButton variant="ghost" size="sm" aria-label={t('Remove unit')} className="md:mt-6">
                  <Trash2 className="size-4" aria-hidden="true" />
                </DButton>
              </div>
            </li>
          ))}
        </ul>
        <DButton variant="outline" size="sm" leftIcon={<Plus className="size-4" />}>
          {t('Add packaging unit')}
        </DButton>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 px-3.5 py-3">
        <ArrowRightLeft className="mt-0.5 size-4 shrink-0 text-[var(--color-brand)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
            {t('Unit chain')}
          </p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">{chain}</p>
        </div>
      </div>

      <dl className="grid gap-2 text-xs leading-5 text-[var(--color-text-muted)] sm:grid-cols-3">
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{t('Fixed')}</dt>
          <dd>{t('The content never varies. Conversion is exact.')}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{t('Approximate (≈)')}</dt>
          <dd>{t('The content varies. Receipts can record the measured amount.')}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[var(--color-text)]">{t('Bulk')}</dt>
          <dd>{t('Bought in large units, used or sold in any amount.')}</dd>
        </div>
      </dl>
    </div>
  );
}

function MinimumStock({ value, base }: { value: string; base: string }) {
  const t = useT();
  return (
    <div className="space-y-3">
      <PanelHeading
        title={t('Minimum stock')}
        description={t('Below this amount the item shows Low stock. Set per location.')}
      />
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
        <div className="grid grid-cols-[minmax(0,1fr)_12rem] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
          <span>{t('Location')}</span>
          <span>{t('Minimum stock')}</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_12rem] items-center border-t border-[var(--color-border)] px-3 py-2">
          <span className="text-sm font-medium">Nova Kemang</span>
          <DDecimalInput value={value} scale={4} onValueChange={() => undefined} suffix={base} aria-label={t('Minimum stock')} />
        </div>
      </div>
    </div>
  );
}

/** Each variant keeps its own stock settings; the picker chooses which one the tab edits. */
function VariantPicker({ variants, active }: { variants: Array<{ name: string; tracked: boolean }>; active: string }) {
  const t = useT();
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{t('Stock settings per variant')}</p>
          <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">
            {t('Each variant has its own tracking, units, and minimum stock. Choose the variant to edit.')}
          </p>
        </div>
        <DButton variant="outline" size="sm">
          {t('Copy to other variants')}
        </DButton>
      </div>
      <div role="tablist" aria-label={t('Variant')} className="mt-3 flex flex-wrap gap-2">
        {variants.map((v) => {
          const selected = v.name === active;
          return (
            <button
              key={v.name}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                selected
                  ? 'border-[var(--color-brand)] bg-[var(--color-brand)]/10 text-[var(--color-brand)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              {v.name}
              <span className={`text-[11px] font-medium ${selected ? '' : 'text-[var(--color-text-muted)]'}`}>
                {v.tracked ? t('Tracked') : t('Not tracked')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CurrentStockStrip({ total, variants, avg }: { total: string; variants: string; avg: string }) {
  const t = useT();
  const { cost } = useBoard();
  return (
    <div className="flex flex-wrap items-stretch gap-3">
      <RecordInfoTile label={t('Current stock')} value={total} hint={variants} className="min-w-44 flex-1" />
      {cost ? (
        <RecordInfoTile label={t('Average cost')} value={avg} hint={t('Moving average')} className="min-w-44 flex-1" />
      ) : null}
      <div className="flex items-end">
        <DButton variant="outline" size="sm">
          {t('Open stock card')}
        </DButton>
      </div>
    </div>
  );
}

/** Scope (BOM line units): creating a stock profile shows the compositions that use the item. */
function CompositionsUsingItem({ rows, base }: { rows: Array<{ service: string; quantity: string; unit: string | null }>; base: string }) {
  const t = useT();
  return (
    <div className="space-y-3">
      <PanelHeading
        title={t('Used in service materials')}
        description={t('Check that each service uses the right quantity and unit. An empty unit means the base unit ({unit}).', { unit: base })}
      />
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
        <div className="grid grid-cols-[minmax(0,1fr)_6rem_11rem_auto] bg-[var(--color-surface-muted)]/60 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-text-muted)]">
          <span>{t('Service')}</span>
          <span className="text-right">{t('Quantity')}</span>
          <span className="pl-3">{t('Unit of measure')}</span>
          <span className="sr-only">{t('Open service')}</span>
        </div>
        {rows.map((row) => (
          <div key={row.service} className="grid grid-cols-[minmax(0,1fr)_6rem_11rem_auto] items-center border-t border-[var(--color-border)] px-3 py-2 text-sm">
            <span className="font-medium">{row.service}</span>
            <span className="text-right tabular-nums">{row.quantity}</span>
            <span className="pl-3">{row.unit ?? <span className="text-[var(--color-text-muted)]">{t('Base unit ({unit})', { unit: base })}</span>}</span>
            <DButton variant="ghost" size="sm">{t('Open service')}</DButton>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- boards ---------------- */

function NoInventoryBoard() {
  return <CompositionBoard inventory={false} />;
}

function StockTabEmpty() {
  const t = useT();
  return (
    <BackofficeShell active="catalog">
      <CatalogBackdrop />
      <ItemDialog code="PMD-80" name="Pomade Nova Hold 80 g" tabs={productTabs(t, 0)} active="stock">
        <section className="p-5">
          <div className="flex flex-col items-center rounded-xl border border-dashed border-[var(--color-border)] px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-[var(--color-brand)]/10 text-[var(--color-brand)]">
              <PackagePlus className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold">{t('Stock is not tracked for this item yet')}</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-[var(--color-text-muted)]">
              {t('Track stock so sales and service usage reduce it. Items without tracking keep working as they do today.')}
            </p>
            <DButton className="mt-4" leftIcon={<Plus className="size-4" />}>
              {t('Track stock')}
            </DButton>
          </div>
        </section>
      </ItemDialog>
    </BackofficeShell>
  );
}

function StockTabHairColor() {
  const t = useT();
  return (
    <BackofficeShell active="catalog">
      <CatalogBackdrop />
      <ItemDialog code="HC-60" name="Hair Color Matrix SoColor 60 g" tabs={productTabs(t, 4)} active="stock">
        <section className="space-y-6 p-5">
          <VariantPicker
            active="5N"
            variants={[
              { name: '5N', tracked: true },
              { name: '6N', tracked: true },
              { name: '7N', tracked: true },
              { name: '8N', tracked: false },
            ]}
          />
          <CurrentStockStrip
            total="1.250 g"
            variants={t('Variant {variant} at {location}', { variant: '5N', location: 'Nova Kemang' })}
            avg={`${rp(1250)} / g`}
          />
          <TrackingChoice value="PER_TRANSACTION" pending="PERIODIC" />
          <UnitsSection
            measure="WEIGHT"
            base="g"
            locked
            rows={[
              { name: 'tube', contains: '60', of: 'g', type: 'FIXED' },
              { name: 'box', contains: '10', of: 'tube', type: 'FIXED' },
            ]}
            chain="1 box = 10 tube = 600 g"
          />
          <MinimumStock base="g" value="600" />
        </section>
      </ItemDialog>
    </BackofficeShell>
  );
}

function StockTabNew() {
  const t = useT();
  return (
    <BackofficeShell active="catalog">
      <CatalogBackdrop />
      <ItemDialog code="SHP-10" name="Shampoo Sachet 10 ml" tabs={productTabs(t, 0)} active="stock">
        <section className="space-y-6 p-5">
          <DInfoNote variant="info">
            {t('This item has no stock movement yet, so the measure can still change. Add an opening balance after saving.')}
          </DInfoNote>
          <TrackingChoice value="PERIODIC" />
          <UnitsSection
            measure="COUNT"
            base="pcs"
            locked={false}
            rows={[
              { name: 'pack', contains: '20', of: 'pcs', type: 'FIXED' },
              { name: 'karton', contains: '12', of: 'pack', type: 'FIXED' },
            ]}
            chain="1 karton = 12 pack = 240 pcs"
          />
          <MinimumStock base="pcs" value="240" />
          <CompositionsUsingItem
            base="pcs"
            rows={[
              { service: 'Hair Coloring', quantity: '1', unit: null },
              { service: 'Creambath', quantity: '2', unit: null },
              { service: 'Hair Spa', quantity: '1', unit: 'pcs' },
            ]}
          />
        </section>
      </ItemDialog>
    </BackofficeShell>
  );
}

function StockTabApproximate() {
  const t = useT();
  return (
    <BackofficeShell active="catalog">
      <CatalogBackdrop />
      <ItemDialog code="KPS" name="Kapas" tabs={productTabs(t, 0)} active="stock">
        <section className="space-y-6 p-5">
          <CurrentStockStrip total="1.800 g" variants="≈ 3,6 bal" avg={`${rp(90)} / g`} />
          <TrackingChoice value="PERIODIC" />
          <UnitsSection
            measure="WEIGHT"
            base="g"
            locked
            rows={[
              { name: 'bal', contains: '500', of: 'g', type: 'APPROXIMATE' },
              { name: 'dus', contains: '20', of: 'bal', type: 'FIXED' },
            ]}
            chain="1 dus = 20 bal ≈ 10.000 g"
          />
          <MinimumStock base="g" value="500" />
        </section>
      </ItemDialog>
    </BackofficeShell>
  );
}

function CompositionRow({
  product,
  variant,
  quantity,
  unit,
  unitOptions,
  resolved,
  note,
  noteTone = 'muted',
  inventory = true,
}: {
  product: string;
  variant?: string;
  quantity: string;
  unit: string | null;
  unitOptions: string[];
  resolved?: string;
  note?: string;
  noteTone?: 'muted' | 'warning';
  /** Without Inventory the row is exactly today's row: no unit column, no stock notes. */
  inventory?: boolean;
}) {
  const t = useT();
  return (
    <li className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div
        className={`grid gap-3 md:items-start ${
          inventory
            ? 'md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_6.5rem_9rem_auto]'
            : 'md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_auto]'
        }`}
      >
        <DSelect label={t('Product')} value={product} options={[{ value: product, label: product }]} />
        {variant ? (
          <DSelect label={t('Variant')} value={variant} options={[{ value: variant, label: variant }]} />
        ) : (
          <div aria-hidden="true" />
        )}
        <DDecimalInput label={t('Quantity')} value={quantity} scale={4} onValueChange={() => undefined} />
        {inventory ? (
          <DSelect
            label={t('Unit of measure')}
            value={unit}
            placeholder={unitOptions[0]}
            clearable
            options={unitOptions.map((value) => ({ value, label: value }))}
            hint={resolved}
          />
        ) : null}
        <DButton variant="ghost" size="sm" aria-label={t('Remove material')} className="md:mt-6">
          <Trash2 className="size-4" aria-hidden="true" />
        </DButton>
      </div>
      {note && inventory ? (
        <p
          className={`mt-2 text-xs ${
            noteTone === 'warning' ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]'
          }`}
        >
          {note}
        </p>
      ) : null}
      <div className="mt-3 border-t border-[var(--color-border)] pt-3">
        <label className="flex items-start gap-3">
          <DCheckbox checked={false} onChange={() => undefined} className="mt-0.5" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-[var(--color-text)]">
              {t('Add the material price to the service price')}
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
              {t('The material is included in the service price.')}
            </span>
          </span>
        </label>
      </div>
    </li>
  );
}

function CompositionBoard({ inventory = true }: { inventory?: boolean }) {
  const t = useT();
  return (
    <BackofficeShell active="catalog" inventory={inventory}>
      <CatalogBackdrop />
      <ItemDialog
        code="SVC-COLOR"
        name="Hair Coloring"
        tabs={[
          { value: 'additional', label: t('Additional information') },
          { value: 'pricing', label: t('Pricing & variants'), count: 0 },
          { value: 'composition', label: t('Service materials') },
        ]}
        active="composition"
      >
        <section className="space-y-5 p-5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">{t('Service materials')}</h3>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              {t('Products used when this service is sold. Materials are not shown as separate lines at checkout.')}
            </p>
          </div>
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              {t('Primary')}
            </h4>
            <ul className="space-y-3">
              <CompositionRow
                inventory={inventory}
                product="Hair Color Matrix SoColor 60 g"
                variant="6N"
                quantity={inventory ? '0,5' : '30'}
                unit="tube"
                unitOptions={['g', 'tube', 'box']}
                resolved={t('= {amount} per service', { amount: '30 g' })}
              />
              <CompositionRow
                inventory={inventory}
                product="Developer Oxidant 6% 1 L"
                quantity="45"
                unit={null}
                unitOptions={['ml', 'botol']}
                resolved={t('Empty uses the base unit ({unit}).', { unit: 'ml' })}
              />
              <CompositionRow
                inventory={inventory}
                product="Shampoo Sachet 10 ml"
                quantity="1"
                unit={null}
                unitOptions={['pcs', 'pack', 'karton']}
                note={t('Tracked periodically: selling this service does not reduce its stock.')}
              />
              <CompositionRow
                inventory={inventory}
                product="Tisu wajah"
                quantity="2"
                unit={null}
                unitOptions={['pcs']}
                note={t('Stock is not tracked for this product, so it does not reduce stock.')}
                noteTone="warning"
              />
            </ul>
            <DButton variant="outline" size="sm" leftIcon={<Plus className="size-4" />}>
              {t('Add material')}
            </DButton>
          </div>
        </section>
      </ItemDialog>
    </BackofficeShell>
  );
}

function SettingValue({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 p-3.5">
      <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
      <p className="mt-0.5 text-xs leading-5 text-[var(--color-text-muted)]">{description}</p>
    </div>
  );
}

function SettingsPage() {
  const t = useT();
  return (
    <BackofficeShell active="inventory-settings">
      <BackofficePage>
        <BackofficePageHeader
          eyebrow={t('Configuration')}
          title={t('Inventory settings')}
          description={t('Cost method, where stock work appears in POS, and how stock below zero is handled.')}
        />
        <div className="mt-6 max-w-3xl space-y-4">
          <RecordPanel padded={false}>
            <RecordPanelHeader title={t('Cost method')} />
            <RecordPanelBody>
              <SettingValue
                title={t('Moving average')}
                description={t('Cost per base unit is recalculated at every receipt. Each stock issue keeps the cost used at that moment.')}
              />
            </RecordPanelBody>
          </RecordPanel>

          <RecordPanel padded={false}>
            <RecordPanelHeader title={t('Placement in POS')} />
            <RecordPanelBody>
              <SettingValue
                title={t('Compact')}
                description={t('Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.')}
              />
            </RecordPanelBody>
          </RecordPanel>

          <RecordPanel padded={false}>
            <RecordPanelHeader title={t('Stock below zero')} />
            <RecordPanelBody>
              <ul className="space-y-2 text-sm leading-6">
                <li>{t('A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.')}</li>
                <li>{t('The next posted stock count corrects the balance.')}</li>
                <li>{t('Adjustments made in Inventory are refused when they would take the balance below zero.')}</li>
              </ul>
            </RecordPanelBody>
          </RecordPanel>
        </div>
      </BackofficePage>
    </BackofficeShell>
  );
}

export const catalogBoards: Board[] = [
  {
    id: 'BO-0',
    group: 'Tanpa Inventory',
    title: 'Tenant tanpa Inventory: menu dan Bahan layanan tetap seperti hari ini',
    note: 'Sidebar tanpa grup Persediaan; baris Bahan layanan tanpa kolom Satuan dan tanpa catatan stok (grid sama dengan catalog-composition-component-row.tsx). Produk tidak punya tab Stok.',
    render: () => <NoInventoryBoard />,
  },
  {
    id: 'S1',
    group: 'Pengaturan',
    title: 'Pengaturan persediaan',
    note: 'Halaman baru di Konfigurasi › Persediaan (PO, 2026-12-10: pengaturan ada di Konfigurasi, bukan di grup Persediaan). Release 1 hanya punya satu nilai untuk metode biaya dan penempatan, jadi keduanya tampil sebagai nilai, bukan pilihan. FIFO dan Terpisah disembunyikan sampai tersedia.',
    render: () => <SettingsPage />,
  },
  {
    id: 'P1',
    group: 'Profil stok di Katalog',
    title: 'Tab Stok: item belum dilacak',
    note: 'Tab baru "Stok" di dialog item Katalog (Produk). Item tanpa profil stok tidak pernah membuat pergerakan.',
    render: () => <StockTabEmpty />,
  },
  {
    id: 'P2',
    group: 'Profil stok di Katalog',
    title: 'Tab Stok: hair colour, pengaturan per varian, satuan dasar terkunci',
    note: 'Setiap varian punya pelacakan, satuan, dan stok minimum sendiri; pemilih varian di atas, tombol Salin ke varian lain. Rantai tube/box. DSelect nonaktif setelah pergerakan pertama. Contoh perubahan pelacakan yang menunggu opname (pendingTrackingMethod). Biaya rata-rata hilang tanpa izin biaya.',
    costAware: true,
    render: () => <StockTabHairColor />,
  },
  {
    id: 'P3',
    group: 'Profil stok di Katalog',
    title: 'Tab Stok: sachet shampoo baru, periodik, layanan yang memakainya',
    note: 'Item baru tanpa pergerakan: jenis ukuran masih bisa diubah. 1 karton = 12 pack = 240 pcs. Scope: saat profil stok dibuat, tampil layanan yang memakai item ini agar jumlah dan satuannya dicek.',
    render: () => <StockTabNew />,
  },
  {
    id: 'P4',
    group: 'Profil stok di Katalog',
    title: 'Tab Stok: satuan perkiraan (≈)',
    note: 'Kapas: 1 bal ≈ 500 g, tampil dengan "≈". Legenda tiga jenis satuan.',
    costAware: true,
    render: () => <StockTabApproximate />,
  },
  {
    id: 'B1',
    group: 'Profil stok di Katalog',
    title: 'Bahan layanan dengan satuan per baris',
    note: 'Kolom Satuan baru di baris bahan (kosong = satuan dasar). Catatan untuk bahan periodik dan bahan tanpa profil stok.',
    render: () => <CompositionBoard />,
  },
];
