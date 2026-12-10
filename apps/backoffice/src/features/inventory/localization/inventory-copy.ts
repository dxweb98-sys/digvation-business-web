/**
 * Inventory copy, keyed by the English key of the approved copy table
 * (docs/design/inventory/inventory-copy.md). Placeholders such as {variant} are replaced by
 * the caller. Do not add a text that has no row in the copy table.
 */
export const inventoryCopy: Record<string, { id: string; en: string }> = {
  // Navigation and shells
  Inventory: { id: 'Persediaan', en: 'Inventory' },
  Configuration: { id: 'Konfigurasi', en: 'Configuration' },
  Stock: { id: 'Stok', en: 'Stock' },
  'Inventory settings': { id: 'Pengaturan persediaan', en: 'Inventory settings' },

  // Inventory settings (S1)
  'Cost method, where stock work appears in POS, and how stock below zero is handled.': {
    id: 'Metode biaya, letak pekerjaan stok di POS, dan cara menangani stok minus.',
    en: 'Cost method, where stock work appears in POS, and how stock below zero is handled.',
  },
  'Cost method': { id: 'Metode biaya', en: 'Cost method' },
  'Moving average': { id: 'Rata-rata bergerak', en: 'Moving average' },
  'Cost per base unit is recalculated at every receipt. Each stock issue keeps the cost used at that moment.':
    {
      id: 'Biaya per satuan dasar dihitung ulang setiap kali stok diterima. Setiap stok keluar menyimpan biaya saat itu.',
      en: 'Cost per base unit is recalculated at every receipt. Each stock issue keeps the cost used at that moment.',
    },
  'Placement in POS': { id: 'Penempatan di POS', en: 'Placement in POS' },
  Compact: { id: 'Ringkas', en: 'Compact' },
  'Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.':
    {
      id: 'Cek stok, terima stok, stok opname, dan pesanan pembelian ada di menu POS untuk peran yang diizinkan.',
      en: 'Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.',
    },
  'Stock below zero': { id: 'Stok minus', en: 'Stock below zero' },
  'A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.':
    {
      id: 'Penjualan tidak pernah ditolak karena stok. Saldo boleh minus dan pemilik mendapat notifikasi.',
      en: 'A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.',
    },
  'The next posted stock count corrects the balance.': {
    id: 'Stok opname berikutnya yang diposting memperbaiki saldo.',
    en: 'The next posted stock count corrects the balance.',
  },
  'Adjustments made in Inventory are refused when they would take the balance below zero.': {
    id: 'Penyesuaian dari Persediaan ditolak jika membuat saldo minus.',
    en: 'Adjustments made in Inventory are refused when they would take the balance below zero.',
  },

  // Stock profile on the Catalog item (P1 to P4)
  'Stock settings per variant': {
    id: 'Pengaturan stok per varian',
    en: 'Stock settings per variant',
  },
  'Each variant has its own tracking, units, and minimum stock. Choose the variant to edit.': {
    id: 'Setiap varian punya pelacakan, satuan, dan stok minimum sendiri. Pilih varian yang ingin diatur.',
    en: 'Each variant has its own tracking, units, and minimum stock. Choose the variant to edit.',
  },
  'Copy to other variants': { id: 'Salin ke varian lain', en: 'Copy to other variants' },
  Tracked: { id: 'Dilacak', en: 'Tracked' },
  'Stock is not tracked for this item yet': {
    id: 'Stok item ini belum dilacak',
    en: 'Stock is not tracked for this item yet',
  },
  'Track stock so sales and service usage reduce it. Items without tracking keep working as they do today.':
    {
      id: 'Lacak stok agar penjualan dan pemakaian jasa menguranginya. Item yang tidak dilacak tetap berjalan seperti sekarang.',
      en: 'Track stock so sales and service usage reduce it. Items without tracking keep working as they do today.',
    },
  'Track stock': { id: 'Lacak stok', en: 'Track stock' },
  'Stock tracking': { id: 'Pelacakan stok', en: 'Stock tracking' },
  'Choose how this item reduces stock.': {
    id: 'Pilih cara item ini mengurangi stok.',
    en: 'Choose how this item reduces stock.',
  },
  'Per transaction': { id: 'Per transaksi', en: 'Per transaction' },
  'Stock goes down each time the item is sold or used by a service.': {
    id: 'Stok berkurang setiap kali item dijual atau dipakai jasa.',
    en: 'Stock goes down each time the item is sold or used by a service.',
  },
  Periodic: { id: 'Periodik', en: 'Periodic' },
  'Stock does not go down per transaction. Usage is calculated when a stock count is posted.': {
    id: 'Stok tidak berkurang per transaksi. Pemakaian dihitung saat stok opname diposting.',
    en: 'Stock does not go down per transaction. Usage is calculated when a stock count is posted.',
  },
  'Not tracked': { id: 'Tidak dilacak', en: 'Not tracked' },
  'No stock is kept. A receipt records the purchase cost only.': {
    id: 'Tidak ada stok. Penerimaan hanya mencatat biaya pembelian.',
    en: 'No stock is kept. A receipt records the purchase cost only.',
  },
  'A switch between Per transaction and Periodic takes effect when the next stock count is posted.':
    {
      id: 'Pindah antara Per transaksi dan Periodik berlaku saat stok opname berikutnya diposting.',
      en: 'A switch between Per transaction and Periodic takes effect when the next stock count is posted.',
    },
  Units: { id: 'Satuan', en: 'Units' },
  'Stock is kept in the base unit. Packaging units convert to it.': {
    id: 'Stok disimpan dalam satuan dasar. Satuan kemasan dikonversi ke satuan dasar.',
    en: 'Stock is kept in the base unit. Packaging units convert to it.',
  },
  'Measured by': { id: 'Diukur dengan', en: 'Measured by' },
  Weight: { id: 'Berat', en: 'Weight' },
  Volume: { id: 'Volume', en: 'Volume' },
  Length: { id: 'Panjang', en: 'Length' },
  Count: { id: 'Jumlah', en: 'Count' },
  'Locked after the first stock movement.': {
    id: 'Terkunci setelah ada pergerakan stok pertama.',
    en: 'Locked after the first stock movement.',
  },
  'The base unit follows the measure and cannot be chosen.': {
    id: 'Satuan dasar mengikuti ukuran dan tidak dipilih manual.',
    en: 'The base unit follows the measure and cannot be chosen.',
  },
  'Base unit': { id: 'Satuan dasar', en: 'Base unit' },
  'Packaging units': { id: 'Satuan kemasan', en: 'Packaging units' },
  'Unit name': { id: 'Nama satuan', en: 'Unit name' },
  Contains: { id: 'Isi', en: 'Contains' },
  'Of unit': { id: 'Dari satuan', en: 'Of unit' },
  'Unit type': { id: 'Jenis satuan', en: 'Unit type' },
  Fixed: { id: 'Tetap', en: 'Fixed' },
  'Approximate (≈)': { id: 'Perkiraan (≈)', en: 'Approximate (≈)' },
  Bulk: { id: 'Curah', en: 'Bulk' },
  'The content never varies. Conversion is exact.': {
    id: 'Isinya selalu sama. Konversinya pasti.',
    en: 'The content never varies. Conversion is exact.',
  },
  'The content varies. Receipts can record the measured amount.': {
    id: 'Isinya bisa berbeda. Saat menerima, jumlah hasil ukur bisa dicatat.',
    en: 'The content varies. Receipts can record the measured amount.',
  },
  'Bought in large units, used or sold in any amount.': {
    id: 'Dibeli dalam satuan besar, dipakai atau dijual dalam jumlah berapa pun.',
    en: 'Bought in large units, used or sold in any amount.',
  },
  'Remove unit': { id: 'Hapus satuan', en: 'Remove unit' },
  'Add packaging unit': { id: 'Tambah satuan kemasan', en: 'Add packaging unit' },
  'Unit chain': { id: 'Rantai satuan', en: 'Unit chain' },
  'Minimum stock': { id: 'Stok minimum', en: 'Minimum stock' },
  'Below this amount the item shows Low stock. Set per location.': {
    id: 'Di bawah jumlah ini item ditandai Stok menipis. Diatur per lokasi.',
    en: 'Below this amount the item shows Low stock. Set per location.',
  },
  'This item has no stock movement yet, so the measure can still change. Add an opening balance after saving.':
    {
      id: 'Item ini belum punya pergerakan stok, jadi ukurannya masih bisa diubah. Catat saldo awal setelah menyimpan.',
      en: 'This item has no stock movement yet, so the measure can still change. Add an opening balance after saving.',
    },
  Location: { id: 'Lokasi', en: 'Location' },
  Variant: { id: 'Varian', en: 'Variant' },
  Locked: { id: 'Terkunci', en: 'Locked' },
  Cancel: { id: 'Batal', en: 'Cancel' },

  // Toasts, confirmations, errors (texts no board shows)
  'Stock profile saved.': { id: 'Profil stok disimpan.', en: 'Stock profile saved.' },
  'Copy the stock settings of {variant} to other variants?': {
    id: 'Salin pengaturan stok {variant} ke varian lain?',
    en: 'Copy the stock settings of {variant} to other variants?',
  },
  'Choose the variants to update. Their tracking, units, and minimum stock are replaced. A variant that already has stock movements keeps its measure.':
    {
      id: 'Pilih varian yang ingin diubah. Pelacakan, satuan, dan stok minimumnya diganti. Varian yang sudah punya pergerakan stok tetap memakai ukurannya.',
      en: 'Choose the variants to update. Their tracking, units, and minimum stock are replaced. A variant that already has stock movements keeps its measure.',
    },
  'Copy settings': { id: 'Salin pengaturan', en: 'Copy settings' },
  'Stock settings copied to {count} variants.': {
    id: 'Pengaturan stok disalin ke {count} varian.',
    en: 'Stock settings copied to {count} variants.',
  },
  'Could not save. Try again.': {
    id: 'Gagal menyimpan. Coba lagi.',
    en: 'Could not save. Try again.',
  },
  'You do not have access to Inventory.': {
    id: 'Anda tidak punya akses ke Persediaan.',
    en: 'You do not have access to Inventory.',
  },
  'Ask the owner to give your role the Inventory permission you need.': {
    id: 'Minta pemilik memberi peran Anda izin Persediaan yang diperlukan.',
    en: 'Ask the owner to give your role the Inventory permission you need.',
  },
  'Inventory is not active for this business.': {
    id: 'Persediaan belum aktif untuk bisnis ini.',
    en: 'Inventory is not active for this business.',
  },
  'The measure is locked because this item already has stock movements.': {
    id: 'Ukuran terkunci karena item ini sudah punya pergerakan stok.',
    en: 'The measure is locked because this item already has stock movements.',
  },
  'A unit cannot refer back to itself. Check the Of unit column.': {
    id: 'Satuan tidak boleh merujuk kembali ke dirinya. Periksa kolom Dari satuan.',
    en: 'A unit cannot refer back to itself. Check the Of unit column.',
  },
  'The smallest packaging unit must point to {unit}.': {
    id: 'Satuan kemasan terkecil harus merujuk ke {unit}.',
    en: 'The smallest packaging unit must point to {unit}.',
  },
  'A unit named "{unit}" already exists for this item.': {
    id: 'Satuan "{unit}" sudah ada untuk item ini.',
    en: 'A unit named "{unit}" already exists for this item.',
  },
  'Contains must be greater than zero, with up to 4 decimals. Example: 60': {
    id: 'Isi harus lebih dari nol, dengan paling banyak 4 desimal. Contoh: 60',
    en: 'Contains must be greater than zero, with up to 4 decimals. Example: 60',
  },
  'FIFO is not available yet. Use moving average.': {
    id: 'Metode FIFO belum tersedia. Pakai rata-rata bergerak.',
    en: 'FIFO is not available yet. Use moving average.',
  },
  'Separate placement is not available yet. Use Compact placement.': {
    id: 'Penempatan terpisah belum tersedia. Pakai penempatan Ringkas.',
    en: 'Separate placement is not available yet. Use Compact placement.',
  },
  'Only the owner can change the cost method.': {
    id: 'Hanya pemilik yang bisa mengubah metode biaya.',
    en: 'Only the owner can change the cost method.',
  },
  'Only Products can have stock. Services use materials instead.': {
    id: 'Hanya Produk yang punya stok. Jasa memakai bahan.',
    en: 'Only Products can have stock. Services use materials instead.',
  },
  'This item has variants. Set up stock for each variant.': {
    id: 'Item ini punya varian. Atur stok untuk setiap varian.',
    en: 'This item has variants. Set up stock for each variant.',
  },
  "This stock profile can't be deleted because the item already has stock movements.": {
    id: 'Profil stok ini tidak bisa dihapus karena item ini sudah punya pergerakan stok.',
    en: "This stock profile can't be deleted because the item already has stock movements.",
  },
  "This unit is used in posted stock documents and can't be changed.": {
    id: 'Satuan ini dipakai di dokumen stok yang sudah diposting dan tidak bisa diubah.',
    en: "This unit is used in posted stock documents and can't be changed.",
  },
  'This unit does not exist for this item.': {
    id: 'Satuan ini tidak ada untuk item ini.',
    en: 'This unit does not exist for this item.',
  },
  'Choose {units} or another packaging unit of this item.': {
    id: 'Pilih {units} atau satuan kemasan lain dari item ini.',
    en: 'Choose {units} or another packaging unit of this item.',
  },
  'Choose one unit that this unit contains.': {
    id: 'Pilih satu satuan yang menjadi isi satuan ini.',
    en: 'Choose one unit that this unit contains.',
  },
  'Enter a unit name of up to 32 characters.': {
    id: 'Isi nama satuan, paling banyak 32 karakter.',
    en: 'Enter a unit name of up to 32 characters.',
  },
  'An item can have at most 20 packaging units.': {
    id: 'Satu item paling banyak punya 20 satuan kemasan.',
    en: 'An item can have at most 20 packaging units.',
  },
  'Choose a measure: Weight, Volume, Length, or Count.': {
    id: 'Pilih ukuran: Berat, Volume, Panjang, atau Jumlah.',
    en: 'Choose a measure: Weight, Volume, Length, or Count.',
  },
  'Minimum stock must be 0 or more, with up to 4 decimal places.': {
    id: 'Stok minimum harus 0 atau lebih, paling banyak 4 angka di belakang koma.',
    en: 'Minimum stock must be 0 or more, with up to 4 decimal places.',
  },
  'Each location can have only one minimum stock.': {
    id: 'Setiap lokasi hanya bisa punya satu stok minimum.',
    en: 'Each location can have only one minimum stock.',
  },
  'Choose an active location of this business.': {
    id: 'Pilih lokasi aktif milik bisnis ini.',
    en: 'Choose an active location of this business.',
  },
};
