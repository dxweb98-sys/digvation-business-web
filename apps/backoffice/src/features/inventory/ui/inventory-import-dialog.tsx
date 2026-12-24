import {
  DButton,
  DConfirmDialog,
  DDataTable,
  DDialog,
  DInfoNote,
  DRadio,
  DSelect,
} from '@digvation/ui';
import { ApiError } from '@digvation/business-api';
import { useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  RecordDialogFooter,
  RecordDialogTitle,
  RecordInfoTile,
  RecordPanel,
  RecordPanelHeader,
  RecordSectionLabel,
} from '../../../shared/ui/record-dialog';
import type { InventoryImportKind, InventoryImportResult } from '../api/inventory-api';
import { useStockScreen } from './stock-ui';

const kinds: Array<{
  value: InventoryImportKind;
  label: string;
  description: string;
  action: 'configureInventory' | 'receiveStock' | 'updateCatalog';
}> = [
  {
    value: 'profiles',
    label: 'Stock profiles',
    action: 'configureInventory',
    description: 'Tracking, measure, packaging units, and minimum stock per item or variant.',
  },
  {
    value: 'opening',
    label: 'Opening balances',
    action: 'receiveStock',
    description: 'Quantity and cost per item and location.',
  },
  {
    value: 'compositions',
    label: 'Service materials',
    action: 'updateCatalog',
    description: 'Materials, quantity, and unit per service.',
  },
];

const columnLabels: Record<string, { id: string; en: string }> = {
  item_code: { id: 'Kode produk', en: 'Product code' },
  variant_code: { id: 'Kode varian produk', en: 'Product variant code' },
  service_code: { id: 'Kode jasa', en: 'Service code' },
  service_variant_code: { id: 'Kode varian jasa', en: 'Service variant code' },
  location_code: { id: 'Kode lokasi', en: 'Location code' },
  measure_type: { id: 'Jenis ukuran', en: 'Measure type' },
  tracking_method: { id: 'Cara pelacakan', en: 'Tracking method' },
  unit_name: { id: 'Nama satuan kemasan', en: 'Packaging unit name' },
  unit_quantity: { id: 'Isi satuan kemasan', en: 'Packaging unit quantity' },
  unit_of: { id: 'Satuan isi', en: 'Contained unit' },
  unit_type: { id: 'Jenis satuan', en: 'Unit type' },
  minimum_stock: { id: 'Stok minimum', en: 'Minimum stock' },
  minimum_unit: { id: 'Satuan stok minimum', en: 'Minimum stock unit' },
  quantity: { id: 'Jumlah', en: 'Quantity' },
  unit: { id: 'Satuan', en: 'Unit' },
  unit_price: { id: 'Harga per satuan', en: 'Price per unit' },
  pricing_mode: { id: 'Cara harga bahan', en: 'Material pricing mode' },
  fixed_unit_price: { id: 'Harga bahan khusus', en: 'Fixed material price' },
};

