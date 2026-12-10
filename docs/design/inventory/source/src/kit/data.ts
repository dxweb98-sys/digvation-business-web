/** Realistic Nova Beauty Salon data for the boards. Data, not copy. */

export type Tracking = 'PER_TRANSACTION' | 'PERIODIC' | 'NOT_TRACKED';
export type StockState = 'OK' | 'LOW' | 'OUT' | 'NEGATIVE' | 'NONE';

export interface StockRow {
  id: string;
  code: string;
  name: string;
  variant?: string;
  category: string;
  tracking: Tracking;
  base: string;
  balance: number | null;
  /** The same balance in the item's packaging, e.g. "20 tube + 50 g". */
  packaged?: string;
  min: number | null;
  avgCost: number | null;
  state: StockState;
}

export const stockRows: StockRow[] = [
  { id: 'hc5', code: 'HC-60', name: 'Hair Color Matrix SoColor 60 g', variant: '5N', category: 'Pewarna', tracking: 'PER_TRANSACTION', base: 'g', balance: 1250, packaged: '20 tube + 50 g', min: 600, avgCost: 1250, state: 'OK' },
  { id: 'hc6', code: 'HC-60', name: 'Hair Color Matrix SoColor 60 g', variant: '6N', category: 'Pewarna', tracking: 'PER_TRANSACTION', base: 'g', balance: 420, packaged: '7 tube', min: 600, avgCost: 1250, state: 'LOW' },
  { id: 'hc7', code: 'HC-60', name: 'Hair Color Matrix SoColor 60 g', variant: '7N', category: 'Pewarna', tracking: 'PER_TRANSACTION', base: 'g', balance: -15, min: 600, avgCost: 1250, state: 'NEGATIVE' },
  { id: 'dev', code: 'DEV-1L', name: 'Developer Oxidant 6% 1 L', category: 'Pewarna', tracking: 'PER_TRANSACTION', base: 'ml', balance: 3400, packaged: '3 botol + 400 ml', min: 2000, avgCost: 85, state: 'OK' },
  { id: 'krt', code: 'KRT-500', name: 'Keratin Treatment Cream 500 ml', category: 'Perawatan', tracking: 'PER_TRANSACTION', base: 'ml', balance: 0, min: 500, avgCost: 640, state: 'OUT' },
  { id: 'shp', code: 'SHP-10', name: 'Shampoo Sachet 10 ml', category: 'Perawatan', tracking: 'PERIODIC', base: 'pcs', balance: 380, packaged: '1 karton + 7 pack', min: 240, avgCost: 1500, state: 'OK' },
  { id: 'kps', code: 'KPS', name: 'Kapas', category: 'Habis pakai', tracking: 'PERIODIC', base: 'g', balance: 1800, packaged: '≈ 3,6 bal', min: 500, avgCost: 90, state: 'OK' },
  { id: 'pmd', code: 'PMD-80', name: 'Pomade Nova Hold 80 g', category: 'Produk retail', tracking: 'PER_TRANSACTION', base: 'pcs', balance: 3, min: 6, avgCost: 42000, state: 'LOW' },
  { id: 'tsu', code: 'TSU', name: 'Tisu wajah', category: 'Habis pakai', tracking: 'NOT_TRACKED', base: 'pcs', balance: null, min: null, avgCost: null, state: 'NONE' },
];

export interface Movement {
  time: string;
  type: string;
  source: string;
  service?: string;
  performer?: string;
  actor: string;
  location: string;
  change: number;
  balance: number;
  unitCost: number;
  note?: string;
}

/** Hair Color 7N, ending below zero after the last service. */
export const movements: Movement[] = [
  { time: '1 Des 2026 09.00', type: 'OPENING_BALANCE', source: 'SA-2026-0001', actor: 'Linda Hartono', location: 'Nova Kemang', change: 240, balance: 240, unitCost: 1250 },
  { time: '4 Des 2026 10.15', type: 'SERVICE_CONSUMPTION', source: 'S-20261204-0007', service: 'Hair Coloring', performer: 'Rina', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -30, balance: 210, unitCost: 1250 },
  { time: '5 Des 2026 13.40', type: 'SERVICE_CONSUMPTION', source: 'S-20261205-0012', service: 'Hair Coloring', performer: 'Dewi', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -45, balance: 165, unitCost: 1250, note: 'rambut tebal' },
  { time: '6 Des 2026 11.05', type: 'ADJUSTMENT', source: 'ADJ-2026-0003', actor: 'Linda Hartono', location: 'Nova Kemang', change: -60, balance: 105, unitCost: 1250, note: 'Rusak' },
  { time: '7 Des 2026 15.30', type: 'SERVICE_CONSUMPTION', source: 'S-20261207-0021', service: 'Hair Coloring', performer: 'Rina', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -30, balance: 75, unitCost: 1250 },
  { time: '8 Des 2026 10.10', type: 'SERVICE_CONSUMPTION', source: 'S-20261208-0004', service: 'Hair Coloring', performer: 'Dewi', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -30, balance: 45, unitCost: 1250 },
  { time: '8 Des 2026 16.45', type: 'SERVICE_CONSUMPTION', source: 'S-20261208-0018', service: 'Hair Coloring', performer: 'Rina', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -30, balance: 15, unitCost: 1250 },
  { time: '9 Des 2026 11.20', type: 'SERVICE_CONSUMPTION', source: 'S-20261209-0042', service: 'Hair Coloring', performer: 'Rina', actor: 'Sari Wulandari', location: 'Nova Kemang', change: -30, balance: -15, unitCost: 1250 },
];

