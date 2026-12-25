import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';

export const workforceCopy: Record<string, { id: string; en: string }> = {
  'Manage employees available to POS operations.': {
    id: 'Kelola karyawan yang tersedia untuk operasional kasir.',
    en: 'Manage employees available to POS operations.',
  },
  Event: { id: 'Kejadian', en: 'Event' },
  'Date / Time': { id: 'Tanggal', en: 'Date' },
  Tenure: { id: 'Lama bekerja', en: 'Tenure' },
  Automatic: { id: 'Otomatis', en: 'Automatic' },
  'This employee remains in historical records but cannot be selected for new POS assignments.': {
    id: 'Tetap ada di riwayat, tetapi tidak bisa dipilih untuk penugasan baru.',
    en: 'Stays in history but cannot be selected for new assignments.',
  },
  'This employee can be selected for POS assignments again.': {
    id: 'Bisa dipilih lagi untuk penugasan baru.',
    en: 'Can be selected for new assignments again.',
  },
  'After deactivating': { id: 'Setelah dinonaktifkan', en: 'After deactivating' },
  'After reactivating': { id: 'Setelah diaktifkan', en: 'After reactivating' },
  'Not shown in Service performer and Product seller selection. History stays intact. Can be reactivated anytime.':
    {
      id: 'Tidak muncul di pilihan jasa dan penjual produk. Riwayat tetap utuh. Bisa diaktifkan kembali kapan saja.',
      en: 'Not shown in Service performer and Product seller selection. History stays intact. Can be reactivated anytime.',
    },
  'Shown again in Service performer and Product seller selection, based on its eligibility settings.':
    {
      id: 'Muncul lagi di pilihan jasa dan penjual produk sesuai pengaturan kelayakannya.',
      en: 'Shown again in Service performer and Product seller selection, based on its eligibility settings.',
    },
  'Reason is optional and will be recorded in employee history.': {
    id: 'Opsional. Tercatat di riwayat karyawan.',
    en: 'Optional. Recorded in employee history.',
  },
  'Optional reason for this status change': {
    id: 'Alasan perubahan status (opsional)',
    en: 'Reason for this status change (optional)',
  },
  'Employee data': { id: 'Data karyawan', en: 'Employee data' },
  'Active employee': { id: 'Karyawan aktif', en: 'Active employee' },
  'Inactive: not shown in Service performer and Product seller selection.': {
    id: 'Nonaktif: tidak muncul di pilihan jasa dan penjual produk.',
    en: 'Inactive: not shown in Service performer and Product seller selection.',
  },
  'Active position': { id: 'Jabatan aktif', en: 'Active position' },
  'Inactive: employees in this position cannot be assigned to services.': {
    id: 'Nonaktif: karyawan dengan jabatan ini tidak bisa ditugaskan mengerjakan jasa.',
    en: 'Inactive: employees in this position cannot be assigned to services.',
  },
  'For example, Therapist': { id: 'Contoh: Terapis', en: 'For example, Therapist' },
  Position: { id: 'Jabatan', en: 'Position' },
  Positions: { id: 'Jabatan', en: 'Positions' },
  Attendance: { id: 'Absensi', en: 'Attendance' },
  'Attendance Report': { id: 'Laporan absensi', en: 'Attendance report' },
  'Attendance activity': { id: 'Aktivitas absensi', en: 'Attendance activity' },
  'Export CSV': { id: 'Ekspor CSV', en: 'Export CSV' },
  'Total Records': { id: 'Total catatan', en: 'Total records' },
  'Present Count': { id: 'Jumlah hadir', en: 'Present count' },
  'Absent Count': { id: 'Jumlah tidak hadir', en: 'Absent count' },
  'Leave Count': { id: 'Jumlah izin', en: 'Leave count' },
  'Sick Count': { id: 'Jumlah sakit', en: 'Sick count' },
  'Attendance Date': { id: 'Tanggal absensi', en: 'Attendance date' },
  'Check In': { id: 'Jam masuk', en: 'Check in' },
  'Check Out': { id: 'Jam pulang', en: 'Check out' },
  'Search employee code or name': {
    id: 'Cari kode atau nama karyawan',
    en: 'Search employee code or name',
  },
  'Search employee code or name...': {
    id: 'Cari kode atau nama karyawan...',
    en: 'Search employee code or name...',
  },
  'Employee profile': { id: 'Profil karyawan', en: 'Employee profile' },
  'Employment information': { id: 'Informasi kepegawaian', en: 'Employment information' },
  'Lifecycle history': { id: 'Riwayat status', en: 'Status history' },
  'Attendance summary': { id: 'Ringkasan absensi', en: 'Attendance summary' },
  'Attendance history': { id: 'Riwayat absensi', en: 'Attendance history' },
  'Status changes remain auditable and do not remove historical employee references.': {
    id: 'Perubahan status tetap tersimpan dalam riwayat.',
    en: 'Status changes remain in history.',
  },
  'System information': { id: 'Informasi data', en: 'Record information' },
  'Record version': { id: 'Versi data', en: 'Record version' },
  'Position not set': { id: 'Jabatan belum diatur', en: 'Position not set' },
  'Not set': { id: 'Belum diatur', en: 'Not set' },
  'Service assignment': { id: 'Penugasan jasa', en: 'Service assignment' },
  'Work eligibility': { id: 'Kelayakan kerja', en: 'Work eligibility' },
  'Eligible as Service performer': {
    id: 'Pelaksana jasa',
    en: 'Eligible as Service performer',
  },
  'The employee can be assigned to service work when the position allows it.': {
    id: 'Bisa ditugaskan mengerjakan jasa jika jabatannya mengizinkan.',
    en: 'The employee can be assigned to service work when the position allows it.',
  },
  'Eligible for Product sales attribution': {
    id: 'Penjual produk',
    en: 'Eligible for Product sales attribution',
  },
  'The employee can be chosen as the seller of a Product in a sale.': {
    id: 'Bisa dipilih sebagai penjual produk di transaksi.',
    en: 'The employee can be chosen as the seller of a Product in a sale.',
  },
  'Product sales': { id: 'Penjualan produk', en: 'Product sales' },
  'Can sell products': { id: 'Dapat menjual produk', en: 'Can sell products' },
  'Cannot sell products': { id: 'Tidak dapat menjual produk', en: 'Cannot sell products' },
  'Can perform services': { id: 'Dapat mengerjakan jasa', en: 'Can perform services' },
  'Cannot perform services': {
    id: 'Tidak dapat mengerjakan jasa',
    en: 'Cannot perform services',
  },
  'Allow employees in this position to be assigned to service work.': {
    id: 'Izinkan karyawan dengan jabatan ini mengerjakan jasa.',
    en: 'Allow employees in this position to perform services.',
  },
  'Add position': { id: 'Tambah jabatan', en: 'Add position' },
  'Edit position': { id: 'Ubah jabatan', en: 'Edit position' },
  'Position code': { id: 'Kode jabatan', en: 'Position code' },
  'Position name': { id: 'Nama jabatan', en: 'Position name' },
  'Search position code or name...': {
    id: 'Cari kode atau nama jabatan...',
    en: 'Search position code or name...',
  },
  'No positions are available.': { id: 'Belum ada jabatan.', en: 'No positions are available.' },
  'No matching positions found.': {
    id: 'Tidak ada jabatan yang sesuai.',
    en: 'No matching positions found.',
  },
  'Position added.': { id: 'Jabatan ditambahkan.', en: 'Position added.' },
  'Position updated.': { id: 'Jabatan diperbarui.', en: 'Position updated.' },
  'Could not save position.': {
    id: 'Jabatan tidak dapat disimpan.',
    en: 'Could not save position.',
  },
  'Deactivate position': { id: 'Nonaktifkan jabatan', en: 'Deactivate position' },
  'Reactivate position': { id: 'Aktifkan kembali jabatan', en: 'Reactivate position' },
  'Existing historical assignments remain unchanged. New service assignments require an active eligible position.':
    {
      id: 'Penugasan lama tetap tersimpan. Penugasan baru memerlukan jabatan aktif yang sesuai.',
      en: 'Previous assignments remain in history. New assignments require an eligible active position.',
    },
  'Select position': { id: 'Pilih jabatan', en: 'Select position' },
  'All positions': { id: 'Semua jabatan', en: 'All positions' },
  'Attendance date': { id: 'Tanggal absensi', en: 'Attendance date' },
  'Select attendance date': { id: 'Pilih tanggal absensi', en: 'Select attendance date' },
  Present: { id: 'Hadir', en: 'Present' },
  Absent: { id: 'Tidak hadir', en: 'Absent' },
  Leave: { id: 'Izin', en: 'Leave' },
  Sick: { id: 'Sakit', en: 'Sick' },
  'Record attendance': { id: 'Catat absensi', en: 'Record attendance' },
  'Edit attendance': { id: 'Ubah absensi', en: 'Edit attendance' },
  'Adjust attendance': { id: 'Penyesuaian absensi', en: 'Adjust attendance' },
  'Select one or more employees, then apply the same attendance adjustment.': {
    id: 'Pilih karyawan lalu terapkan penyesuaian yang sama.',
    en: 'Select employees and apply the same adjustment.',
  },
  'Select visible': { id: 'Pilih yang tampil', en: 'Select visible' },
  'Clear selection': { id: 'Hapus pilihan', en: 'Clear selection' },
  'employees selected': { id: 'karyawan dipilih', en: 'employees selected' },
  'employees updated': { id: 'karyawan diperbarui', en: 'employees updated' },
  'Attendance adjustment saved.': {
    id: 'Penyesuaian absensi disimpan.',
    en: 'Attendance adjustment saved.',
  },
  'attendance records': { id: 'catatan absensi', en: 'attendance records' },
  'Saving...': { id: 'Menyimpan...', en: 'Saving...' },
  'Attendance status': { id: 'Status absensi', en: 'Attendance status' },
  'Check in': { id: 'Jam masuk', en: 'Check in' },
  'Check out': { id: 'Jam pulang', en: 'Check out' },
  'Check in (optional)': { id: 'Jam masuk (opsional)', en: 'Check in (optional)' },
  'Check out (optional)': { id: 'Jam pulang (opsional)', en: 'Check out (optional)' },
  'Check-in and check-out times are optional for now.': {
    id: 'Jam masuk dan pulang bersifat opsional.',
    en: 'Check-in and check-out times are optional.',
  },
  'Optional reason or attendance note': {
    id: 'Alasan atau catatan absensi (opsional)',
    en: 'Optional reason or attendance note',
  },
  'No matching employees found.': {
    id: 'Tidak ada karyawan yang sesuai.',
    en: 'No matching employees found.',
  },
  Note: { id: 'Catatan', en: 'Note' },
  Source: { id: 'Sumber', en: 'Source' },
  Local: { id: 'Lokal', en: 'Local' },
  HRIS: { id: 'HRIS', en: 'HRIS' },
  'Recorded by': { id: 'Dicatat oleh', en: 'Recorded by' },
  'Attendance saved.': { id: 'Absensi disimpan.', en: 'Attendance saved.' },
  'Could not save attendance.': {
    id: 'Absensi tidak dapat disimpan.',
    en: 'Could not save attendance.',
  },
  'No attendance has been recorded for this date.': {
    id: 'Belum ada absensi untuk tanggal ini.',
    en: 'No attendance has been recorded for this date.',
  },
  'Attendance is recorded by authorized supervisors or managers. HRIS-sourced records remain read-only locally.':
    {
      id: 'Absensi dapat diubah oleh pengguna yang berwenang. Data dari HRIS hanya dapat dilihat.',
      en: 'Authorized users can update attendance. HRIS records are read-only.',
    },
  'Review the daily roster, find an employee quickly, and record attendance without leaving this view.':
    {
      id: 'Lihat daftar karyawan dan catat absensi harian.',
      en: 'Review employees and record daily attendance.',
    },
  'Review attendance history by day, month, or a custom date range.': {
    id: 'Lihat riwayat absensi berdasarkan periode.',
    en: 'Review attendance history by period.',
  },
  'Showing attendance records for the selected period and filters.': {
    id: 'Menampilkan absensi sesuai periode dan filter.',
    en: 'Showing attendance for the selected period and filters.',
  },
  Period: { id: 'Periode', en: 'Period' },
  Daily: { id: 'Harian', en: 'Daily' },
  Monthly: { id: 'Bulanan', en: 'Monthly' },
  Month: { id: 'Bulan', en: 'Month' },
  'Date range': { id: 'Rentang tanggal', en: 'Date range' },
  'From date': { id: 'Dari tanggal', en: 'From date' },
  'To date': { id: 'Sampai tanggal', en: 'To date' },
  Employee: { id: 'Karyawan', en: 'Employee' },
  'All employees': { id: 'Semua karyawan', en: 'All employees' },
  'All statuses': { id: 'Semua status', en: 'All statuses' },
  'Reset filters': { id: 'Reset filter', en: 'Reset filters' },
  'This month': { id: 'Bulan ini', en: 'This month' },
  'No attendance history is available.': {
    id: 'Belum ada riwayat absensi.',
    en: 'No attendance history is available.',
  },
  'Could not load attendance history.': {
    id: 'Riwayat absensi tidak dapat dimuat.',
    en: 'Could not load attendance history.',
  },
  'Identity & employment': { id: 'Identitas & kepegawaian', en: 'Identity & employment' },
  'Service work and Product sales attribution are set separately.': {
    id: 'Pekerjaan jasa dan penjualan produk diatur terpisah.',
    en: 'Service work and Product sales attribution are set separately.',
  },
  'Shown in Operational Service performer selection.': {
    id: 'Muncul di pilihan pelaksana jasa Operational.',
    en: 'Shown in Operational Service performer selection.',
  },
  'Not shown in Operational Service performer selection.': {
    id: 'Tidak muncul di pilihan pelaksana jasa Operational.',
    en: 'Not shown in Operational Service performer selection.',
  },
  'Employee is inactive.': { id: 'Karyawan nonaktif.', en: 'Employee is inactive.' },
  'Not enabled as a Service performer.': {
    id: 'Belum diaktifkan sebagai pelaksana jasa.',
    en: 'Not enabled as a Service performer.',
  },
  'No position assigned.': { id: 'Jabatan belum diatur.', en: 'No position assigned.' },
  'Position is inactive.': { id: 'Jabatan nonaktif.', en: 'Position is inactive.' },
  'Position does not allow Service assignment.': {
    id: 'Jabatan tidak mengizinkan penugasan jasa.',
    en: 'Position does not allow Service assignment.',
  },
  'Service work needs an active employee enabled as a Service performer, with an active position that allows Service assignment.':
    {
      id: 'Pekerjaan jasa memerlukan karyawan aktif yang diaktifkan sebagai pelaksana jasa, dengan jabatan aktif yang mengizinkan penugasan jasa.',
      en: 'Service work needs an active employee enabled as a Service performer, with an active position that allows Service assignment.',
    },
};

export function useWorkforceLocalization() {
  const localization = useBackofficeLocalization();
  const copy = (value: string) =>
    workforceCopy[value]?.[localization.locale] ?? localization.copy(value);
  return { ...localization, copy };
}
