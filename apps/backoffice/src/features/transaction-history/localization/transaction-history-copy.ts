/** Every Transaction History string, intentionally in both Backoffice languages. */
export const transactionHistoryCopy: Record<string, { id: string; en: string }> = {
  // Page and list
  'Transaction history': { id: 'Riwayat transaksi', en: 'Transaction history' },
  'Review transactions, payments, and work status.': {
    id: 'Tinjau transaksi, pembayaran, dan status pengerjaan.',
    en: 'Review transactions, payments, and work status.',
  },
  'Search number, reference, or location...': {
    id: 'Cari nomor, referensi, atau lokasi...',
    en: 'Search number, reference, or location...',
  },
  Date: { id: 'Tanggal', en: 'Date' },
  Period: { id: 'Periode', en: 'Period' },
  'Transaction number': { id: 'Kode transaksi', en: 'Transaction number' },
  Total: { id: 'Total', en: 'Total' },
  'Transaction status': { id: 'Status transaksi', en: 'Transaction status' },
  Payment: { id: 'Pembayaran', en: 'Payment' },
  Work: { id: 'Pengerjaan', en: 'Work' },
  'Payment status': { id: 'Status pembayaran', en: 'Payment status' },
  'Work status': { id: 'Status pengerjaan', en: 'Work status' },
  'View transaction': { id: 'Lihat transaksi', en: 'View transaction' },
  'No transactions match the current filters.': {
    id: 'Tidak ada transaksi yang sesuai dengan filter.',
    en: 'No transactions match the current filters.',
  },
  'Could not load transaction history.': {
    id: 'Riwayat transaksi tidak dapat dimuat.',
    en: 'Could not load transaction history.',
  },
  'Try loading transaction history again.': {
    id: 'Coba muat ulang riwayat transaksi.',
    en: 'Try loading transaction history again.',
  },

  // Transaction status
  Open: { id: 'Terbuka', en: 'Open' },
  Completed: { id: 'Selesai', en: 'Completed' },
  'Completed on': { id: 'Diselesaikan', en: 'Completed on' },
  Cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
  // A completed Sale cancelled afterwards. Whether money went back is the separate refund state.
  'Cancelled after completion': {
    id: 'Dibatalkan setelah selesai',
    en: 'Cancelled after completion',
  },
  'Completed before cancellation': {
    id: 'Selesai sebelum pembatalan',
    en: 'Completed before cancellation',
  },

  // Payment summary
  'Not paid': { id: 'Belum dibayar', en: 'Not paid' },
  'No payment': { id: 'Tanpa pembayaran', en: 'No payment' },
  'Nothing to pay': { id: 'Tidak ada tagihan', en: 'Nothing to pay' },
  'Payment pending': { id: 'Menunggu pembayaran', en: 'Payment pending' },
  'Partially paid': { id: 'Dibayar sebagian', en: 'Partially paid' },
  Paid: { id: 'Lunas', en: 'Paid' },
  'Paid (split)': { id: 'Lunas (pembayaran terpisah)', en: 'Paid (split)' },
  'Partially refunded': { id: 'Dana dikembalikan sebagian', en: 'Partly refunded' },
  Refunded: { id: 'Dana dikembalikan penuh', en: 'Fully refunded' },

  // Payment attempts (raw statuses, used by the attempt filter and attempt history)
  Pending: { id: 'Menunggu', en: 'Pending' },
  Succeeded: { id: 'Berhasil', en: 'Succeeded' },
  Failed: { id: 'Gagal', en: 'Failed' },
  Expired: { id: 'Kedaluwarsa', en: 'Expired' },

  // Work summary
  'No tracked work': { id: 'Tanpa pengerjaan', en: 'No tracked work' },
  // Tracked Service work that has not been placed in the work queue yet.
  'Not queued yet': { id: 'Belum masuk antrean', en: 'Not queued yet' },
  Waiting: { id: 'Menunggu', en: 'Waiting' },
  'In progress': { id: 'Dikerjakan', en: 'In progress' },

  // Payment methods
  Cash: { id: 'Tunai', en: 'Cash' },
  'Bank transfer': { id: 'Transfer bank', en: 'Bank transfer' },
  'E-wallet': { id: 'Dompet digital', en: 'E-wallet' },
  QRIS: { id: 'QRIS', en: 'QRIS' },

  // Detail
  'Transaction details': { id: 'Detail transaksi', en: 'Transaction details' },
  'Loading transaction details...': {
    id: 'Memuat detail transaksi...',
    en: 'Loading transaction details...',
  },
  'Could not load transaction details.': {
    id: 'Detail transaksi tidak dapat dimuat.',
    en: 'Could not load transaction details.',
  },
  'Close this dialog and try again.': {
    id: 'Tutup dialog ini lalu coba lagi.',
    en: 'Close this dialog and try again.',
  },
  Invoice: { id: 'Faktur', en: 'Invoice' },
  Customer: { id: 'Pelanggan', en: 'Customer' },
  Member: { id: 'Member', en: 'Member' },
  'Transaction items': { id: 'Item transaksi', en: 'Transaction items' },
  Items: { id: 'Item', en: 'Items' },
  Quantity: { id: 'Jumlah', en: 'Quantity' },
  'items count': { id: 'item', en: 'items' },
  Details: { id: 'Rincian', en: 'Details' },
  Code: { id: 'Kode', en: 'Code' },
  'Created on': { id: 'Dibuat pada', en: 'Created on' },
  'Promotion code': { id: 'Kode promo', en: 'Promotion code' },
  History: { id: 'Riwayat', en: 'History' },
  'events count': { id: 'kejadian', en: 'events' },
  'View all history': { id: 'Lihat semua riwayat', en: 'View all history' },
  'Transaction created': { id: 'Transaksi dibuat', en: 'Transaction created' },
  'Payment received': { id: 'Pembayaran diterima', en: 'Payment received' },
  'Payment correction saved': { id: 'Koreksi pembayaran disimpan', en: 'Payment correction saved' },
  'Refund recorded': { id: 'Pengembalian dana dicatat', en: 'Refund recorded' },
  'Transaction completed': { id: 'Transaksi selesai', en: 'Transaction completed' },
  'Transaction reversed event': { id: 'Transaksi dibalik', en: 'Transaction reversed event' },
  'Transaction voided': { id: 'Transaksi dibatalkan', en: 'Transaction voided' },
  Service: { id: 'Jasa', en: 'Service' },
  Product: { id: 'Produk', en: 'Product' },
  Qty: { id: 'Jml', en: 'Qty' },
  each: { id: 'per item', en: 'each' },
  'per unit': { id: 'per unit', en: 'per unit' },
  Discount: { id: 'Diskon', en: 'Discount' },
  'Worked by': { id: 'Dikerjakan oleh', en: 'Worked by' },
  others: { id: 'lainnya', en: 'others' },
  people: { id: 'orang', en: 'people' },
  'Sold by': { id: 'Dijual oleh', en: 'Sold by' },
  Unit: { id: 'Unit', en: 'Unit' },
  'Not assigned': { id: 'Belum ditugaskan', en: 'Not assigned' },
  'Unknown employee': { id: 'Karyawan tidak dikenal', en: 'Unknown employee' },
  'Additional items': { id: 'Item tambahan', en: 'Additional items' },
  'Included in service price': { id: 'Termasuk harga jasa', en: 'Included in service price' },
  'Price breakdown': { id: 'Rincian harga', en: 'Price breakdown' },
  'Service price': { id: 'Harga jasa', en: 'Service price' },
  Included: { id: 'Termasuk', en: 'Included' },
  Order: { id: 'Pesanan', en: 'Order' },
  Additions: { id: 'Tambahan', en: 'Additions' },
  Deduction: { id: 'Potongan', en: 'Deduction' },
  'Applies to': { id: 'Berlaku untuk', en: 'Applies to' },
  'Item discount': { id: 'Diskon item', en: 'Item discount' },
  'Item total': { id: 'Total item', en: 'Item total' },
  'Removed or corrected items': {
    id: 'Item yang dihapus atau dikoreksi',
    en: 'Removed or corrected items',
  },
  'Not part of the billed total.': {
    id: 'Tidak termasuk dalam total tagihan.',
    en: 'Not part of the billed total.',
  },
  Charges: { id: 'Rincian tagihan', en: 'Billing details' },
  Subtotal: { id: 'Subtotal', en: 'Subtotal' },
  'Loyalty redemption': { id: 'Penukaran poin', en: 'Loyalty redemption' },
  points: { id: 'poin', en: 'points' },
  Tax: { id: 'Pajak', en: 'Tax' },
  Payments: { id: 'Pembayaran', en: 'Payments' },
  'No payments recorded yet.': { id: 'Belum ada pembayaran.', en: 'No payments recorded yet.' },
  'Total paid': { id: 'Total dibayar', en: 'Total paid' },
  'Total refunded': { id: 'Total dikembalikan', en: 'Total refunded' },
  'Manual refund': { id: 'Pengembalian manual', en: 'Manual refund' },

  // Payment correction: the recording was wrong, the money was not
  'Payment correction': { id: 'Koreksi pembayaran', en: 'Payment correction' },
  'Payment corrections': { id: 'Koreksi pembayaran', en: 'Payment corrections' },
  'Payment correction explanation': {
    id: 'Perbaiki pencatatan pembayaran tanpa mengubah total yang dibayar pelanggan.',
    en: 'Correct how the payment was recorded without changing the total the customer paid.',
  },
  'Correction history': { id: 'Riwayat koreksi', en: 'Correction history' },
  'Effective payment': { id: 'Pembayaran efektif', en: 'Effective payment' },
  'Corrected by': { id: 'Dikoreksi oleh', en: 'Corrected by' },
  'Corrected on': { id: 'Waktu koreksi', en: 'Corrected on' },
  'Correction reason': { id: 'Alasan', en: 'Reason' },
  'Reason for correction': { id: 'Alasan koreksi', en: 'Reason for correction' },
  'Correction after reconciliation': {
    id: 'Koreksi setelah rekonsiliasi',
    en: 'Correction after reconciliation',
  },
  'Correction after reconciliation note': {
    id: 'Rekonsiliasi yang sudah ditutup tidak diubah. Selisihnya masuk ke penyelesaian berikutnya.',
    en: 'The closed reconciliation is not changed. The difference goes to the next settlement.',
  },
  'Corrects an earlier correction': {
    id: 'Mengoreksi koreksi sebelumnya',
    en: 'Corrects an earlier correction',
  },
  'Correction reduced': { id: 'Dikurangi', en: 'Reduced' },
  'Correction added': { id: 'Ditambah', en: 'Added' },
  'Recorded now': { id: 'Tercatat sekarang', en: 'Recorded now' },
  'Correct recording': { id: 'Metode pembayaran', en: 'Payment methods' },
  'Correction changes': { id: 'Perubahan', en: 'Changes' },
  'Total changes': { id: 'Total perubahan', en: 'Total changes' },
  'Nothing to change yet.': { id: 'Belum ada perubahan.', en: 'Nothing to change yet.' },
  'Changes to record': { id: 'Perubahan', en: 'Changes' },
  'Add payment method': { id: 'Tambah metode pembayaran', en: 'Add payment method' },
  'Two route balance hint': {
    id: 'Ubah salah satu nominal, metode lainnya akan menyesuaikan otomatis.',
    en: 'Change one amount and the other method adjusts automatically.',
  },
  'Remove payment method': { id: 'Hapus metode pembayaran', en: 'Remove payment method' },
  'Left to allocate': { id: 'Sisa yang perlu dialokasikan', en: 'Left to allocate' },
  'Allocated beyond the total paid': {
    id: 'Alokasi melebihi total dibayar',
    en: 'Allocated beyond the total paid',
  },
  'Save correction': { id: 'Simpan koreksi', en: 'Save correction' },
  'For example, the payment amount was entered wrongly': {
    id: 'Contoh: Salah memasukkan nominal pembayaran',
    en: 'For example, the payment amount was entered wrongly',
  },
  'Payment correction saved.': {
    id: 'Koreksi pembayaran disimpan.',
    en: 'Payment correction saved.',
  },
  'Could not save the payment correction.': {
    id: 'Koreksi pembayaran tidak dapat disimpan.',
    en: 'Could not save the payment correction.',
  },
  'The total paid must stay the same.': {
    id: 'Total dibayar harus tetap sama.',
    en: 'The total paid must stay the same.',
  },
  'A route cannot give away more than was recorded on it.': {
    id: 'Satu jalur pembayaran tidak dapat dikurangi melebihi yang tercatat di jalur itu.',
    en: 'A route cannot give away more than was recorded on it.',
  },
  'A payment route is no longer available. Reload and choose again.': {
    id: 'Ada jalur pembayaran yang tidak lagi tersedia. Muat ulang dan pilih lagi.',
    en: 'A payment route is no longer available. Reload and choose again.',
  },
  'This transaction can no longer have its payments corrected.': {
    id: 'Pembayaran transaksi ini tidak dapat dikoreksi lagi.',
    en: 'This transaction can no longer have its payments corrected.',
  },
  'You are not allowed to correct payments.': {
    id: 'Anda tidak memiliki izin untuk mengoreksi pembayaran.',
    en: 'You are not allowed to correct payments.',
  },
  'Balance due': { id: 'Sisa tagihan', en: 'Balance due' },
  'Cash received': { id: 'Uang diterima', en: 'Cash received' },
  Change: { id: 'Kembalian', en: 'Change' },
  Reference: { id: 'Referensi', en: 'Reference' },
  Refunds: { id: 'Pengembalian dana', en: 'Refunds' },
  'Refund of': { id: 'Pengembalian untuk', en: 'Refund of' },
  'Other payment attempts': { id: 'Percobaan pembayaran lain', en: 'Other payment attempts' },
  'Not counted toward the transaction payment.': {
    id: 'Tidak dihitung dalam pembayaran transaksi.',
    en: 'Not counted toward the transaction payment.',
  },
  'Transaction cancellation': { id: 'Pembatalan transaksi', en: 'Transaction cancellation' },
  Reason: { id: 'Alasan', en: 'Reason' },
  'Cancelled on': { id: 'Dibatalkan pada', en: 'Cancelled on' },
  'Money returned to the customer': {
    id: 'Dana ke pelanggan',
    en: 'Money returned to the customer',
  },
  'Fully refunded': { id: 'Dana dikembalikan penuh', en: 'Fully refunded' },
  'Partly refunded': { id: 'Dana dikembalikan sebagian', en: 'Partly refunded' },
  'No refund recorded': { id: 'Tidak ada pengembalian dana', en: 'No refund recorded' },
  'Cancelled by': { id: 'Dibatalkan oleh', en: 'Cancelled by' },
  'Refund reason': { id: 'Alasan pengembalian', en: 'Refund reason' },
  'Refunded by': { id: 'Dikembalikan oleh', en: 'Refunded by' },
  'Refunded on': { id: 'Dikembalikan pada', en: 'Refunded on' },
  'For example, the customer cancelled the order': {
    id: 'Contoh: pelanggan membatalkan pesanan',
    en: 'For example, the customer cancelled the order',
  },
  Close: { id: 'Tutup', en: 'Close' },
  Cancel: { id: 'Batal', en: 'Cancel' },

  // Refund
  Refund: { id: 'Pengembalian dana', en: 'Refund' },
  'Money return': { id: 'Pengembalian uang', en: 'Money return' },
  'Refund payment': { id: 'Kembalikan pembayaran', en: 'Refund payment' },
  'Payment to refund': { id: 'Pembayaran yang dikembalikan', en: 'Payment to refund' },
  'Select a payment': { id: 'Pilih pembayaran', en: 'Select a payment' },
  'Refund amount': { id: 'Jumlah pengembalian', en: 'Refund amount' },
  'Refundable up to': { id: 'Dapat dikembalikan hingga', en: 'Refundable up to' },
  'Enter an amount up to the refundable balance.': {
    id: 'Masukkan jumlah hingga sisa yang dapat dikembalikan.',
    en: 'Enter an amount up to the refundable balance.',
  },
  'Record a refund only when money was really returned to the customer. A payment entered by mistake is not a refund.':
    {
      id: 'Catat setelah uang benar-benar diserahkan ke pelanggan.',
      en: 'Record a refund only when money was really returned to the customer. A payment entered by mistake is not a refund.',
    },
  'Payment refunded.': { id: 'Dana berhasil dikembalikan.', en: 'Payment refunded.' },
  'Could not refund this payment.': {
    id: 'Pembayaran ini tidak dapat dikembalikan.',
    en: 'Could not refund this payment.',
  },

  // Reverse
  'Reverse transaction': { id: 'Batalkan transaksi', en: 'Cancel transaction' },
  'For example, Customer returned the item': {
    id: 'Contoh: Pelanggan mengembalikan barang',
    en: 'For example, Customer returned the item',
  },
  'All successful payments must be fully refunded before this transaction can be reversed.': {
    id: 'Semua pembayaran yang berhasil harus dikembalikan penuh sebelum transaksi ini dapat dibatalkan.',
    en: 'All successful payments must be fully refunded before this transaction can be cancelled.',
  },
  'Received money to return': {
    id: 'Uang diterima yang dikembalikan',
    en: 'Received money to return',
  },
  'Return money and reverse': {
    id: 'Kembalikan dana & batalkan',
    en: 'Return money and cancel',
  },
  'The money was really returned to the customer.': {
    id: 'Uang sudah diserahkan ke pelanggan',
    en: 'The money was really returned to the customer.',
  },
  'Confirm that the money was returned to the customer.': {
    id: 'Konfirmasi bahwa uang sudah dikembalikan ke pelanggan.',
    en: 'Confirm that the money was returned to the customer.',
  },
  'Transaction reversed.': { id: 'Transaksi berhasil dibatalkan.', en: 'Transaction cancelled.' },
  'Could not reverse this transaction.': {
    id: 'Transaksi ini tidak dapat dibatalkan.',
    en: 'Could not cancel this transaction.',
  },

  // Promotions and discounts
  'Applied discounts': { id: 'Diskon yang diterapkan', en: 'Applied discounts' },
  Promotion: { id: 'Promo', en: 'Promotion' },
  'Manual discount': { id: 'Diskon manual', en: 'Manual discount' },
  Item: { id: 'Item', en: 'Item' },
  Category: { id: 'Kategori', en: 'Category' },
  'Whole transaction': { id: 'Seluruh transaksi', en: 'Whole transaction' },
  'Promo code': { id: 'Kode promo', en: 'Promo code' },

  // Membership and points
  'Membership & points': { id: 'Member & poin', en: 'Membership & points' },
  'Points used': { id: 'Poin digunakan', en: 'Points used' },
  'Not used': { id: 'Tidak digunakan', en: 'Not used' },
  'Redemption value': { id: 'Nilai penukaran', en: 'Redemption value' },
  'Points earned': { id: 'Poin diperoleh', en: 'Points earned' },
  'Estimated points': { id: 'Estimasi poin', en: 'Estimated points' },
  'No points earned': { id: 'Tidak ada poin', en: 'No points earned' },
  'Balance after transaction': { id: 'Saldo setelah transaksi', en: 'Balance after transaction' },
  'Final points are recorded when the transaction is completed.': {
    id: 'Poin final dicatat saat transaksi selesai.',
    en: 'Final points are recorded when the transaction is completed.',
  },
  'This transaction was reversed; the points it earned and used have been compensated.': {
    id: 'Transaksi ini telah dibatalkan setelah selesai; poin yang diperoleh dan digunakan sudah dikompensasi.',
    en: 'This transaction was cancelled after completion; the points it earned and used have been compensated.',
  },

  // Reverse eligibility and action errors
  'Refund all completed payments before reversing this transaction.': {
    id: 'Kembalikan semua pembayaran yang berhasil sebelum membatalkan transaksi ini.',
    en: 'Refund all completed payments before cancelling this transaction.',
  },
  'Resolve the pending payment before reversing this transaction.': {
    id: 'Selesaikan pembayaran yang masih menunggu sebelum membatalkan transaksi ini.',
    en: 'Resolve the pending payment before cancelling this transaction.',
  },
  'Money that was really received must be refunded before this transaction can be reversed. A payment entered by mistake cannot be removed here yet.':
    {
      id: 'Uang yang benar-benar diterima harus dikembalikan sebelum transaksi ini dapat dibatalkan. Pembayaran yang salah input belum dapat dihapus di sini.',
      en: 'Money that was really received must be refunded before this transaction can be cancelled. A payment entered by mistake cannot be removed here yet.',
    },
  'Choose how the refund is returned.': {
    id: 'Pilih bagaimana dana dikembalikan.',
    en: 'Choose how the refund is returned.',
  },
  'That refund account is not available for this location. Choose another one.': {
    id: 'Rekening pengembalian itu tidak tersedia untuk lokasi ini. Pilih yang lain.',
    en: 'That refund account is not available for this location. Choose another one.',
  },
  'About refunds': { id: 'Pengembalian dana', en: 'About refunds' },
  'Refund point handed over': {
    id: 'Catat setelah uang diserahkan.',
    en: 'Record only after the money is handed to the customer.',
  },
  'Refund point account': {
    id: 'Saldo akun terpilih berkurang.',
    en: 'The balance of the chosen account goes down.',
  },
  'Refund point original': {
    id: 'Salah input? Pakai Koreksi pembayaran.',
    en: 'The original payment stays as it is. Entered by mistake? Use Payment correction.',
  },
  'Return the money through': { id: 'Uang keluar dari akun', en: 'Return the money through' },
  'Same cash route as the payment': {
    id: 'Jalur tunai yang sama dengan pembayaran',
    en: 'Same cash route as the payment',
  },
  'Choose the account the money leaves from': {
    id: 'Pilih rekening asal uang keluar',
    en: 'Choose the account the money leaves from',
  },
  'No cash or bank transfer route is available for this location.': {
    id: 'Tidak ada jalur tunai atau transfer bank yang tersedia untuk lokasi ini.',
    en: 'No cash or bank transfer route is available for this location.',
  },
  'Transfer reference': { id: 'Referensi transfer', en: 'Transfer reference' },
  'Money leaves from': { id: 'Uang keluar dari', en: 'Money leaves from' },
  'Still refundable on this payment after this refund': {
    id: 'Sisa yang dapat dikembalikan pada pembayaran ini setelah pengembalian ini',
    en: 'Still refundable on this payment after this refund',
  },
  'The original payment keeps its own account.': {
    id: 'Saldo akun yang dipilih berkurang. Pembayaran aslinya tetap di akunnya.',
    en: 'The original payment keeps its own account.',
  },
  'Only a completed transaction can be reversed.': {
    id: 'Hanya transaksi yang sudah selesai yang dapat dibatalkan di sini.',
    en: 'Only a completed transaction can be cancelled here.',
  },
  'This transaction has already been reversed.': {
    id: 'Transaksi ini sudah dibatalkan.',
    en: 'This transaction has already been cancelled.',
  },
  'This transaction changed in the meantime. Reload it and try again.': {
    id: 'Transaksi ini telah berubah. Muat ulang lalu coba lagi.',
    en: 'This transaction changed in the meantime. Reload it and try again.',
  },
  'This payment is controlled by an external provider and must be refunded in that provider’s flow.':
    {
      id: 'Pembayaran ini dikendalikan penyedia eksternal dan harus dikembalikan lewat alur penyedia tersebut.',
      en: 'This payment is controlled by an external provider and must be refunded in that provider’s flow.',
    },
  'You are not allowed to return money.': {
    id: 'Anda tidak memiliki izin untuk mengembalikan dana.',
    en: 'You are not allowed to return money.',
  },
  'The amount is more than what is left to refund on this payment.': {
    id: 'Jumlah melebihi sisa yang dapat dikembalikan dari pembayaran ini.',
    en: 'The amount is more than what is left to refund on this payment.',
  },
  'Only payments of a completed transaction can be refunded.': {
    id: 'Hanya pembayaran dari transaksi yang sudah selesai yang dapat dikembalikan.',
    en: 'Only payments of a completed transaction can be refunded.',
  },
  'Enter a refund amount greater than zero.': {
    id: 'Masukkan jumlah pengembalian lebih dari nol.',
    en: 'Enter a refund amount greater than zero.',
  },
  'This payment can no longer be refunded.': {
    id: 'Pembayaran ini tidak dapat dikembalikan lagi.',
    en: 'This payment can no longer be refunded.',
  },
  'Try again': { id: 'Coba lagi', en: 'Try again' },
};