export const movementLabel: Record<string, string> = {
  OPENING_BALANCE: 'Opening balance',
  RECEIPT: 'Receipt',
  PURCHASE_RECEIPT: 'Purchase receipt',
  SALE_ISSUE: 'Sale',
  SERVICE_CONSUMPTION: 'Service usage',
  SALE_REVERSAL_RETURN: 'Returned from cancellation',
  ADJUSTMENT: 'Adjustment',
  COUNT_VARIANCE: 'Count variance',
  PERIODIC_CONSUMPTION: 'Periodic usage',
};

export interface StockDocument {
  number: string;
  type: 'OPENING_BALANCE' | 'RECEIPT' | 'ADJUSTMENT' | 'PURCHASE_RECEIPT';
  date: string;
  location: string;
  lines: number;
  by: string;
  status: 'POSTED' | 'WAITING_FOR_PRICE';
  /** null while the receipt waits for a price. */
  value: number | null;
  reference?: string;
}

export const documents: StockDocument[] = [
  { number: 'RCV-2026-0015', type: 'RECEIPT', date: '9 Des 2026', location: 'Nova Kemang', lines: 2, by: 'Sari Wulandari', status: 'WAITING_FOR_PRICE', value: null, reference: 'Toko Kosmetik Abadi' },
  { number: 'RCV-2026-0014', type: 'RECEIPT', date: '9 Des 2026', location: 'Nova Kemang', lines: 3, by: 'Sari Wulandari', status: 'POSTED', value: 2185000, reference: 'Toko Kosmetik Abadi' },
  { number: 'RCV-2026-0013', type: 'PURCHASE_RECEIPT', date: '8 Des 2026', location: 'Nova Kemang', lines: 2, by: 'Sari Wulandari', status: 'POSTED', value: 1500000, reference: 'PO-2026-0006' },
  { number: 'ADJ-2026-0004', type: 'ADJUSTMENT', date: '8 Des 2026', location: 'Nova Kemang', lines: 1, by: 'Linda Hartono', status: 'POSTED', value: -45000, reference: 'S-20261208-0019' },
  { number: 'ADJ-2026-0003', type: 'ADJUSTMENT', date: '6 Des 2026', location: 'Nova Kemang', lines: 1, by: 'Linda Hartono', status: 'POSTED', value: -75000 },
  { number: 'SA-2026-0001', type: 'OPENING_BALANCE', date: '1 Des 2026', location: 'Nova Kemang', lines: 42, by: 'Linda Hartono', status: 'POSTED', value: 18750000 },
];

export interface CountDoc {
  number: string;
  status: 'DRAFT' | 'COUNTING' | 'POSTED' | 'CANCELLED';
  location: string;
  scope: string;
  items: number;
  counted: number;
  counter: string;
  poster?: string;
  date: string;
  varianceValue?: number;
  /** Value of periodic usage recorded at completion. */
  usedValue?: number;
}

export const counts: CountDoc[] = [
  { number: 'OPN-2026-0003', status: 'COUNTING', location: 'Nova Kemang', scope: 'Pewarna, Perawatan', items: 8, counted: 5, counter: 'Sari Wulandari', date: '9 Des 2026' },
  { number: 'OPN-2026-0002', status: 'POSTED', location: 'Nova Kemang', scope: 'Semua item', items: 42, counted: 42, counter: 'Sari Wulandari', poster: 'Linda Hartono', date: '30 Nov 2026', varianceValue: -171500, usedValue: 1260000 },
  { number: 'OPN-2026-0001', status: 'CANCELLED', location: 'Nova Kemang', scope: 'Habis pakai', items: 6, counted: 0, counter: 'Sari Wulandari', date: '29 Nov 2026' },
];

export const suppliers = [
  { name: 'Toko Kosmetik Abadi', phone: '0812-8890-1122', orders: 4, note: 'Pewarna dan developer' },
  { name: 'CV Salon Supply Jaya', phone: '021-7788-4410', orders: 2, note: 'Shampoo sachet, kapas' },
  { name: 'PT Keratin Indonesia', phone: '0813-1100-2299', orders: 1, note: '' },
];

export interface PurchaseOrder {
  number: string;
  supplier: string;
  status: 'DRAFT' | 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
  date: string;
  expected: string;
  lines: number;
  total: number;
}

export const purchaseOrders: PurchaseOrder[] = [
  { number: 'PO-2026-0008', supplier: 'Toko Kosmetik Abadi', status: 'PARTIALLY_RECEIVED', date: '7 Des 2026', expected: '10 Des 2026', lines: 3, total: 3070000 },
  { number: 'PO-2026-0007', supplier: 'CV Salon Supply Jaya', status: 'ORDERED', date: '6 Des 2026', expected: '11 Des 2026', lines: 2, total: 3880000 },
  { number: 'PO-2026-0009', supplier: 'PT Keratin Indonesia', status: 'DRAFT', date: '9 Des 2026', expected: '—', lines: 1, total: 1280000 },
  { number: 'PO-2026-0006', supplier: 'Toko Kosmetik Abadi', status: 'RECEIVED', date: '2 Des 2026', expected: '5 Des 2026', lines: 2, total: 1500000 },
  { number: 'PO-2026-0005', supplier: 'CV Salon Supply Jaya', status: 'CANCELLED', date: '28 Nov 2026', expected: '—', lines: 1, total: 360000 },
];