const issueMessagesId: Record<string, string> = {
  'Fix the missing or invalid owner before importing; the complete record cannot be identified safely.':
    'Perbaiki kode utama yang kosong atau tidak valid sebelum mengimpor.',
  'Check this record before retrying; its outcome could not be confirmed.':
    'Periksa data ini sebelum mencoba lagi karena hasilnya belum dapat dipastikan.',
  'Import stopped before this record could be processed.':
    'Impor berhenti sebelum data ini diproses.',
  'Rows for one profile must use the same settings.':
    'Baris untuk satu profil harus menggunakan pengaturan yang sama.',
  'Enter a unit name or remove the other unit fields.':
    'Isi nama satuan atau kosongkan kolom satuan lainnya.',
  'Each unit name must be unique.': 'Setiap nama satuan harus berbeda.',
  'A unit cannot refer back to itself.': 'Satuan tidak boleh merujuk kembali ke dirinya sendiri.',
  'Each location can have only one minimum stock.':
    'Setiap lokasi hanya dapat memiliki satu stok minimum.',
  'The converted minimum must fit in four decimal places.':
    'Stok minimum setelah konversi harus memiliki paling banyak empat desimal.',
  'An opening balance can appear only once per item and location.':
    'Stok awal hanya boleh muncul sekali untuk setiap item dan lokasi.',
  'Set up a tracked stock profile first.': 'Atur profil stok yang dilacak terlebih dahulu.',
  'Choose an active location.': 'Pilih lokasi yang aktif.',
  'Service composition configuration is not enabled.': 'Pengaturan bahan layanan belum aktif.',
  'Choose a service.': 'Pilih jasa.',
  'Archived services cannot change their composition.':
    'Bahan untuk jasa yang diarsipkan tidak dapat diubah.',
  'A component must be a product.': 'Bahan harus berupa produk.',
  'Choose a valid pricing mode.': 'Pilih cara harga bahan yang tersedia.',
  'Set up a stock profile before choosing a unit.': 'Atur profil stok sebelum memilih satuan.',
  'The same product and variant can appear only once in a composition.':
    'Produk dan varian yang sama hanya boleh muncul sekali dalam bahan layanan.',
  'Enter an unambiguous fixed price.': 'Isi harga khusus yang jelas.',
  'Keep each cell within 1024 characters.': 'Isi setiap sel paling banyak 1024 karakter.',
  'Enter plain text or a number.': 'Isi teks biasa atau angka.',
  'Remove values beyond the template columns.': 'Hapus nilai di luar kolom template.',
  'Enter an item code.': 'Isi kode produk.',
  'Only products can have stock profiles.': 'Hanya produk yang dapat memiliki profil stok.',
  'Choose a variant for this item.': 'Pilih varian untuk produk ini.',
  'This item already has a stock profile.': 'Produk ini sudah memiliki profil stok.',
  'Choose a valid measure type.': 'Pilih jenis ukuran yang tersedia.',
  'Choose a valid tracking method.': 'Pilih cara pelacakan yang tersedia.',
  'Choose a valid unit type.': 'Pilih jenis satuan yang tersedia.',
  'Enter a positive unit quantity.': 'Isi jumlah satuan lebih dari nol.',
  'Choose a standard unit or another unit of this item.':
    'Pilih satuan standar atau satuan lain dari produk ini.',
  'Enter a location and minimum stock together.': 'Isi lokasi dan stok minimum bersama-sama.',
  'Enter a minimum stock of zero or more.': 'Isi stok minimum nol atau lebih.',
  'Choose a unit of this item.': 'Pilih satuan dari produk ini.',
  'This item already has opening stock at this location.':
    'Item ini sudah punya stok awal di lokasi ini. Pakai penyesuaian untuk mengubah jumlah.',
  'Enter a positive quantity with at most four decimals.':
    'Isi jumlah lebih dari nol dengan paling banyak empat desimal.',
  'Enter a price greater than zero.': 'Isi harga lebih dari nol.',
  'You cannot enter prices without cost permission.':
    'Anda tidak dapat mengisi harga tanpa izin biaya.',
  'Enter a value instead of a formula.': 'Isi nilai, bukan rumus.',
  'This component does not have a stock profile; confirm its unit during Inventory setup.':
    'Bahan ini belum memiliki profil stok; periksa satuannya saat mengatur persediaan.',
};

