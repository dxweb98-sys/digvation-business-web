import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import type { DashboardPeriodPreset } from './dashboard-period';

const dashboardCopy = {
  activeBranch: { id: 'Lokasi aktif', en: 'Active location' },
  mainBranch: { id: 'Lokasi utama', en: 'Main location' },
  seeAll: { id: 'Lihat semua', en: 'See all' },
  expensesToday: { id: 'Pengeluaran hari ini', en: "Today's expenses" },
  activity: { id: 'Aktivitas', en: 'Activity' },
  transactionMovement: {
    id: 'Pergerakan pemasukan, pengeluaran, dan transaksi',
    en: 'Income, expense, and transaction movement',
  },
  revenueTrend: { id: 'Tren pendapatan', en: 'Revenue trend' },
  thisPeriod: { id: 'Periode ini', en: 'This period' },
  previousPeriod: { id: 'Periode sebelumnya', en: 'Previous period' },
  averagePerDay: { id: 'Rata-rata per hari', en: 'Average per day' },
  bestDay: { id: 'Hari terbaik', en: 'Best day' },
  bestWeek: { id: 'Minggu terbaik', en: 'Best week' },
  bestMonth: { id: 'Bulan terbaik', en: 'Best month' },
  showData: { id: 'Lihat data per hari', en: 'Show daily data' },
  showLess: { id: 'Lihat lebih sedikit', en: 'Show fewer' },
  dataPerDay: { id: 'Data per hari', en: 'Data per day' },
  dataPerWeek: { id: 'Data per minggu', en: 'Data per week' },
  dataPerMonth: { id: 'Data per bulan', en: 'Data per month' },
  weeksUnit: { id: 'minggu', en: 'weeks' },
  monthsUnit: { id: 'bulan', en: 'months' },
  closeData: { id: 'Tutup', en: 'Close' },
  dateColumn: { id: 'Tanggal', en: 'Date' },
  differenceColumn: { id: 'Selisih', en: 'Change' },
  revenueTrendError: {
    id: 'Tren pendapatan tidak dapat dimuat.',
    en: 'The revenue trend could not be loaded.',
  },
  today: { id: 'Hari ini', en: 'Today' },
  last7Days: { id: '7 hari terakhir', en: 'Last 7 days' },
  last30Days: { id: '30 hari terakhir', en: 'Last 30 days' },
  thisMonth: { id: 'Bulan ini', en: 'This month' },
  lastMonth: { id: 'Bulan lalu', en: 'Last month' },
  thisYear: { id: 'Tahun ini', en: 'This year' },
  daysUnit: { id: 'hari', en: 'days' },
  customRange: { id: 'Rentang khusus', en: 'Custom range' },
  filterTitle: { id: 'Filter dasbor', en: 'Dashboard filter' },
  filterOpen: { id: 'Buka filter dasbor', en: 'Open dashboard filter' },
  filterClose: { id: 'Tutup', en: 'Close' },
  periodLabel: { id: 'Periode', en: 'Period' },
  dateRange: { id: 'Rentang tanggal', en: 'Date range' },
  compareWith: { id: 'Bandingkan dengan', en: 'Compare with' },
  compareLabel: { id: 'Bandingkan', en: 'Compare' },
  compareNone: { id: 'Tanpa pembanding', en: 'No comparison' },
  compareLastYear: { id: 'Tahun lalu', en: 'Last year' },
  removeFilter: { id: 'Hapus filter', en: 'Remove filter' },
  resetFilter: { id: 'Atur ulang', en: 'Reset' },
  applyFilter: { id: 'Terapkan', en: 'Apply' },
  comparedWith: { id: 'dibanding', en: 'compared with' },
  fromPrevious: { id: 'dari', en: 'from' },
  newAmount: { id: 'Baru', en: 'New' },
  revenue: { id: 'Pendapatan', en: 'Revenue' },
  expenses: { id: 'Pengeluaran', en: 'Expenses' },
  netRevenue: { id: 'Pendapatan bersih', en: 'Net revenue' },
  transactions: { id: 'Transaksi', en: 'Transactions' },
  sold: { id: 'terjual', en: 'sold' },
  txShort: { id: 'trx', en: 'tx' },
  noActivity: {
    id: 'Belum ada aktivitas.',
    en: 'No activity has been recorded yet.',
  },
  summaryLoading: { id: 'Memuat ringkasan…', en: 'Loading summary…' },
  summaryError: {
    id: 'Ringkasan tidak dapat dimuat.',
    en: 'The summary could not be loaded.',
  },
  activityError: {
    id: 'Aktivitas terbaru tidak dapat dimuat.',
    en: 'Recent activity could not be loaded.',
  },
  transactionCompletion: { id: 'Penyelesaian transaksi', en: 'Transaction completion' },
  finalized: { id: 'Selesai', en: 'Completed' },
  inProgress: { id: 'Dikerjakan', en: 'In progress' },
  voided: { id: 'Dibatalkan', en: 'Voided' },
  finalizedOf: { id: 'selesai', en: 'completed' },
  topItems: { id: 'Item terlaris', en: 'Top items' },
  topEmployees: { id: 'Karyawan teratas', en: 'Top employees' },
  paymentMix: { id: 'Komposisi pembayaran', en: 'Payment mix' },
  total: { id: 'Total', en: 'Total' },
  bestSeller: { id: 'Terlaris', en: 'Best seller' },
  lastTransactions: { id: 'Transaksi terakhir', en: 'Last transactions' },
  businessInsight: { id: 'Ringkasan bisnis', en: 'Business summary' },
  insightComparison: {
    id: 'Dibanding periode sebelumnya',
    en: 'Compared with the previous period',
  },
  insightSource: {
    id: 'Berdasarkan ringkasan laporan periode ini.',
    en: 'Based on the reporting summary for this period.',
  },
  noSummary: {
    id: 'Belum ada data ringkasan untuk periode ini.',
    en: 'No summary data is available for this period.',
  },
  noRecentTransactions: {
    id: 'Belum ada transaksi pada periode ini.',
    en: 'No transactions were recorded in this period.',
  },
  salesUnavailable: { id: 'Ringkasan penjualan tidak tersedia', en: 'Sales reporting unavailable' },
  salesUnavailableDescription: {
    id: 'Anda tidak memiliki akses ke ringkasan penjualan.',
    en: 'You do not have access to sales summary data.',
  },
  selectLocation: { id: 'Pilih lokasi', en: 'Select a location' },
  selectLocationDescription: {
    id: 'Pilih lokasi sebelum memuat ringkasan dasbor.',
    en: 'Choose a location before loading dashboard summaries.',
  },
  revenueHigher: { id: 'Pendapatan lebih tinggi', en: 'Revenue is higher' },
  revenueLower: { id: 'Pendapatan lebih rendah', en: 'Revenue is lower' },
  transactionHigher: { id: 'Volume transaksi lebih tinggi', en: 'Transaction volume is higher' },
  transactionLower: { id: 'Volume transaksi lebih rendah', en: 'Transaction volume is lower' },
  previousMonthSuffix: { id: 'dibanding periode sebelumnya.', en: 'than the previous period.' },
  averageTransactionValue: { id: 'Rata-rata nilai transaksi', en: 'Average transaction value' },
  leadingPayment: {
    id: 'adalah metode pembayaran utama periode ini.',
    en: 'is the leading payment method in this period.',
  },
  noRevenueMonth: {
    id: 'Belum ada pendapatan pada periode ini.',
    en: 'No revenue was recorded in this period.',
  },
  noTransactionsMonth: {
    id: 'Belum ada transaksi pada periode ini.',
    en: 'No transactions were recorded in this period.',
  },
} as const;

export type DashboardCopyKey = keyof typeof dashboardCopy;

export const PRESET_COPY: Record<DashboardPeriodPreset, DashboardCopyKey> = {
  today: 'today',
  '7d': 'last7Days',
  '30d': 'last30Days',
  month: 'thisMonth',
  lastMonth: 'lastMonth',
  year: 'thisYear',
  custom: 'customRange',
};

export function useDashboardI18n() {
  const { locale } = useBackofficeLocalization();
  return {
    locale,
    text(key: DashboardCopyKey) {
      return dashboardCopy[key][locale];
    },
  };
}