export function InventoryImportDialog({
  onClose,
  initialKind,
}: {
  onClose: () => void;
  initialKind?: InventoryImportKind | undefined;
}) {
  const { inventory, can, canReadCost, copy, locale, locationId, locations, locationName } =
    useStockScreen();
  const columnLabel = (column: string) => columnLabels[column]?.[locale] ?? column;
  const issueMessage = (message: string) => {
    if (locale !== 'id') return message;
    const item = /^Item (.+) was not found\.$/.exec(message);
    if (item) return `Kode item ${item[1]} tidak ditemukan.`;
    const variant = /^Variant (.+) was not found\.$/.exec(message);
    if (variant) return `Kode varian ${variant[1]} tidak ditemukan.`;
    return issueMessagesId[message] ?? message;
  };
  const errorMessage = (cause: unknown) => {
    if (locale === 'id' && cause instanceof ApiError) {
      const messages: Record<string, string> = {
        INVENTORY_IMPORT_HEADERS_INVALID: 'Kolom file tidak sesuai. Gunakan template yang diunduh.',
        INVENTORY_IMPORT_SHEET_MISSING: 'File harus memiliki sheet Import.',
        INVENTORY_IMPORT_EMPTY: 'File tidak berisi baris data.',
        INVENTORY_IMPORT_FILE_TOO_LARGE: 'Ukuran file atau isi workbook terlalu besar.',
        INVENTORY_IMPORT_FILE_TYPE_UNSUPPORTED: 'Pilih file XLSX atau CSV.',
        INVENTORY_IMPORT_TOO_MANY_ROWS: 'Jumlah baris file melebihi batas.',
        INVENTORY_IMPORT_CSV_INVALID: 'Format CSV tidak valid. Periksa file dan coba lagi.',
        INVENTORY_IMPORT_WORKBOOK_INVALID: 'File Excel tidak dapat dibaca.',
      };
      return messages[cause.code] ?? cause.message;
    }
    return cause instanceof Error ? cause.message : copy('Something went wrong.');
  };
  const queryClient = useQueryClient();
  const allowed = kinds.filter((kind) => can(kind.action));
  const [kind, setKind] = useState<InventoryImportKind>(
    initialKind && allowed.some((entry) => entry.value === initialKind)
      ? initialKind
      : (allowed[0]?.value ?? 'profiles'),
  );
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<InventoryImportResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locationOverride, setTemplateLocation] = useState<string | null>(null);
  const templateLocation = locationOverride ?? locationId;
  const [completed, setCompleted] = useState(false);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const [confirmLocations, setConfirmLocations] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function download() {
    setBusy(true);
    try {
      const selectedLocation = kind === 'compositions' ? undefined : templateLocation || undefined;
      const blob = await inventory.importTemplate(kind, locale, selectedLocation);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const suffix = selectedLocation
        ? `-${Array.from(locationName(selectedLocation))
            .filter((character) => character.charCodeAt(0) >= 32)
            .join('')
            .replace(/[\\/:*?"<>|]/g, '_')}`
        : '';
      link.download = `inventory-${kind}${suffix}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function run(commit: boolean, confirmed = false) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      setResult(
        await inventory.importFile(
          kind,
          file,
          commit,
          kind === 'compositions' ? undefined : templateLocation || undefined,
          confirmed,
        ),
      );
      if (commit) {
        setCompleted(true);
        void queryClient.invalidateQueries({ queryKey: ['inventory'] });
        void queryClient.invalidateQueries({ queryKey: ['catalog', 'service-composition'] });
      }
    } catch (cause) {
      setError(errorMessage(cause));
      if (commit) setOutcomeUnknown(true);
    } finally {
      setBusy(false);
    }
  }

  function downloadProblems() {
    if (!result) return;
    const escape = (value: string | number) => {
      const text = String(value);
      return `"${(/^[\s]*[=+\-@]/.test(text) ? "'" : '') + text.replace(/"/g, '""')}"`;
    };
    const rows = result.records.flatMap((record) => [...record.errors, ...record.warnings]);
    const csv = [
      ['Row', 'Column', 'Problem'],
      ...rows.map((issue) => [issue.row, columnLabel(issue.column), issueMessage(issue.message)]),
    ]
      .map((row) => row.map(escape).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory-import-problems.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const issues = result?.records.flatMap((record) => [...record.errors, ...record.warnings]) ?? [];
  const chooseFile = (chosen: File | null) => {
    setFile(chosen);
    setResult(null);
    setError('');
    setCompleted(false);
    setOutcomeUnknown(false);
  };
  const chooseAnother = () => {
    chooseFile(null);
    if (fileInput.current) fileInput.current.value = '';
  };
  const columns = [
    {
      key: 'row',
      label: copy('Row'),
      render: (issue: (typeof issues)[number]) => <span className="tabular-nums">{issue.row}</span>,
    },
    {
      key: 'column',
      label: copy('Column'),
      render: (issue: (typeof issues)[number]) => (
        <span className="text-xs">{columnLabel(issue.column)}</span>
      ),
    },
    {
      key: 'problem',
      label: copy('Problem'),
      render: (issue: (typeof issues)[number]) => issueMessage(issue.message),
    },
  ];
  return (
    <>
      <DDialog
        open
        onClose={() => {
          if (!busy) onClose();
        }}
        size="xl"
        title={<RecordDialogTitle title={copy('Import from spreadsheet')} />}
        footer={
          result ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {issues.length ? (
                <DButton
                  variant="ghost"
                  className="mr-auto"
                  leftIcon={<Download className="size-4" />}
                  onClick={downloadProblems}
                >
                  {copy('Download problem list')}
                </DButton>
              ) : null}
              <DButton variant="secondary" disabled={busy} onClick={chooseAnother}>
                {copy('Choose another file')}
              </DButton>
              <DButton
                disabled={
                  !result.ready || busy || completed || outcomeUnknown || result.unknown > 0
                }
                loading={busy}
                onClick={() =>
                  result.locationMismatches?.length ? setConfirmLocations(true) : void run(true)
                }
              >
                {copy('Import {count} rows', { count: result.ready })}
              </DButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DButton
                variant="ghost"
                className="mr-auto"
                leftIcon={<FileSpreadsheet className="size-4" />}
                disabled={busy || (kind === 'opening' && !templateLocation)}
                onClick={() => void download()}
              >
                {copy('Download template')}
              </DButton>
              <RecordDialogFooter
                outlineCancel
                onClose={onClose}
                onSave={() => void run(false)}
                disabled={
                  !file || busy || outcomeUnknown || (kind === 'opening' && !templateLocation)
                }
                saving={busy}
                saveLabel={copy('Check file')}
              />
            </div>
          )
        }
      >
        <div className="space-y-4">
          <RecordPanel>
            <RecordSectionLabel>{copy('What to import')}</RecordSectionLabel>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {allowed.map((entry) => (
                <label
                  key={entry.value}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 ${kind === entry.value ? 'border-[var(--color-brand)] bg-[var(--color-brand)]/5' : 'border-[var(--color-border)]'}`}
                >
                  <DRadio
                    name="inventory-import-kind"
                    checked={kind === entry.value}
                    disabled={busy}
                    onChange={() => {
                      setKind(entry.value);
                      chooseAnother();
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block text-sm font-semibold">{copy(entry.label)}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-[var(--color-text-muted)]">
                      {copy(entry.description)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {kind !== 'compositions' ? (
              <div className="mt-4">
                <DSelect
                  label={copy(
                    kind === 'opening' ? 'Template location' : 'Template location (optional)',
                  )}
                  value={templateLocation || null}
                  options={locations.map((location) => ({
                    value: location.id,
                    label: locationName(location.id),
                  }))}
                  clearable={kind === 'profiles'}
                  disabled={busy}
                  onChange={(value) => {
                    setTemplateLocation(value === null ? '' : String(value));
                    setResult(null);
                  }}
                />
              </div>
            ) : null}
          </RecordPanel>
          {result ? (
            <>
              {result.locationMismatches?.length ? (
                <DInfoNote variant="warning" title={copy('File contains other locations')}>
                  {copy('These rows use locations other than the selected location: {rows}.', {
                    rows: result.locationMismatches
                      .map((entry) => `${entry.row} (${entry.code})`)
                      .join(', '),
                  })}
                </DInfoNote>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-3">
                <RecordInfoTile
                  label={copy('Rows read')}
                  value={result.records.reduce((sum, record) => sum + record.rows.length, 0)}
                />
                <RecordInfoTile label={copy('Ready to import')} value={result.ready} />
                <RecordInfoTile
                  label={copy('Rows with a problem')}
                  value={result.rejected}
                  tone={result.rejected ? 'danger' : undefined}
                  hint={
                    result.rejected
                      ? copy('Fix them in the file, or import the ready rows now.')
                      : undefined
                  }
                />
              </div>
              {issues.length ? (
                <RecordPanel padded={false}>
                  <RecordPanelHeader title={copy('Rows with a problem')} count={issues.length} />
                  <DDataTable
                    columns={columns}
                    data={issues}
                    rowKey={(issue, index) => `${issue.row}-${issue.column}-${index}`}
                  />
                </RecordPanel>
              ) : null}
              {result.setupCheck?.status === 'AVAILABLE' && result.setupCheck.items.length ? (
                <DInfoNote variant="warning" title={copy('Service materials check')}>
                  {copy(
                    '{count} services use materials without a stock profile, so those materials will not reduce stock: {list}.',
                    {
                      count: new Set(result.setupCheck.items.map((item) => item.serviceName)).size,
                      list: result.setupCheck.items
                        .map((item) => `${item.serviceName} (${item.componentName})`)
                        .join(', '),
                    },
                  )}
                </DInfoNote>
              ) : null}
              {result.setupCheck && result.setupCheck.status !== 'AVAILABLE' ? (
                <DInfoNote variant="warning" title={copy('Service materials check')}>
                  {copy(
                    result.setupCheck.status === 'NOT_PERMITTED' ? 'Not permitted' : 'Unavailable',
                  )}
                </DInfoNote>
              ) : null}
              {completed || result.unknown || result.notProcessed ? (
                <RecordPanel>
                  <ul>
                    {result.records.map((record, index) => (
                      <li key={`${record.key}-${index}`} className="py-1 text-sm">
                        {record.key} -{' '}
                        {copy(
                          (
                            {
                              READY: 'Ready to import',
                              REJECTED: 'Rejected',
                              IMPORTED: 'Imported',
                              UNKNOWN: 'Outcome unknown',
                              NOT_PROCESSED: 'Not processed',
                            } as const
                          )[record.status],
                        )}
                      </li>
                    ))}
                  </ul>
                </RecordPanel>
              ) : null}
            </>
          ) : (
            <RecordPanel>
              <div
                className="flex flex-col items-center rounded-xl border border-dashed border-[var(--color-border)] px-6 py-8 text-center"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!busy) chooseFile(event.dataTransfer.files[0] ?? null);
                }}
              >
                <Upload className="size-6 text-[var(--color-brand)]" aria-hidden="true" />
                <button
                  type="button"
                  className="mt-2 text-sm font-semibold"
                  disabled={busy}
                  onClick={() => fileInput.current?.click()}
                >
                  {file?.name ?? copy('Drop an .xlsx or .csv file here, or click to choose')}
                </button>
                <input
                  ref={fileInput}
                  className="sr-only"
                  aria-label={copy('Drop an .xlsx or .csv file here, or click to choose')}
                  type="file"
                  accept=".xlsx,.csv"
                  disabled={busy}
                  onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
                />
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  {copy('Use the template so the columns match.')}
                </p>
                <DButton
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={busy}
                  onClick={() => fileInput.current?.click()}
                >
                  {copy('Choose file')}
                </DButton>
                {kind === 'opening' && !canReadCost ? (
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    {copy('You cannot enter prices without cost permission.')}
                  </p>
                ) : null}
              </div>
            </RecordPanel>
          )}
          {error ? <p role="alert">{error}</p> : null}
          {outcomeUnknown ? (
            <p role="alert">
              {copy('The import result is unknown. Check the records before retrying.')}
            </p>
          ) : null}
        </div>
      </DDialog>
      <DConfirmDialog
        open={confirmLocations}
        onClose={() => setConfirmLocations(false)}
        onConfirm={() => {
          setConfirmLocations(false);
          void run(true, true);
        }}
        title={copy('Import for other locations?')}
        message={copy(
          'The file includes other locations. Import all ready records for accessible locations?',
        )}
        confirmLabel={copy('Import ready records')}
        cancelLabel={copy('Cancel')}
      />
    </>
  );
}
