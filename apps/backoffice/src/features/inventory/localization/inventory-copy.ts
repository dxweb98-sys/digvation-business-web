/**
 * Inventory copy, keyed by the English key of the approved copy table
 * (docs/design/inventory/inventory-copy.md). Placeholders such as {variant} are replaced by
 * the caller. Do not add a text that has no row in the copy table.
 */
export const inventoryCopy: Record<string, { id: string; en: string }> = {
  '1 {name} already holds {quantity} {unit}. Choose a unit other than {name}.': {
    id: '1 {name} sudah berisi {quantity} {unit}. Pilih satuan selain {name} agar konversi tidak berputar.',
    en: '1 {name} already holds {quantity} {unit}. Choose a unit other than {name}.',
  },
  'A variant that already has stock movements keeps its measure.': {
    id: 'Varian yang sudah punya stok keluar atau masuk tetap memakai ukurannya.',
    en: 'A variant that already has stock movements keeps its measure.',
  },
  'Add this packaging': { id: 'Tambahkan kemasan', en: 'Add this packaging' },
  'After the product is saved, the stock settings of each variant are saved.': {
    id: 'Setelah produk tersimpan, pengaturan stok tiap varian akan disimpan.',
    en: 'After the product is saved, the stock settings of each variant are saved.',
  },
  'Amount per packaging': { id: 'Isi per kemasan', en: 'Amount per packaging' },
  'Amount unit': { id: 'Satuan isi', en: 'Amount unit' },
  'Base unit {unit}': { id: 'Satuan dasar {unit}', en: 'Base unit {unit}' },
  'Check the Catalog list before adding this product again.': {
    id: 'Periksa daftar Katalog sebelum menambahkan produk ini lagi.',
    en: 'Check the Catalog list before adding this product again.',
  },
  'Choose the variants to update. Tracking, units, packaging, and minimum stock are replaced.': {
    id: 'Pilih varian yang diperbarui. Pelacakan, satuan, kemasan, dan stok minimum diganti.',
    en: 'Choose the variants to update. Tracking, units, packaging, and minimum stock are replaced.',
  },
  'Close anyway': { id: 'Tetap tutup', en: 'Close anyway' },
  'Close the stock settings?': { id: 'Tutup pengaturan stok?', en: 'Close the stock settings?' },
  Copy: { id: 'Salin', en: 'Copy' },
  'Copy the stock settings of {variant}?': {
    id: 'Salin pengaturan stok {variant}?',
    en: 'Copy the stock settings of {variant}?',
  },
  'Could not be saved': { id: 'Gagal disimpan', en: 'Could not be saved' },
  'Delete packaging': { id: 'Hapus kemasan', en: 'Delete packaging' },
  'Delete packaging {name}?': { id: 'Hapus kemasan {name}?', en: 'Delete packaging {name}?' },
  'Equals per {name}': { id: 'Setara per {name}', en: 'Equals per {name}' },
  'Free to change': { id: 'Bebas diubah', en: 'Free to change' },
  'Not processed yet': { id: 'Belum diproses', en: 'Not processed yet' },
  'Packaging {names} stays available.': {
    id: 'Kemasan {names} tetap tersedia.',
    en: 'Packaging {names} stays available.',
  },
  'Packaging {name} will be removed from this item.': {
    id: 'Kemasan {name} akan dihapus dari barang ini.',
    en: 'Packaging {name} will be removed from this item.',
  },
  'Packaging {name} will be removed from variant {variant}.': {
    id: 'Kemasan {name} akan dihapus dari varian {variant}.',
    en: 'Packaging {name} will be removed from variant {variant}.',
  },
  'Saving product': { id: 'Menyimpan produk', en: 'Saving product' },
  'Saving…': { id: 'Menyimpan…', en: 'Saving…' },
  'Stock settings are not saved yet. Check the settings below or try again.': {
    id: 'Pengaturan stok belum tersimpan. Periksa pengaturan di bawah atau coba lagi.',
    en: 'Stock settings are not saved yet. Check the settings below or try again.',
  },
  '{names} saved.': { id: '{names} tersimpan.', en: '{names} saved.' },
  'The amount per packaging must be more than 0.': {
    id: 'Isi per kemasan harus lebih dari 0.',
    en: 'The amount per packaging must be more than 0.',
  },
  'The product is saved. If you close, unsaved changes for {names} are lost.': {
    id: 'Produk sudah tersimpan. Jika ditutup, perubahan yang belum tersimpan untuk {names} akan hilang.',
    en: 'The product is saved. If you close, unsaved changes for {names} are lost.',
  },
  'The product was saved': { id: 'Produk berhasil disimpan', en: 'The product was saved' },
  'The result of saving is not known': {
    id: 'Hasil penyimpanan belum diketahui',
    en: 'The result of saving is not known',
  },
  'These stock settings were changed elsewhere. Check what is shown, then save again.': {
    id: 'Pengaturan stok ini sudah diubah dari tempat lain. Periksa yang tampil, lalu simpan lagi.',
    en: 'These stock settings were changed elsewhere. Check what is shown, then save again.',
  },
  'Try saving again': { id: 'Coba simpan lagi', en: 'Try saving again' },
  Understood: { id: 'Mengerti', en: 'Understood' },
  'Unsaved stock settings will be lost.': {
    id: 'Pengaturan stok yang belum tersimpan akan hilang.',
    en: 'Unsaved stock settings will be lost.',
  },
  'Variant {variant} · Base unit {unit}': {
    id: 'Varian {variant} · Satuan dasar {unit}',
    en: 'Variant {variant} · Base unit {unit}',
  },
  '{names} could not be saved.': {
    id: '{names} gagal disimpan.',
    en: '{names} could not be saved.',
  },
  '{names} has not been processed.': {
    id: '{names} belum diproses.',
    en: '{names} has not been processed.',
  },
  '{names} is counted from {name}. Change or delete {names} first.': {
    id: '{names} dihitung dari {name}. Ubah atau hapus {names} terlebih dahulu.',
    en: '{names} is counted from {name}. Change or delete {names} first.',
  },
  'Search variant': { id: 'Cari varian', en: 'Search variant' },
  'Stock settings of {count} variants were saved.': {
    id: 'Pengaturan stok {count} varian berhasil disimpan.',
    en: 'Stock settings of {count} variants were saved.',
  },
  'Minimum stock at {location}': {
    id: 'Stok minimum di {location}',
    en: 'Minimum stock at {location}',
  },
  'Opening stock is filled in separately in Inventory.': {
    id: 'Stok awal diisi secara terpisah di Inventory.',
    en: 'Opening stock is filled in separately in Inventory.',
  },
  'This item has no variants.': {
    id: 'Item ini tidak memiliki varian.',
    en: 'This item has no variants.',
  },
  'Opening balance {number} is still waiting for a price. After it is posted, review the adjusted quantity again.':
    {
      id: 'Stok awal {number} masih menunggu harga. Setelah stok awal diposting, tinjau kembali jumlah penyesuaian.',
      en: 'Opening balance {number} is still waiting for a price. After it is posted, review the adjusted quantity again.',
    },
  'This adjustment has not changed stock and still needs to be confirmed.': {
    id: 'Penyesuaian ini belum mengubah stok dan masih perlu dikonfirmasi.',
    en: 'This adjustment has not changed stock and still needs to be confirmed.',
  },
  'Ask someone with the permission to record the opening balance or a goods receipt with a cost price.':
    {
      id: 'Minta petugas yang berwenang mencatat stok awal atau barang masuk dengan harga modal.',
      en: 'Ask someone with the permission to record the opening balance or a goods receipt with a cost price.',
    },
  'Stock has not changed. Someone with the permission still has to confirm this adjustment.': {
    id: 'Stok belum berubah. Petugas yang berwenang masih perlu mengonfirmasi penyesuaian ini.',
    en: 'Stock has not changed. Someone with the permission still has to confirm this adjustment.',
  },
  'Record the opening balance or a goods receipt with a cost price for that item, then review this adjustment again.':
    {
      id: 'Catat stok awal atau barang masuk dengan harga modal untuk barang tersebut, lalu tinjau kembali penyesuaian ini.',
      en: 'Record the opening balance or a goods receipt with a cost price for that item, then review this adjustment again.',
    },
  'Stock has not changed. This adjustment still needs to be confirmed.': {
    id: 'Stok belum berubah. Penyesuaian ini masih perlu dikonfirmasi.',
    en: 'Stock has not changed. This adjustment still needs to be confirmed.',
  },
  'Stock has not changed. Review and confirm this adjustment once the cost price is available.': {
    id: 'Stok belum berubah. Tinjau kembali dan konfirmasi penyesuaian ini setelah harga modal tersedia.',
    en: 'Stock has not changed. Review and confirm this adjustment once the cost price is available.',
  },
  'Template location': { id: 'Lokasi template', en: 'Template location' },
  'Template location (optional)': {
    id: 'Lokasi template (opsional)',
    en: 'Template location (optional)',
  },
  'File contains other locations': {
    id: 'File memuat lokasi lain',
    en: 'File contains other locations',
  },
  'These rows use locations other than the selected location: {rows}.': {
    id: 'Baris berikut menggunakan lokasi selain yang dipilih: {rows}.',
    en: 'These rows use locations other than the selected location: {rows}.',
  },
  'Import for other locations?': {
    id: 'Impor untuk lokasi lain?',
    en: 'Import for other locations?',
  },
  'The file includes other locations. Import all ready records for accessible locations?': {
    id: 'File memuat lokasi lain. Impor semua data siap untuk lokasi yang dapat diakses?',
    en: 'The file includes other locations. Import all ready records for accessible locations?',
  },
  'Import ready records': { id: 'Impor data yang siap', en: 'Import ready records' },
  'Import from spreadsheet': { id: 'Impor dari spreadsheet', en: 'Import from spreadsheet' },
  Import: { id: 'Impor', en: 'Import' },
  'Something went wrong.': { id: 'Terjadi kesalahan.', en: 'Something went wrong.' },
  'Choose file': { id: 'Pilih file', en: 'Choose file' },
  'Choose another file': { id: 'Pilih file lain', en: 'Choose another file' },
  Row: { id: 'Baris', en: 'Row' },
  Column: { id: 'Kolom', en: 'Column' },
  Problem: { id: 'Masalah', en: 'Problem' },
  '{count} services use materials without a stock profile, so those materials will not reduce stock: {list}.':
    {
      id: '{count} jasa memakai bahan tanpa profil stok, jadi bahan itu tidak mengurangi stok: {list}.',
      en: '{count} services use materials without a stock profile, so those materials will not reduce stock: {list}.',
    },
  'Outcome unknown': { id: 'Hasil belum diketahui', en: 'Outcome unknown' },
  'Not processed': { id: 'Belum diproses', en: 'Not processed' },
  Rejected: { id: 'Ditolak', en: 'Rejected' },
  Imported: { id: 'Berhasil diimpor', en: 'Imported' },
  Available: { id: 'Tersedia', en: 'Available' },
  'Not permitted': { id: 'Tidak memiliki izin', en: 'Not permitted' },
  Unavailable: { id: 'Tidak tersedia', en: 'Unavailable' },
  'The import result is unknown. Check the records before retrying.': {
    id: 'Hasil impor belum diketahui. Periksa data sebelum mencoba lagi.',
    en: 'The import result is unknown. Check the records before retrying.',
  },
  'You cannot enter prices without cost permission.': {
    id: 'Anda tidak dapat mengisi harga tanpa izin biaya.',
    en: 'You cannot enter prices without cost permission.',
  },
  'Stock settings could not be loaded.': {
    id: 'Pengaturan stok tidak dapat dimuat.',
    en: 'Stock settings could not be loaded.',
  },
  // Suppliers (stock core)
  'Master data': { id: 'Data Master', en: 'Master data' },
  Suppliers: { id: 'Pemasok', en: 'Suppliers' },
  Supplier: { id: 'Pemasok', en: 'Supplier' },
  'Suppliers you buy stock from. Pick one when you receive goods.': {
    id: 'Daftar pemasok barang. Dipakai saat mencatat barang masuk, boleh dikosongkan.',
    en: 'Suppliers you buy stock from. Pick one when you receive goods.',
  },
  '{active} active of {total} suppliers.': {
    id: '{active} aktif dari {total} pemasok.',
    en: '{active} active of {total} suppliers.',
  },
  'Supplier (optional)': { id: 'Pemasok (opsional)', en: 'Supplier (optional)' },
  'Search supplier...': { id: 'Cari pemasok...', en: 'Search supplier...' },
  'No supplier yet.': { id: 'Belum ada pemasok.', en: 'No supplier yet.' },
  'Not listed? Add a new supplier': {
    id: 'Belum terdaftar? Tambah pemasok baru',
    en: 'Not listed? Add a new supplier',
  },
  // Purchase orders (DIG-267)
  'A draft that was never sent is removed for good.': {
    id: 'Draf yang belum dikirim dihapus permanen.',
    en: 'A draft that was never sent is removed for good.',
  },
  Back: { id: 'Kembali', en: 'Back' },
  'Cancel order': { id: 'Batalkan pesanan', en: 'Cancel order' },
  'Cancel this order?': { id: 'Batalkan pesanan ini?', en: 'Cancel this order?' },
  'Entered by mistake': { id: 'Salah input', en: 'Entered by mistake' },
  'Not buying anymore': { id: 'Tidak jadi membeli', en: 'Not buying anymore' },
  'Supplier cannot deliver': { id: 'Pemasok tidak bisa kirim', en: 'Supplier cannot deliver' },
  'Other reason': { id: 'Alasan lain', en: 'Other reason' },
  'Note (required)': { id: 'Catatan (wajib)', en: 'Note (required)' },
  'Write why the order is cancelled.': {
    id: 'Tulis alasan pesanan dibatalkan.',
    en: 'Write why the order is cancelled.',
  },
  'Cancelled {date} by {name}. Reason: {reason}.': {
    id: 'Dibatalkan {date} oleh {name}. Alasan: {reason}.',
    en: 'Cancelled {date} by {name}. Reason: {reason}.',
  },
  'Close order': { id: 'Tutup pesanan', en: 'Close order' },
  'Close this order?': { id: 'Tutup pesanan ini?', en: 'Close this order?' },
  'Cost price': { id: 'Harga modal', en: 'Cost price' },
  'Could not load purchase orders.': {
    id: 'Pesanan pembelian tidak bisa dimuat.',
    en: 'Could not load purchase orders.',
  },
  'Create order': { id: 'Buat pesanan', en: 'Create order' },
  'Create purchase order': { id: 'Buat pesanan pembelian', en: 'Create purchase order' },
  'Delete this draft order?': { id: 'Hapus draf pesanan ini?', en: 'Delete this draft order?' },
  'Draft deleted.': { id: 'Draf dihapus.', en: 'Draft deleted.' },
  'Edit order': { id: 'Ubah pesanan', en: 'Edit order' },
  'Edit purchase order': { id: 'Ubah pesanan pembelian', en: 'Edit purchase order' },
  'For example: Deliver on Tuesday': {
    id: 'Contoh: Kirim hari Selasa',
    en: 'For example: Deliver on Tuesday',
  },
  'No purchase order yet.': { id: 'Belum ada pesanan pembelian.', en: 'No purchase order yet.' },
  'No purchase order yet. Create one to order goods from a supplier.': {
    id: 'Belum ada pesanan pembelian. Buat satu untuk memesan barang ke pemasok.',
    en: 'No purchase order yet. Create one to order goods from a supplier.',
  },
  'Nothing was received yet. A cancelled order cannot be used again.': {
    id: 'Belum ada barang yang diterima. Pesanan yang dibatalkan tidak bisa dipakai lagi.',
    en: 'Nothing was received yet. A cancelled order cannot be used again.',
  },
  Order: { id: 'Pesanan', en: 'Order' },
  'Order cancelled.': { id: 'Pesanan dibatalkan.', en: 'Order cancelled.' },
  'Order closed.': { id: 'Pesanan ditutup.', en: 'Order closed.' },
  'Order date': { id: 'Tanggal pesan', en: 'Order date' },
  'Order goods from a supplier. Goods that arrive are recorded from the order.': {
    id: 'Pesan barang ke pemasok. Barang yang datang dicatat dari pesanan ini.',
    en: 'Order goods from a supplier. Goods that arrive are recorded from the order.',
  },
  'Order goods from suppliers, then receive them as they arrive.': {
    id: 'Pesan barang ke pemasok, lalu terima bertahap saat barang datang.',
    en: 'Order goods from suppliers, then receive them as they arrive.',
  },
  'Order saved as a draft.': {
    id: 'Pesanan disimpan sebagai draf.',
    en: 'Order saved as a draft.',
  },
  'Order saved.': { id: 'Pesanan disimpan.', en: 'Order saved.' },
  'Order marked as ordered.': {
    id: 'Pesanan ditandai sudah dipesan.',
    en: 'Order marked as ordered.',
  },
  Ordered: { id: 'Dipesan', en: 'Ordered' },
  'Partly received': { id: 'Diterima sebagian', en: 'Partly received' },
  'Purchase order': { id: 'Pesanan pembelian', en: 'Purchase order' },
  'Purchase orders': { id: 'Pesanan pembelian', en: 'Purchase orders' },
  'Save order': { id: 'Simpan pesanan', en: 'Save order' },
  'Search order number...': { id: 'Cari nomor pesanan...', en: 'Search order number...' },
  'Mark as ordered': { id: 'Tandai sudah dipesan', en: 'Mark as ordered' },
  'Mark this order as ordered?': {
    id: 'Tandai pesanan ini sudah dipesan?',
    en: 'Mark this order as ordered?',
  },
  Subtotal: { id: 'Subtotal', en: 'Subtotal' },
  'The order is saved as a draft until you mark it as ordered.': {
    id: 'Pesanan disimpan sebagai draf sampai kamu menandainya sudah dipesan.',
    en: 'The order is saved as a draft until you mark it as ordered.',
  },
  'Do this once you have placed the order with the supplier. Items and prices can no longer be changed.':
    {
      id: 'Lakukan ini setelah pesanan kamu sampaikan ke pemasok. Item dan harga tidak bisa diubah lagi.',
      en: 'Do this once you have placed the order with the supplier. Items and prices can no longer be changed.',
    },
  'The rest of the goods will not come. The order is marked Received.': {
    id: 'Sisa barang tidak akan datang. Pesanan ditandai Diterima.',
    en: 'The rest of the goods will not come. The order is marked Received.',
  },
  'This order was closed with goods still missing.': {
    id: 'Pesanan ini ditutup dengan barang yang masih kurang.',
    en: 'This order was closed with goods still missing.',
  },
  Total: { id: 'Total', en: 'Total' },
  'Total {amount}': { id: 'Total {amount}', en: 'Total {amount}' },
  'Try loading the purchase orders again.': {
    id: 'Coba muat pesanan pembelian lagi.',
    en: 'Try loading the purchase orders again.',
  },
  'View order': { id: 'Lihat pesanan', en: 'View order' },
  '{count} items': { id: '{count} item', en: '{count} items' },
  'Receive goods': { id: 'Terima barang', en: 'Receive goods' },
  Remaining: { id: 'Sisa', en: 'Remaining' },
  'Receive now': { id: 'Terima sekarang', en: 'Receive now' },
  'Fully received': { id: 'Lengkap', en: 'Fully received' },
  'Goods received.': { id: 'Barang diterima.', en: 'Goods received.' },
  'Print order': { id: 'Cetak pesanan', en: 'Print order' },
  'Print list': { id: 'Cetak daftar', en: 'Print list' },
  'Draft from {date}. Not sent to the supplier yet.': {
    id: 'Draf {date}. Belum dikirim ke pemasok.',
    en: 'Draft from {date}. Not sent to the supplier yet.',
  },
  'Ordered {date}. Waiting for the goods.': {
    id: 'Dipesan {date}. Menunggu barang datang.',
    en: 'Ordered {date}. Waiting for the goods.',
  },
  'Ordered {date}. Still waiting for {open} of {total} items.': {
    id: 'Dipesan {date}. Masih menunggu {open} dari {total} item.',
    en: 'Ordered {date}. Still waiting for {open} of {total} items.',
  },
  'Ordered {date}. All goods received.': {
    id: 'Dipesan {date}. Semua barang sudah diterima.',
    en: 'Ordered {date}. All goods received.',
  },
  'Ordered {date}. This order was cancelled.': {
    id: 'Dipesan {date}. Pesanan ini dibatalkan.',
    en: 'Ordered {date}. This order was cancelled.',
  },
  'Goods that arrive are recorded as goods received and linked to this order.': {
    id: 'Barang yang datang dicatat sebagai barang masuk dan terhubung ke pesanan ini.',
    en: 'Goods that arrive are recorded as goods received and linked to this order.',
  },
  '{supplier}. Enter what arrived today; the rest keeps waiting.': {
    id: '{supplier}. Isi jumlah yang datang hari ini; sisanya tetap menunggu.',
    en: '{supplier}. Enter what arrived today; the rest keeps waiting.',
  },
  'Goods are recorded as goods received at the order location. The quantity cannot be more than what is left on the order.':
    {
      id: 'Barang dicatat sebagai barang masuk di lokasi pesanan. Jumlah tidak boleh melebihi sisa pesanan.',
      en: 'Goods are recorded as goods received at the order location. The quantity cannot be more than what is left on the order.',
    },
  'The expected arrival cannot be earlier than the order date.': {
    id: 'Perkiraan tiba tidak boleh lebih awal dari tanggal pesan.',
    en: 'The expected arrival cannot be earlier than the order date.',
  },
  Document: { id: 'Dokumen', en: 'Document' },
  Scope: { id: 'Yang dihitung', en: 'Scope' },
  Variance: { id: 'Selisih', en: 'Variance' },
  'At this location': { id: 'Di lokasi ini', en: 'At this location' },
  'Below minimum': { id: 'Di bawah minimum', en: 'Below minimum' },
  'Stock 0 or less': { id: 'Stok 0 atau kurang', en: 'Stock 0 or less' },
  'Price per unit': { id: 'Harga per satuan', en: 'Price per unit' },
  'Total of filled rows {total}': {
    id: 'Total baris terisi {total}',
    en: 'Total of filled rows {total}',
  },
  'Search item': { id: 'Cari item', en: 'Search item' },
  'Adjustment type': { id: 'Jenis penyesuaian', en: 'Adjustment type' },
  'Add and continue': { id: 'Tambah & lanjutkan', en: 'Add and continue' },
  'Add this item': { id: 'Tambahkan item', en: 'Add this item' },
  'Save changes': { id: 'Simpan perubahan', en: 'Save changes' },
  'Calculation details': { id: 'Rincian perhitungan', en: 'Calculation details' },
  'Opening unit cost': { id: 'Harga modal awal', en: 'Opening unit cost' },
  'Purchase price': { id: 'Harga beli', en: 'Purchase price' },
  'No items yet': { id: 'Belum ada item', en: 'No items yet' },
  'No items yet. Select Add item to start.': {
    id: 'Belum ada item. Pilih Tambah item untuk mulai.',
    en: 'No items yet. Select Add item to start.',
  },
  'Select an item to see its SKU and variant.': {
    id: 'Pilih item untuk melihat SKU dan varian.',
    en: 'Select an item to see its SKU and variant.',
  },
  'No matching items': { id: 'Item tidak ditemukan', en: 'No matching items' },
  'Loading items': { id: 'Memuat item...', en: 'Loading items' },
  'Cannot load items': { id: 'Gagal memuat item', en: 'Cannot load items' },
  'Choose an item.': { id: 'Pilih item.', en: 'Choose an item.' },
  'Choose a variant.': { id: 'Pilih varian.', en: 'Choose a variant.' },
  'Unit conversion': { id: 'Konversi satuan', en: 'Unit conversion' },
  'Quantity received': { id: 'Jumlah stok diterima', en: 'Quantity received' },
  'Opening stock quantity': { id: 'Jumlah stok awal', en: 'Opening stock quantity' },
  'Cost per stock unit': { id: 'Harga per satuan stok', en: 'Cost per stock unit' },
  'Stock after adjustment': { id: 'Stok setelah penyesuaian', en: 'Stock after adjustment' },
  'Insufficient stock': { id: 'Stok tidak cukup', en: 'Insufficient stock' },
  'Add to the current stock.': {
    id: 'Tambahkan jumlah ke stok saat ini.',
    en: 'Add to the current stock.',
  },
  'Reduce stock by the selected quantity.': {
    id: 'Kurangi stok sesuai jumlah yang dipilih.',
    en: 'Reduce stock by the selected quantity.',
  },
  'Stock increases after posting.': {
    id: 'Stok bertambah setelah dokumen diposting.',
    en: 'Stock increases after posting.',
  },
  'Enter quantity and opening cost.': {
    id: 'Masukkan jumlah dan harga modal awal.',
    en: 'Enter quantity and opening cost.',
  },
  'Enter quantity and purchase price per unit.': {
    id: 'Masukkan jumlah dan harga beli per satuan.',
    en: 'Enter quantity and purchase price per unit.',
  },
  'Edit item': { id: 'Ubah item', en: 'Edit item' },
  'Confirm item': { id: 'Simpan baris', en: 'Confirm item' },
  'Stock {quantity}': { id: 'Stok {quantity}', en: 'Stock {quantity}' },
  Actions: { id: 'Aksi', en: 'Actions' },
  Add: { id: 'Tambah', en: 'Add' },
  Reduce: { id: 'Kurangi', en: 'Reduce' },
  'Opening balance cost becomes the starting average cost of the item. Units can be chosen as packed.':
    {
      id: 'Harga modal stok awal menjadi harga rata-rata awal item. Satuan boleh dipilih sesuai kemasan.',
      en: 'Opening balance cost becomes the starting average cost of the item. Units can be chosen as packed.',
    },
  'Select Add item to record the quantity and packaging unit.': {
    id: 'Pilih Tambah item untuk mencatat jumlah dan satuan kemasan.',
    en: 'Select Add item to record the quantity and packaging unit.',
  },
  'Save receipt': { id: 'Simpan barang masuk', en: 'Save receipt' },
  'Save opening balance': { id: 'Simpan stok awal', en: 'Save opening balance' },
  'Purchase price per {unit}': { id: 'Harga beli per {unit}', en: 'Purchase price per {unit}' },
  'Opening cost per {unit}': { id: 'Harga modal per {unit}', en: 'Opening cost per {unit}' },
  'Complete the item details': { id: 'Lengkapi data item', en: 'Complete the item details' },
  'Enter the purchase price': { id: 'Lengkapi harga beli', en: 'Enter the purchase price' },
  'Enter the opening cost': { id: 'Lengkapi harga modal', en: 'Enter the opening cost' },
  'Record the stock you had before using Inventory. Recorded once per item.': {
    id: 'Catat jumlah barang yang sudah ada sebelum memakai Persediaan. Dicatat sekali per item.',
    en: 'Record the stock you had before using Inventory. Recorded once per item.',
  },
  'Record goods received from a supplier. Stock increases when the document is posted.': {
    id: 'Catat barang yang diterima dari pemasok. Stok bertambah setelah dokumen diposting.',
    en: 'Record goods received from a supplier. Stock increases when the document is posted.',
  },
  'Add or remove stock without a price. The value follows the current cost.': {
    id: 'Tambah atau kurangi stok tanpa harga. Nilainya mengikuti harga modal saat ini.',
    en: 'Add or remove stock without a price. The value follows the current cost.',
  },
  'Added stock is valued at the current average cost, so the cost does not change. A reduction cannot take stock below zero.':
    {
      id: 'Barang yang ditambah dinilai pada harga modal rata-rata saat ini, jadi harga modal tidak berubah. Pengurangan tidak boleh membuat stok minus.',
      en: 'Added stock is valued at the current average cost, so the cost does not change. A reduction cannot take stock below zero.',
    },
  'Recorded by {name}, {date}.': {
    id: 'Dicatat {name}, {date}.',
    en: 'Recorded by {name}, {date}.',
  },
  'Price not filled in yet.': { id: 'Harga belum diisi.', en: 'Price not filled in yet.' },
  'Print document': { id: 'Cetak dokumen', en: 'Print document' },
  'Not filled in': { id: 'Belum diisi', en: 'Not filled in' },
  'Total {total}': { id: 'Total {total}', en: 'Total {total}' },
  'Total not calculated': { id: 'Total belum dihitung', en: 'Total not calculated' },
  '{count} unconfirmed rows': {
    id: '{count} baris belum dikonfirmasi.',
    en: 'Rows awaiting confirmation: {count}.',
  },
  'Stock increases only after the price is entered and the document is posted.': {
    id: 'Stok bertambah setelah pengguna berizin melengkapi harga dan memposting dokumen.',
    en: 'Stock increases only after the price is entered and the document is posted.',
  },
  'Counting. System quantities are hidden so the count stays honest.': {
    id: 'Menghitung. Jumlah di sistem disembunyikan supaya hitungan jujur.',
    en: 'Counting. System quantities are hidden so the count stays honest.',
  },
  'Save for now': { id: 'Simpan dulu', en: 'Save for now' },
  'Print count sheet': { id: 'Cetak lembar hitung', en: 'Print count sheet' },
  '{counted} of {total} items counted': {
    id: '{counted} dari {total} item dihitung',
    en: '{counted} of {total} items counted',
  },
  'Save any time and continue later. Quantities are saved as you enter them. Items without opening stock are not counted. Selling continues; each item is compared with its balance at the moment it was counted. The difference appears when you review.':
    {
      id: 'Simpan kapan saja dan lanjutkan nanti. Jumlah tersimpan saat diisi. Item tanpa stok awal tidak dihitung. Penjualan tetap berjalan; tiap item dibandingkan dengan stoknya saat dihitung. Selisih terlihat saat tinjau.',
      en: 'Save any time and continue later. Quantities are saved as you enter them. Items without opening stock are not counted. Selling continues; each item is compared with its balance at the moment it was counted. The difference appears when you review.',
    },
  'Reviewed. Counted by {name}. {count} items differ.': {
    id: 'Ditinjau. Dihitung {name}. {count} item beda.',
    en: 'Reviewed. Counted by {name}. {count} items differ.',
  },
  'Posted by {name}, {date}.': { id: 'Diposting {name}, {date}.', en: 'Posted by {name}, {date}.' },
  'Post differences': { id: 'Posting selisih', en: 'Post differences' },
  Match: { id: 'Cocok', en: 'Match' },
  '{count} items differ': { id: '{count} item beda', en: '{count} items differ' },
  'No differences': { id: 'Tidak ada selisih', en: 'No differences' },
  'Posting creates an adjustment for items that differ. A posted count cannot be changed.': {
    id: 'Posting membuat penyesuaian untuk item yang beda. Setelah diposting hasil hitung tidak bisa diubah.',
    en: 'Posting creates an adjustment for items that differ. A posted count cannot be changed.',
  },
  'View supplier': { id: 'Lihat pemasok', en: 'View supplier' },
  'Active supplier.': { id: 'Pemasok aktif.', en: 'Active supplier.' },
  'Inactive supplier.': { id: 'Pemasok nonaktif.', en: 'Inactive supplier.' },
  'Latest order {date}.': { id: 'Pesanan terakhir {date}.', en: 'Latest order {date}.' },
  'Total orders': { id: 'Total pesanan', en: 'Total orders' },
  '{count} orders': { id: '{count} pesanan', en: '{count} orders' },
  'Showing {shown} of {total}': {
    id: '{shown} dari {total} terbaru',
    en: 'Showing {shown} of {total}',
  },
  'Recent orders': { id: 'Pesanan terbaru', en: 'Recent orders' },
  'No orders from this supplier yet.': {
    id: 'Belum ada pesanan dari pemasok ini.',
    en: 'No orders from this supplier yet.',
  },
  'Other orders from this supplier are under Purchase orders.': {
    id: 'Pesanan lain dari pemasok ini ada di menu Pesanan pembelian.',
    en: 'Other orders from this supplier are under Purchase orders.',
  },
  'Save the supplier details to pick them when you record goods received.': {
    id: 'Simpan data pemasok untuk dipilih saat mencatat barang masuk.',
    en: 'Save the supplier details to pick them when you record goods received.',
  },
  'The supplier can be left empty when you record goods received.': {
    id: 'Pemasok boleh dikosongkan saat mencatat barang masuk.',
    en: 'The supplier can be left empty when you record goods received.',
  },
  'Add supplier': { id: 'Tambah pemasok', en: 'Add supplier' },
  'Edit supplier': { id: 'Ubah pemasok', en: 'Edit supplier' },
  'Save supplier': { id: 'Simpan pemasok', en: 'Save supplier' },
  'Save the supplier to pick it when you receive goods.': {
    id: 'Simpan pemasok untuk dipilih saat mencatat barang masuk.',
    en: 'Save the supplier to pick it when you receive goods.',
  },
  'Supplier name': { id: 'Nama pemasok', en: 'Supplier name' },
  'Enter the supplier name.': { id: 'Isi nama pemasok.', en: 'Enter the supplier name.' },
  'For example: CV Sumber Rambut Indah': {
    id: 'Contoh: CV Sumber Rambut Indah',
    en: 'For example: CV Sumber Rambut Indah',
  },
  'For example: Jl. Braga 12, Bandung': {
    id: 'Contoh: Jl. Braga 12, Bandung',
    en: 'For example: Jl. Braga 12, Bandung',
  },
  Phone: { id: 'Telepon', en: 'Phone' },
  Address: { id: 'Alamat', en: 'Address' },
  'Search supplier name...': { id: 'Cari nama pemasok...', en: 'Search supplier name...' },
  Active: { id: 'Aktif', en: 'Active' },
  Inactive: { id: 'Nonaktif', en: 'Inactive' },
  'Deactivate supplier': { id: 'Nonaktifkan pemasok', en: 'Deactivate supplier' },
  'Reactivate supplier': { id: 'Aktifkan pemasok', en: 'Reactivate supplier' },
  'Deactivate supplier?': { id: 'Nonaktifkan pemasok?', en: 'Deactivate supplier?' },
  'Reactivate supplier?': { id: 'Aktifkan pemasok?', en: 'Reactivate supplier?' },
  'An inactive supplier stays on old documents but cannot be picked for new ones.': {
    id: 'Pemasok nonaktif tetap ada di dokumen lama, tetapi tidak bisa dipilih untuk dokumen baru.',
    en: 'An inactive supplier stays on old documents but cannot be picked for new ones.',
  },
  'This supplier can be picked for new documents again.': {
    id: 'Pemasok ini bisa dipilih lagi untuk dokumen baru.',
    en: 'This supplier can be picked for new documents again.',
  },
  Deactivate: { id: 'Nonaktifkan', en: 'Deactivate' },
  Reactivate: { id: 'Aktifkan', en: 'Reactivate' },
  'Supplier added.': { id: 'Pemasok ditambahkan.', en: 'Supplier added.' },
  'Supplier saved.': { id: 'Pemasok disimpan.', en: 'Supplier saved.' },
  'Supplier deactivated.': { id: 'Pemasok dinonaktifkan.', en: 'Supplier deactivated.' },
  'Supplier reactivated.': { id: 'Pemasok diaktifkan lagi.', en: 'Supplier reactivated.' },
  'Could not load suppliers.': {
    id: 'Pemasok tidak dapat dimuat.',
    en: 'Could not load suppliers.',
  },
  'Try loading the supplier list again.': {
    id: 'Coba muat ulang daftar pemasok.',
    en: 'Try loading the supplier list again.',
  },
  'No supplier yet. Add one to pick it when you receive goods.': {
    id: 'Belum ada pemasok. Tambahkan satu untuk dipilih saat mencatat barang masuk.',
    en: 'No supplier yet. Add one to pick it when you receive goods.',
  },
  'No supplier yet. Ask someone with access to add one.': {
    id: 'Belum ada pemasok. Minta pengguna yang berwenang menambahkannya.',
    en: 'No supplier yet. Ask someone with access to add one.',
  },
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
      id: 'Harga modal per satuan dihitung ulang setiap ada barang masuk. Setiap barang keluar memakai harga modal saat itu.',
      en: 'Cost per base unit is recalculated at every receipt. Each stock issue keeps the cost used at that moment.',
    },
  'Placement in POS': { id: 'Penempatan di POS', en: 'Placement in POS' },
  Compact: { id: 'Ringkas', en: 'Compact' },
  'Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.':
    {
      id: 'Cek stok, barang masuk, hitung stok, dan pesanan pembelian ada di menu POS untuk peran yang diizinkan.',
      en: 'Stock lookup, receive stock, stock counts, and purchase orders appear in the POS menu for permitted roles.',
    },
  'Stock below zero': { id: 'Stok minus', en: 'Stock below zero' },
  'A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.':
    {
      id: 'Penjualan tidak pernah ditolak karena stok. Saldo boleh minus dan pemilik mendapat notifikasi.',
      en: 'A sale is never refused because of stock. The balance may go below zero and the owner gets a notification.',
    },
  'The next posted stock count corrects the balance.': {
    id: 'Hitung stok berikutnya yang diselesaikan memperbaiki saldo.',
    en: 'The next posted stock count corrects the balance.',
  },
  'Adjustments made in Inventory are refused when they would take the balance below zero.': {
    id: 'Barang keluar ditolak jika membuat stok minus.',
    en: 'Adjustments made in Inventory are refused when they would take the balance below zero.',
  },

  // Stock profile on the Catalog item (P1 to P4)
  'Track stock for this item': { id: 'Lacak stok barang ini', en: 'Track stock for this item' },
  'Turn on for items you need to know when they run out, like dye or keratin. Turn off for small items like tissue.':
    {
      id: 'Nyalakan untuk barang yang habisnya perlu kamu tahu, seperti cat atau keratin. Matikan untuk barang kecil seperti tisu.',
      en: 'Turn on for items you need to know when they run out, like dye or keratin. Turn off for small items like tissue.',
    },
  'Stock is only right once filled in': {
    id: 'Stok baru benar kalau diisi',
    en: 'Stock is only right once filled in',
  },
  'Fill in opening stock and record goods received so the numbers match what is on the shelf.': {
    id: 'Isi stok awal dan catat barang masuk supaya angkanya sesuai dengan barang di tempat.',
    en: 'Fill in opening stock and record goods received so the numbers match what is on the shelf.',
  },
  'How stock goes down': { id: 'Cara stok berkurang', en: 'How stock goes down' },
  'Reduce automatically when used': {
    id: 'Kurangi otomatis saat dipakai',
    en: 'Reduce automatically when used',
  },
  'Stock goes down each time the item is sold or used in a service.': {
    id: 'Stok berkurang setiap barang dijual atau dipakai di layanan.',
    en: 'Stock goes down each time the item is sold or used in a service.',
  },
  'Count from stock count': { id: 'Hitung dari stok opname', en: 'Count from stock count' },
  'Usage is worked out from the difference when stock is counted. Good for cotton or sachet shampoo.':
    {
      id: 'Pemakaian dihitung dari selisih saat hitung stok. Cocok untuk kapas atau shampoo sachet.',
      en: 'Usage is worked out from the difference when stock is counted. Good for cotton or sachet shampoo.',
    },
  'Set for variant': { id: 'Atur untuk varian', en: 'Set for variant' },
  'All {count} variants use the same settings.': {
    id: 'Semua {count} varian memakai pengaturan yang sama.',
    en: 'All {count} variants use the same settings.',
  },
  'Copy to other variants': { id: 'Salin ke varian lain', en: 'Copy to other variants' },
  Tracked: { id: 'Dilacak', en: 'Tracked' },
  'Choose how this item reduces stock.': {
    id: 'Pilih cara stok barang ini dikurangi.',
    en: 'Choose how this item reduces stock.',
  },
  'Per transaction': { id: 'Per transaksi', en: 'Per transaction' },
  Periodic: { id: 'Periodik', en: 'Periodic' },
  'Not tracked': { id: 'Tidak dilacak', en: 'Not tracked' },
  'A switch between Per transaction and Periodic takes effect when the next stock count is posted.':
    {
      id: 'Pindah antara Per transaksi dan Periodik berlaku saat hitung stok berikutnya diselesaikan.',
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
  Count: { id: 'Hitung stok', en: 'Count' },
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
  Packaging: { id: 'Kemasan', en: 'Packaging' },
  Optional: { id: 'Opsional', en: 'Optional' },
  'Add packaging': { id: 'Tambah kemasan', en: 'Add packaging' },
  Equals: { id: 'Setara', en: 'Equals' },
  'Unit saved': { id: 'Tersimpan', en: 'Saved' },
  'Not saved yet': { id: 'Belum disimpan', en: 'Not saved yet' },
  'Edit packaging': { id: 'Ubah kemasan', en: 'Edit packaging' },
  'Remove packaging': { id: 'Hapus kemasan', en: 'Remove packaging' },
  'Confirm packaging': { id: 'Simpan kemasan', en: 'Confirm packaging' },
  'Cancel packaging': { id: 'Batal ubah kemasan', en: 'Cancel packaging' },
  'Packaging is counted from {unit}. Pick another unit so they do not depend on each other.': {
    id: '{unit} sudah dihitung dari kemasan ini. Pilih satuan induk lain agar tidak saling berputar.',
    en: 'Packaging is counted from {unit}. Pick another unit so they do not depend on each other.',
  },
  'Another packaging already has this name.': {
    id: 'Nama kemasan ini sudah dipakai.',
    en: 'Another packaging already has this name.',
  },
  'Advanced settings': { id: 'Pengaturan lanjutan', en: 'Advanced settings' },
  'Stock goes down': { id: 'Stok berkurang', en: 'Stock goes down' },
  'Automatically when used': { id: 'Otomatis saat dipakai', en: 'Automatically when used' },
  'From stock count': { id: 'Dihitung dari stok opname', en: 'From stock count' },
  'Stored in {unit}': { id: 'Disimpan dalam {unit}', en: 'Stored in {unit}' },
  'Locked because stock has moved in or out.': {
    id: 'Terkunci karena sudah ada stok masuk atau keluar.',
    en: 'Locked because stock has moved in or out.',
  },
  'Opening stock is filled in on Inventory.': {
    id: 'Stok awal diisi di Inventory',
    en: 'Opening stock is filled in on Inventory.',
  },
  'Stock goes down automatically when used': {
    id: 'Stok berkurang otomatis saat dipakai',
    en: 'Stock goes down automatically when used',
  },
  Saving: { id: 'Menyimpan', en: 'Saving' },
  'Saving stock settings': { id: 'Menyimpan pengaturan stok', en: 'Saving stock settings' },
  '{saved} of {total} variants saved.': {
    id: '{saved} dari {total} varian tersimpan.',
    en: '{saved} of {total} variants saved.',
  },
  'Saving variant {name}, then {next}.': {
    id: 'Menyimpan varian {name}, lalu {next}.',
    en: 'Saving variant {name}, then {next}.',
  },
  'Saving variant {name}.': { id: 'Menyimpan varian {name}.', en: 'Saving variant {name}.' },
  'Minimum stock per variant': { id: 'Stok minimum per varian', en: 'Minimum stock per variant' },
  'Shows Low stock below this amount.': {
    id: 'Stok menipis di bawah angka ini.',
    en: 'Shows Low stock below this amount.',
  },
  'Minimum stock per location': { id: 'Stok minimum per lokasi', en: 'Minimum stock per location' },
  Empty: { id: 'Kosong', en: 'Empty' },
  'Track stock': { id: 'Lacak stok', en: 'Track stock' },
  'Count (pcs)': { id: 'Jumlah (pcs)', en: 'Count (pcs)' },
  'Volume (ml)': { id: 'Volume (ml)', en: 'Volume (ml)' },
  'Weight (g)': { id: 'Berat (g)', en: 'Weight (g)' },
  'Length (cm)': { id: 'Panjang (cm)', en: 'Length (cm)' },
  'Watch how much of this item is left.': {
    id: 'Pantau jumlah barang ini.',
    en: 'Watch how much of this item is left.',
  },
  'Add packaging unit': { id: 'Tambah satuan kemasan', en: 'Add packaging unit' },
  'Unit chain': { id: 'Rantai satuan', en: 'Unit chain' },
  'Minimum stock': { id: 'Stok minimum', en: 'Minimum stock' },
  'Below this amount the item shows Low stock. Set per location.': {
    id: 'Di bawah jumlah ini item ditandai Stok menipis. Diatur per lokasi.',
    en: 'Below this amount the item shows Low stock. Set per location.',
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
  "This stock profile can't be deleted because the item already has stock movements or stock documents.":
    {
      id: 'Profil stok ini tidak bisa dihapus karena item ini sudah punya pergerakan atau dokumen stok.',
      en: "This stock profile can't be deleted because the item already has stock movements or stock documents.",
    },
  "This unit is used in posted stock documents and can't be changed.": {
    id: 'Satuan ini sudah dipakai di riwayat stok dan tidak bisa diubah.',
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

  // Stock, stock card, stock documents, and stock counts (L1, L2, D1 to D6, C1 to C5)
  Item: { id: 'Item', en: 'Item' },
  'Remove item': { id: 'Hapus item', en: 'Remove item' },
  Quantity: { id: 'Jumlah', en: 'Quantity' },
  'Unit of measure': { id: 'Satuan', en: 'Unit' },
  'Select a unit': { id: 'Pilih satuan', en: 'Select a unit' },
  'Price per {unit}': { id: 'Harga per {unit}', en: 'Price per {unit}' },
  'Measured amount (optional)': {
    id: 'Jumlah hasil ukur (opsional)',
    en: 'Measured amount (optional)',
  },
  '{unit} is an approximate unit. Enter the weighed amount to replace the estimate.': {
    id: '{unit} adalah satuan perkiraan. Isi hasil timbangan untuk mengganti perkiraannya.',
    en: '{unit} is an approximate unit. Enter the weighed amount to replace the estimate.',
  },
  'Add item': { id: 'Tambah item', en: 'Add item' },
  'Variant {variant} at {location}': {
    id: 'Varian {variant} di {location}',
    en: 'Variant {variant} at {location}',
  },
  'Current stock': { id: 'Stok saat ini', en: 'Current stock' },
  'Average cost': { id: 'Harga modal rata-rata', en: 'Average cost' },
  'Opening stock is not set up for this location.': {
    id: 'Stok awal belum disiapkan untuk lokasi ini.',
    en: 'Opening stock is not set up for this location.',
  },
  'Enter current stock and confirm the opening stock separately.': {
    id: 'Isi stok sekarang dan konfirmasi stok awal secara terpisah.',
    en: 'Enter current stock and confirm the opening stock separately.',
  },
  'Set up opening stock': { id: 'Siapkan stok awal', en: 'Set up opening stock' },
  'Save stock settings first, then confirm opening stock separately.': {
    id: 'Simpan pengaturan stok terlebih dahulu, lalu konfirmasi stok awal secara terpisah.',
    en: 'Save stock settings first, then confirm opening stock separately.',
  },
  'Save stock settings': { id: 'Simpan pengaturan stok', en: 'Save stock settings' },
  'Enter a valid quantity.': { id: 'Isi jumlah yang valid.', en: 'Enter a valid quantity.' },
  'Progress saved.': { id: 'Progres tersimpan.', en: 'Progress saved.' },
  'This item has movements. Use Stock count to correct the current quantity.': {
    id: 'Item ini sudah memiliki pergerakan. Gunakan Hitung stok untuk memperbaiki jumlah sekarang.',
    en: 'This item has movements. Use Stock count to correct the current quantity.',
  },
  'Check its status in History.': {
    id: 'Periksa statusnya di Riwayat.',
    en: 'Check its status in History.',
  },
  History: { id: 'Riwayat', en: 'History' },
  'Review differences': { id: 'Periksa selisih', en: 'Review differences' },
  'Save progress': { id: 'Simpan progres', en: 'Save progress' },
  'Average acquisition cost per stock unit.': {
    id: 'Rata-rata harga perolehan per satuan stok.',
    en: 'Average acquisition cost per stock unit.',
  },
  'Open stock card': { id: 'Lihat riwayat barang', en: 'Open stock card' },
  Time: { id: 'Waktu', en: 'Time' },
  Movement: { id: 'Pergerakan', en: 'Movement' },
  Source: { id: 'Sumber', en: 'Source' },
  'Recorded by': { id: 'Oleh', en: 'Recorded by' },
  'In / out': { id: 'Masuk / keluar', en: 'In / out' },
  Balance: { id: 'Saldo', en: 'Balance' },
  'Went below zero': { id: 'Mulai minus', en: 'Went below zero' },
  'Cost per unit': { id: 'Harga modal per satuan', en: 'Cost per unit' },
  'Stock card': { id: 'Riwayat barang', en: 'Stock card' },
  'Search document number...': {
    id: 'Cari nomor dokumen...',
    en: 'Search document number...',
  },
  '{item}. Oldest first, in {unit}.': {
    id: '{item}. Dari yang terlama, dalam {unit}.',
    en: '{item}. Oldest first, in {unit}.',
  },
  In: { id: 'Masuk', en: 'In' },
  Out: { id: 'Keluar', en: 'Out' },
  'Could not load stock.': { id: 'Stok tidak bisa dimuat', en: 'Could not load stock.' },
  'Try loading the stock list again.': {
    id: 'Periksa koneksi Anda, lalu coba lagi.',
    en: 'Try loading the stock list again.',
  },
  'Below zero since {time}': { id: 'Minus sejak {time}', en: 'Below zero since {time}' },
  'Stock value': { id: 'Nilai stok', en: 'Stock value' },
  'Stock is below zero': { id: 'Stok minus', en: 'Stock is below zero' },
  'Sales were still recorded. Record a receipt or post a stock count to correct the balance.': {
    id: 'Penjualan tetap tercatat. Catat barang masuk atau selesaikan hitung stok untuk memperbaiki stok.',
    en: 'Sales were still recorded. Record a receipt or post a stock count to correct the balance.',
  },
  'All movements': { id: 'Semua pergerakan', en: 'All movements' },
  'No movement yet.': { id: 'Belum ada pergerakan.', en: 'No movement yet.' },
  'Stock count': { id: 'Hitung stok', en: 'Stock count' },
  'Counted quantity': { id: 'Jumlah dihitung', en: 'Counted quantity' },
  'This stock count was posted by someone else. Reload to see it.': {
    id: 'Hitung stok ini sudah diposting orang lain. Muat ulang untuk melihatnya.',
    en: 'This stock count was posted by someone else. Reload to see it.',
  },
  'Cancel stock count': { id: 'Batalkan hitung stok', en: 'Cancel stock count' },
  'Post stock count {number}?': {
    id: 'Selesaikan hitung stok {number}?',
    en: 'Post stock count {number}?',
  },
  'Differences are recorded as stock movements and periodic usage is calculated. A posted stock count cannot be changed. You are posting a count made by {name}.':
    {
      id: 'Selisih dicatat ke riwayat stok dan pemakaian barang periodik dihitung. Hitung stok yang sudah selesai tidak bisa diubah. Anda menyelesaikan hitungan dari {name}.',
      en: 'Differences are recorded as stock movements and periodic usage is calculated. A posted stock count cannot be changed. You are posting a count made by {name}.',
    },
  'Post stock count': { id: 'Selesaikan hitung stok', en: 'Post stock count' },
  'Cancel stock count {number}?': {
    id: 'Batalkan hitung stok {number}?',
    en: 'Cancel stock count {number}?',
  },
  'Counted quantities are discarded and no stock changes.': {
    id: 'Hasil hitungan dibuang dan stok tidak berubah.',
    en: 'Counted quantities are discarded and no stock changes.',
  },
  'Counted at': { id: 'Waktu hitung', en: 'Counted at' },
  'Not counted yet': { id: 'Belum dihitung', en: 'Not counted yet' },
  'Counted by': { id: 'Oleh', en: 'Counted by' },
  'Counting finished. Review the difference before posting.': {
    id: 'Selesai menghitung. Periksa selisihnya sebelum menyelesaikan.',
    en: 'Counting finished. Review the difference before posting.',
  },
  'Finish counting': { id: 'Selesai menghitung', en: 'Finish counting' },
  'System quantities are hidden while counting': {
    id: 'Jumlah sistem disembunyikan saat menghitung',
    en: 'System quantities are hidden while counting',
  },
  'Selling continues. Each item is compared with its balance at the time it was counted, so a sale after counting does not create a false difference.':
    {
      id: 'Penjualan tetap berjalan. Setiap item dibandingkan dengan saldonya pada saat dihitung, jadi penjualan setelah dihitung tidak membuat selisih palsu.',
      en: 'Selling continues. Each item is compared with its balance at the time it was counted, so a sale after counting does not create a false difference.',
    },
  'Search item...': { id: 'Cari item...', en: 'Search item...' },
  'No matching items found.': { id: 'Tidak ada item yang sesuai.', en: 'No matching items found.' },
  '{counted} of {total} items counted. Saved automatically.': {
    id: '{counted} dari {total} item sudah dihitung. Tersimpan otomatis.',
    en: '{counted} of {total} items counted. Saved automatically.',
  },
  System: { id: 'Sistem', en: 'System' },
  'Count quantity': { id: 'Hitungan', en: 'Count quantity' },
  Counted: { id: 'Dihitung', en: 'Counted' },
  Difference: { id: 'Selisih', en: 'Difference' },
  'Difference value': { id: 'Nilai selisih', en: 'Difference value' },
  'Back to counting': { id: 'Kembali menghitung', en: 'Back to counting' },
  'Posted by': { id: 'Diselesaikan oleh', en: 'Posted by' },
  'Will be posted by': { id: 'Akan diselesaikan oleh', en: 'Will be posted by' },
  'Items with a difference': { id: 'Item dengan selisih', en: 'Items with a difference' },
  'Total difference value': { id: 'Total nilai selisih', en: 'Total difference value' },
  Posted: { id: 'Selesai', en: 'Posted' },
  'Differences were recorded as Count variance movements. A posted stock count cannot be changed.':
    {
      id: 'Selisih sudah dicatat ke riwayat stok. Hitung stok yang sudah selesai tidak bisa diubah.',
      en: 'Differences were recorded as Count variance movements. A posted stock count cannot be changed.',
    },
  'No item counted.': { id: 'Belum ada item yang dihitung.', en: 'No item counted.' },
  'Items already used': { id: 'Barang yang sudah terpakai', en: 'Items already used' },
  'These items are not reduced each time they are used. The amount used is known from this stock count.':
    {
      id: 'Barang ini tidak dikurangi setiap kali dipakai. Jumlah yang terpakai diketahui dari hitung stok ini.',
      en: 'These items are not reduced each time they are used. The amount used is known from this stock count.',
    },
  'Opening stock': { id: 'Stok awal', en: 'Opening stock' },
  'Stock received': { id: 'Barang masuk', en: 'Stock received' },
  'Count result': { id: 'Hasil hitung', en: 'Count result' },
  Used: { id: 'Terpakai', en: 'Used' },
  'Used {quantity}': { id: 'Terpakai {quantity}', en: 'Used {quantity}' },
  'Value used': { id: 'Nilai terpakai', en: 'Value used' },
  'Last counted {date}': { id: 'Dihitung terakhir {date}', en: 'Last counted {date}' },
  Received: { id: 'Diterima', en: 'Received' },
  Usage: { id: 'Terpakai', en: 'Usage' },
  'Stock count started.': { id: 'Hitung stok dimulai.', en: 'Stock count started.' },
  Number: { id: 'Nomor', en: 'Number' },
  Status: { id: 'Status', en: 'Status' },
  'Counted items': { id: 'Item dihitung', en: 'Counted items' },
  Progress: { id: 'Progres', en: 'Progress' },
  '{counted} of {total} items': {
    id: '{counted} dari {total} item',
    en: '{counted} of {total} items',
  },
  Date: { id: 'Tanggal', en: 'Date' },
  'Variance value': { id: 'Nilai selisih', en: 'Variance value' },
  'Stock counts': { id: 'Hitung stok', en: 'Stock counts' },
  'Could not load stock counts.': {
    id: 'Hitung stok tidak dapat dimuat.',
    en: 'Could not load stock counts.',
  },
  'Try loading the stock count list again.': {
    id: 'Coba muat ulang daftar hitung stok.',
    en: 'Try loading the stock count list again.',
  },
  'All statuses': { id: 'Semua status', en: 'All statuses' },
  'Start stock count': { id: 'Mulai hitung stok', en: 'Start stock count' },
  'Continue counting': { id: 'Lanjut menghitung', en: 'Continue counting' },
  'View stock count': { id: 'Lihat hitung stok', en: 'View stock count' },
  'No stock count yet. Click Start stock count to count the first items.': {
    id: 'Belum ada hitung stok. Klik Mulai hitung stok untuk menghitung item pertama.',
    en: 'No stock count yet. Click Start stock count to count the first items.',
  },
  'Saved. Waiting for price.': {
    id: 'Tersimpan. Harga belum diisi.',
    en: 'Saved. Waiting for price.',
  },
  'Save as waiting for price': { id: 'Simpan, harga diisi nanti', en: 'Save as waiting for price' },
  Note: { id: 'Catatan', en: 'Note' },
  'Each item gets one opening balance per location. Items that already have one are not listed here; change their quantity with an adjustment.':
    {
      id: 'Setiap item hanya punya satu stok awal per lokasi. Item yang sudah punya stok awal tidak muncul di sini; perbaiki jumlahnya lewat Hitung stok.',
      en: 'Each item gets one opening balance per location. Items that already have one are not listed here; change their quantity with an adjustment.',
    },
  Items: { id: 'Item', en: 'Items' },
  'Documents · {days} days': { id: 'Dokumen · {days} hari', en: 'Documents · {days} days' },
  '{received} goods received, {others} others': {
    id: '{received} barang masuk, {others} lainnya',
    en: '{received} goods received, {others} others',
  },
  'Not posted yet': { id: 'Belum diposting', en: 'Not posted yet' },
  'Create item “{name}”': { id: 'Buat item “{name}”', en: 'Create item “{name}”' },
  'Turn on stock tracking so this item can be selected.': {
    id: 'Nyalakan lacak stok agar item ini bisa dipilih.',
    en: 'Turn on stock tracking so this item can be selected.',
  },
  'An item with this name already exists': {
    id: 'Item dengan nama ini sudah ada',
    en: 'An item with this name already exists',
  },
  '“{name}” is already in Catalog. It may be missing here because it is on another line or not tracked in stock. Creating it again adds a second item.':
    {
      id: '“{name}” sudah ada di Katalog. Mungkin tidak muncul di sini karena sudah ada di baris lain atau stoknya belum dilacak. Membuatnya lagi akan menambah item kedua.',
      en: '“{name}” is already in Catalog. It may be missing here because it is on another line or not tracked in stock. Creating it again adds a second item.',
    },
  'Create another item': { id: 'Buat item lain', en: 'Create another item' },
  'Catalog could not be checked. Try again.': {
    id: 'Katalog belum bisa diperiksa. Coba lagi.',
    en: 'Catalog could not be checked. Try again.',
  },
  'The item is saved in Catalog but is not tracked in stock yet.': {
    id: 'Item tersimpan di Katalog tetapi belum dilacak stoknya.',
    en: 'The item is saved in Catalog but is not tracked in stock yet.',
  },
  'The item is saved, but the list could not be read. Search it again.': {
    id: 'Item tersimpan, tetapi daftar belum bisa dibaca. Cari lagi itemnya.',
    en: 'The item is saved, but the list could not be read. Search it again.',
  },
  'Price or confirmation': { id: 'Harga atau konfirmasi', en: 'Price or confirmation' },
  'Adjustment value': { id: 'Nilai penyesuaian', en: 'Adjustment value' },
  'From {count} documents': { id: 'Dari {count} dokumen', en: 'From {count} documents' },
  'Goods received value': { id: 'Nilai barang masuk', en: 'Goods received value' },
  'Stock differences': { id: 'Selisih stok', en: 'Stock differences' },
  'Counts and adjustments': { id: 'Hasil hitung dan penyesuaian', en: 'Counts and adjustments' },
  'Goods received': { id: 'Barang masuk', en: 'Goods received' },
  'Last {days} days': { id: '{days} hari terakhir', en: 'Last {days} days' },
  'In progress': { id: 'Sedang berjalan', en: 'In progress' },
  'Counting and reviewing': { id: 'Menghitung dan ditinjau', en: 'Counting and reviewing' },
  'Needs review': { id: 'Perlu ditinjau', en: 'Needs review' },
  'Differences not posted yet': { id: 'Selisih belum diposting', en: 'Differences not posted yet' },
  'Last count difference': { id: 'Nilai selisih terakhir', en: 'Last count difference' },
  '{number} · {count} items differ': {
    id: '{number} · {count} item berbeda',
    en: '{number} · {count} items differ',
  },
  'Last posted': { id: 'Terakhir diposting', en: 'Last posted' },
  'Not sent to supplier': { id: 'Belum dikirim ke pemasok', en: 'Not sent to supplier' },
  'Waiting for goods': { id: 'Menunggu barang', en: 'Waiting for goods' },
  'Not complete yet': { id: 'Belum lengkap', en: 'Not complete yet' },
  'Value still to arrive': { id: 'Nilai belum datang', en: 'Value still to arrive' },
  'Left from {count} orders': { id: 'Sisa dari {count} pesanan', en: 'Left from {count} orders' },
  'Received this month': { id: 'Diterima bulan ini', en: 'Received this month' },
  '{count} deliveries': { id: '{count} penerimaan', en: '{count} deliveries' },
  'Waiting for the rest': { id: 'Menunggu sisanya', en: 'Waiting for the rest' },
  Deliveries: { id: 'Penerimaan', en: 'Deliveries' },
  Contents: { id: 'Isi', en: 'Contents' },
  '{name} +{count} items': { id: '{name} +{count} item', en: '{name} +{count} items' },
  'You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.':
    {
      id: 'Anda tidak dapat melihat harga beli. Dokumen disimpan dengan status Menunggu harga. Stok bertambah setelah pengguna berizin melengkapi harga dan memposting dokumen.',
      en: 'You cannot see purchase prices. This document is saved as Waiting for price; stock increases after a user with cost access fills in the price and posts it.',
    },
  'Adjustment posted.': { id: 'Penyesuaian berhasil diposting.', en: 'Adjustment posted.' },
  'Not enough stock: {available} available, {requested} requested.': {
    id: 'Stok tidak cukup: tersedia {available}, diminta {requested}.',
    en: 'Not enough stock: {available} available, {requested} requested.',
  },
  'Adjust stock': { id: 'Penyesuaian', en: 'Adjust stock' },
  'Stock adjustment': { id: 'Penyesuaian stok', en: 'Stock adjustment' },
  'Exactly {amount}': { id: 'Tepatnya {amount}', en: 'Exactly {amount}' },
  'Post adjustment': { id: 'Simpan penyesuaian', en: 'Post adjustment' },
  Direction: { id: 'Arah', en: 'Direction' },
  Reason: { id: 'Alasan', en: 'Reason' },
  'Choose a reason.': { id: 'Pilih alasan.', en: 'Choose a reason.' },
  Damaged: { id: 'Rusak', en: 'Damaged' },
  Lost: { id: 'Hilang', en: 'Lost' },
  'Internal use': { id: 'Dipakai sendiri', en: 'Internal use' },
  Correction: { id: 'Koreksi', en: 'Correction' },
  'For example: Tube leaked when opened': {
    id: 'Contoh: Tube bocor saat dibuka',
    en: 'For example: Tube leaked when opened',
  },
  'An adjustment cannot take stock below zero. Only sales may go below zero.': {
    id: 'Barang keluar tidak boleh membuat stok minus. Hanya penjualan yang boleh membuat stok minus.',
    en: 'An adjustment cannot take stock below zero. Only sales may go below zero.',
  },
  'Complete price': { id: 'Isi harga', en: 'Complete price' },
  'Delete draft': { id: 'Hapus draf', en: 'Delete draft' },
  'Fill in the price from the supplier note, then post. Stock increases when you post.': {
    id: 'Isi harga dari nota pemasok, lalu posting dokumen. Stok baru bertambah setelah dokumen berhasil diposting.',
    en: 'Enter the price from the supplier note, then post the document. Stock increases only after successful posting.',
  },
  'Fill in the price. Example: 85000': {
    id: 'Isi harganya. Contoh: 85000',
    en: 'Fill in the price. Example: 85000',
  },
  Value: { id: 'Nilai', en: 'Value' },
  'Delete this draft receipt?': {
    id: 'Hapus draf barang masuk ini?',
    en: 'Delete this draft receipt?',
  },
  'Stock does not change. {name} can record it again.': {
    id: 'Stok tidak berubah. {name} bisa mencatatnya lagi.',
    en: 'Stock does not change. {name} can record it again.',
  },
  Type: { id: 'Jenis', en: 'Type' },
  Reference: { id: 'Referensi', en: 'Reference' },
  'Stock documents': { id: 'Riwayat', en: 'Stock documents' },
  'Could not load stock documents.': {
    id: 'Riwayat tidak dapat dimuat.',
    en: 'Could not load stock documents.',
  },
  'Try loading the document list again.': {
    id: 'Coba muat ulang daftar dokumen.',
    en: 'Try loading the document list again.',
  },
  'Search number or reference...': {
    id: 'Cari nomor atau referensi...',
    en: 'Search number or reference...',
  },
  'All types': { id: 'Semua jenis', en: 'All types' },
  'Waiting for price': { id: 'Menunggu harga', en: 'Waiting for price' },
  'Opening balance': { id: 'Stok awal', en: 'Opening balance' },
  'Receive stock': { id: 'Barang masuk', en: 'Receive stock' },
  'View document': { id: 'Lihat dokumen', en: 'View document' },
  'No stock document yet. Start with an opening balance or receive stock.': {
    id: 'Belum ada riwayat. Mulai dengan mengisi stok awal atau mencatat barang masuk.',
    en: 'No stock document yet. Start with an opening balance or receive stock.',
  },
  'Tracked items': { id: 'Item dilacak', en: 'Tracked items' },
  'Low stock': { id: 'Stok menipis', en: 'Low stock' },
  'Out of stock or below zero': { id: 'Habis atau minus', en: 'Out of stock or below zero' },
  'Moving average cost': { id: 'Harga modal rata-rata', en: 'Moving average cost' },
  Category: { id: 'Kategori', en: 'Category' },
  Tracking: { id: 'Pelacakan', en: 'Tracking' },
  Minimum: { id: 'Minimum', en: 'Minimum' },
  'Stock balance per item at the active location, from every recorded movement.': {
    id: 'Saldo stok per item di lokasi aktif, dari semua pergerakan yang tercatat.',
    en: 'Stock balance per item at the active location, from every recorded movement.',
  },
  'No item is tracked yet': { id: 'Belum ada item yang dilacak', en: 'No item is tracked yet' },
  'Open Catalog': { id: 'Buka Katalog', en: 'Open Catalog' },
  'Open an item in Catalog, choose the Stock tab, then click Track stock.': {
    id: 'Nyalakan Lacak stok di Katalog item, lalu isi stok awal. Setelah itu barang masuk dan penyesuaian bisa dicatat.',
    en: 'Open an item in Catalog, choose the Stock tab, then click Track stock.',
  },
  'Search item, code, or variant...': {
    id: 'Cari item, kode, atau varian...',
    en: 'Search item, code, or variant...',
  },
  'Out of stock': { id: 'Habis', en: 'Out of stock' },
  'Below zero': { id: 'Minus', en: 'Below zero' },
  'All methods': { id: 'Semua metode', en: 'All methods' },
  'Price must be greater than zero. Example: 750000': {
    id: 'Harga harus lebih dari nol. Contoh: 750000',
    en: 'Price must be greater than zero. Example: 750000',
  },
  Draft: { id: 'Draf', en: 'Draft' },
  Counting: { id: 'Menghitung', en: 'Counting' },
  Reviewing: { id: 'Ditinjau', en: 'Reviewing' },
  'Count posted': { id: 'Diposting', en: 'Count posted' },
  Cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
  'Opening balance posted.': { id: 'Stok awal berhasil diposting.', en: 'Opening balance posted.' },
  'Post opening balance': { id: 'Posting stok awal', en: 'Post opening balance' },
  'Receipt posted.': { id: 'Barang masuk berhasil diposting.', en: 'Receipt posted.' },
  'Post receipt': { id: 'Posting barang masuk', en: 'Post receipt' },
  'Received on': { id: 'Tanggal terima', en: 'Received on' },
  Receipt: { id: 'Barang masuk', en: 'Receipt' },
  'Purchase receipt': { id: 'Barang masuk dari PO', en: 'Purchase receipt' },
  Sale: { id: 'Penjualan', en: 'Sale' },
  'Service usage': { id: 'Pemakaian jasa', en: 'Service usage' },
  'Returned from cancellation': { id: 'Kembali dari pembatalan', en: 'Returned from cancellation' },
  Adjustment: { id: 'Penyesuaian', en: 'Adjustment' },
  'Count variance': { id: 'Selisih hitung stok', en: 'Count variance' },
  'Periodic usage': { id: 'Terpakai (dari hitung stok)', en: 'Periodic usage' },
  'In stock': { id: 'Tersedia', en: 'In stock' },

  // Errors and notes of stock documents and counts (PO decision, 2026-12-10)
  'Every movement of this item at {location}, oldest first, with the running balance.': {
    id: 'Semua pergerakan item ini di {location}, dari yang terlama, dengan saldo berjalan.',
    en: 'Every movement of this item at {location}, oldest first, with the running balance.',
  },
  'All items': { id: 'Semua item', en: 'All items' },
  'For the record only. Stock changes when the document is posted.': {
    id: 'Hanya sebagai keterangan. Stok berubah saat disimpan.',
    en: 'For the record only. Stock changes when the document is posted.',
  },
  'Waiting: {method}': { id: 'Menunggu: {method}', en: 'Waiting: {method}' },
  'The new tracking method applies after the next posted stock count that includes this item.': {
    id: 'Metode pelacakan baru berlaku setelah hitung stok berikutnya yang memuat item ini diselesaikan.',
    en: 'The new tracking method applies after the next posted stock count that includes this item.',
  },
  'This item already has an opening balance at this location. Use an adjustment to change the quantity.':
    {
      id: 'Item ini sudah punya stok awal di lokasi ini. Perbaiki jumlahnya lewat Hitung stok.',
      en: 'This item already has an opening balance at this location. Use an adjustment to change the quantity.',
    },
  'You cannot enter purchase prices. Save the document as waiting for price.': {
    id: 'Anda tidak bisa mengisi harga beli. Simpan dokumen dengan status Harga belum diisi.',
    en: 'You cannot enter purchase prices. Save the document as waiting for price.',
  },
  'Fill in the price of every line before posting.': {
    id: 'Isi harga semua baris sebelum menyimpan.',
    en: 'Fill in the price of every line before posting.',
  },
  'This item is not tracked in stock.': {
    id: 'Item ini tidak dilacak stoknya.',
    en: 'This item is not tracked in stock.',
  },
  'Choose one unit for this line.': {
    id: 'Pilih satu satuan untuk baris ini.',
    en: 'Choose one unit for this line.',
  },
  'Quantity must be greater than zero.': {
    id: 'Jumlah harus lebih dari nol.',
    en: 'Quantity must be greater than zero.',
  },
  'Quantity is too large.': { id: 'Jumlah terlalu besar.', en: 'Quantity is too large.' },
  'A measured amount can only replace an approximate unit.': {
    id: 'Jumlah hasil ukur hanya bisa dipakai untuk satuan perkiraan.',
    en: 'A measured amount can only replace an approximate unit.',
  },
  'Each item can appear only once in a document.': {
    id: 'Setiap item hanya boleh muncul sekali.',
    en: 'Each item can appear only once in a document.',
  },
  'This stock document is already posted and cannot be changed.': {
    id: 'Data stok ini sudah disimpan dan tidak bisa diubah.',
    en: 'This stock document is already posted and cannot be changed.',
  },
  'This stock document does not exist.': {
    id: 'Data stok ini tidak ditemukan.',
    en: 'This stock document does not exist.',
  },
  'This line is not part of this stock document.': {
    id: 'Baris ini bukan bagian dari data stok ini.',
    en: 'This line is not part of this stock document.',
  },
  'The date cannot be in the future.': {
    id: 'Tanggal tidak boleh di masa depan.',
    en: 'The date cannot be in the future.',
  },
  'This stock count does not exist.': {
    id: 'Hitung stok ini tidak ditemukan.',
    en: 'This stock count does not exist.',
  },
  'This item is not part of this stock count.': {
    id: 'Item ini bukan bagian dari hitung stok ini.',
    en: 'This item is not part of this stock count.',
  },
  'Enter each item once.': { id: 'Isi setiap item satu kali.', en: 'Enter each item once.' },
  'Choose tracked items of this business.': {
    id: 'Pilih item yang dilacak milik bisnis ini.',
    en: 'Choose tracked items of this business.',
  },
  'Choose at least one tracked item to count.': {
    id: 'Pilih minimal satu item yang dilacak untuk dihitung.',
    en: 'Choose at least one tracked item to count.',
  },
  'Enter a counted quantity for every item before posting.': {
    id: 'Isi jumlah hitung semua item sebelum menyelesaikan. Isi 0 untuk item yang tidak ada.',
    en: 'Enter a counted quantity for every item before posting.',
  },
  'Confirm the variances before posting.': {
    id: 'Konfirmasi selisih sebelum menyelesaikan.',
    en: 'Confirm the variances before posting.',
  },
  'This stock count is already posted and cannot be changed.': {
    id: 'Hitung stok ini sudah selesai dan tidak bisa diubah.',
    en: 'This stock count is already posted and cannot be changed.',
  },
  'This stock count is cancelled.': {
    id: 'Hitung stok ini sudah dibatalkan.',
    en: 'This stock count is cancelled.',
  },
  'This stock count is not in the right step for this action.': {
    id: 'Tindakan ini tidak bisa dilakukan pada tahap hitung stok sekarang.',
    en: 'This stock count is not in the right step for this action.',
  },
  'Check the difference': { id: 'Periksa selisih', en: 'Check the difference' },
  Complete: { id: 'Selesaikan', en: 'Complete' },
  'Items without opening stock are not counted. Fill in their opening stock first.': {
    id: 'Item yang belum punya stok awal tidak ikut dihitung. Isi stok awalnya dulu.',
    en: 'Items without opening stock are not counted. Fill in their opening stock first.',
  },
  'Used value': { id: 'Terpakai', en: 'Used value' },
  Saved: { id: 'Selesai', en: 'Saved' },
  '{count} items have no opening stock yet': {
    id: '{count} item belum punya stok awal',
    en: '{count} items have no opening stock yet',
  },
  'Their stock is only counted after the opening stock is filled in.': {
    id: 'Stoknya baru dihitung setelah stok awal diisi.',
    en: 'Their stock is only counted after the opening stock is filled in.',
  },
  'Fill in opening stock': { id: 'Isi stok awal', en: 'Fill in opening stock' },
  Close: { id: 'Tutup', en: 'Close' },
  'Stock left per item at this location.': {
    id: 'Sisa barang per item di lokasi ini.',
    en: 'Stock left per item at this location.',
  },
  'Everything that came in or went out, and finished stock counts.': {
    id: 'Semua perubahan stok di lokasi ini, dari yang terbaru.',
    en: 'Everything that came in or went out, and finished stock counts.',
  },
  'Count what is on the shelf, then check the difference.': {
    id: 'Hitung barang di rak, bandingkan dengan stok, lalu posting selisihnya.',
    en: 'Count what is on the shelf, then check the difference.',
  },
  'Empty uses the base unit ({unit}).': {
    id: 'Kosong berarti satuan dasar ({unit}).',
    en: 'Empty uses the base unit ({unit}).',
  },
  'What to import': { id: 'Yang diimpor', en: 'What to import' },
  'Stock profiles': { id: 'Profil stok', en: 'Stock profiles' },
  'Opening balances': { id: 'Stok awal', en: 'Opening balances' },
  'Service materials': { id: 'Bahan layanan', en: 'Service materials' },
  'Drop an .xlsx or .csv file here, or click to choose': {
    id: 'Taruh file .xlsx atau .csv di sini, atau klik untuk memilih',
    en: 'Drop an .xlsx or .csv file here, or click to choose',
  },
  'Download template': { id: 'Unduh template', en: 'Download template' },
  'Check file': { id: 'Periksa file', en: 'Check file' },
  'Ready to import': { id: 'Siap diimpor', en: 'Ready to import' },
  'Rows with a problem': { id: 'Baris bermasalah', en: 'Rows with a problem' },
  'Service materials check': { id: 'Pemeriksaan bahan layanan', en: 'Service materials check' },
  'Import {count} rows': { id: 'Impor {count} baris', en: 'Import {count} rows' },
  '= {amount} per service': { id: '= {amount} per jasa', en: '= {amount} per service' },
  'Stock tracking: per transaction.': {
    id: 'Pelacakan stok: per transaksi.',
    en: 'Stock tracking: per transaction.',
  },
  'Stock tracking: periodic; usage is recorded through stock counts.': {
    id: 'Pelacakan stok: periodik; pemakaian dicatat melalui hitung stok.',
    en: 'Stock tracking: periodic; usage is recorded through stock counts.',
  },
  'Stock tracking: not tracked; stock is not deducted.': {
    id: 'Pelacakan stok: tidak dilacak; stok tidak dikurangi.',
    en: 'Stock tracking: not tracked; stock is not deducted.',
  },
  'Stock settings have not been configured for this product or variant.': {
    id: 'Pengaturan stok untuk produk atau varian ini belum dikonfigurasi.',
    en: 'Stock settings have not been configured for this product or variant.',
  },
  'Pending tracking method: {method}. It applies after the next posted stock count that includes this item.':
    {
      id: 'Metode pelacakan menunggu: {method}. Berlaku setelah hitung stok berikutnya yang mencakup item ini diposting.',
      en: 'Pending tracking method: {method}. It applies after the next posted stock count that includes this item.',
    },
  'Tracked periodically: selling this service does not reduce its stock.': {
    id: 'Dilacak periodik: menjual jasa ini tidak mengurangi stoknya.',
    en: 'Tracked periodically: selling this service does not reduce its stock.',
  },
  'Stock is not tracked for this product, so it does not reduce stock.': {
    id: 'Stok produk ini tidak dilacak, jadi tidak mengurangi stok.',
    en: 'Stock is not tracked for this product, so it does not reduce stock.',
  },
  'Use the template so the columns match.': {
    id: 'Pakai template agar kolomnya cocok.',
    en: 'Use the template so the columns match.',
  },
  'Rows read': { id: 'Baris dibaca', en: 'Rows read' },
  'Tracking, measure, packaging units, and minimum stock per item or variant.': {
    id: 'Pelacakan, ukuran, satuan kemasan, dan stok minimum per item atau varian.',
    en: 'Tracking, measure, packaging units, and minimum stock per item or variant.',
  },
  'Quantity and cost per item and location.': {
    id: 'Jumlah dan biaya per item dan lokasi.',
    en: 'Quantity and cost per item and location.',
  },
  'Materials, quantity, and unit per service.': {
    id: 'Bahan, jumlah, dan satuan per jasa.',
    en: 'Materials, quantity, and unit per service.',
  },
  'Fix them in the file, or import the ready rows now.': {
    id: 'Perbaiki di file, atau impor baris yang siap sekarang.',
    en: 'Fix them in the file, or import the ready rows now.',
  },
  'Download problem list': { id: 'Unduh daftar masalah', en: 'Download problem list' },
  'Stock usage': { id: 'Pemakaian', en: 'Usage' },
  'No matching stock items.': { id: 'Tidak ada item yang cocok', en: 'No matching stock items.' },
  'Enable stock tracking in Catalog, then enter opening stock for this location.': {
    id: 'Atur pelacakan stok di Katalog, lalu isi stok awal untuk lokasi ini.',
    en: 'Enable stock tracking in Catalog, then enter opening stock for this location.',
  },
  'Enter opening stock to record sales.': {
    id: 'Isi stok awal agar penjualan tercatat.',
    en: 'Enter opening stock to record sales.',
  },
  'Stock quantities and status at {location}.': {
    id: 'Jumlah dan status stok di {location}.',
    en: 'Stock quantities and status at {location}.',
  },
  '{out} out · {negative} below zero': {
    id: '{out} habis · {negative} minus',
    en: '{out} out · {negative} below zero',
  },
  'Print stock list with current filters': {
    id: 'Cetak daftar stok sesuai filter',
    en: 'Print stock list with current filters',
  },
  '{location} · Stock by item': {
    id: '{location} · Stok per item',
    en: '{location} · Stock by item',
  },
  'Actions for {item}': { id: 'Aksi untuk {item}', en: 'Actions for {item}' },
  'Open item stock card': { id: 'Buka kartu stok', en: 'Open item stock card' },
  Retry: { id: 'Coba lagi', en: 'Retry' },
  Reset: { id: 'Atur ulang', en: 'Reset' },
  'Try another keyword or clear the search.': {
    id: 'Coba kata kunci lain atau hapus pencarian.',
    en: 'Try another keyword or clear the search.',
  },
  'Cost prices hidden': { id: 'Harga modal disembunyikan', en: 'Cost prices hidden' },
  'You cannot view purchase prices. Stock quantities are still visible.': {
    id: 'Anda tidak punya izin melihat harga beli. Jumlah stok tetap tampil.',
    en: 'You cannot view purchase prices. Stock quantities are still visible.',
  },
  'Not set': { id: 'Belum diatur', en: 'Not set' },
  'Stock movements · Oldest first': {
    id: 'Pergerakan stok · Terlama lebih dulu',
    en: 'Stock movements · Oldest first',
  },
  'No matching movements.': {
    id: 'Tidak ada pergerakan yang cocok.',
    en: 'No matching movements.',
  },
  'Set the type and reason for each item.': {
    id: 'Pilih jenis dan alasan penyesuaian untuk setiap item.',
    en: 'Set the type and reason for each item.',
  },
  'Add an adjustment note': {
    id: 'Tambahkan catatan penyesuaian',
    en: 'Add an adjustment note',
  },
  'Note (optional)': {
    id: 'Catatan (opsional)',
    en: 'Note (optional)',
  },
  'Save adjustment': {
    id: 'Simpan penyesuaian',
    en: 'Save adjustment',
  },
  'Save, waiting for cost price': {
    id: 'Simpan, menunggu harga modal',
    en: 'Save, waiting for cost price',
  },
  'Could not save the adjustment': {
    id: 'Penyesuaian belum tersimpan',
    en: 'Could not save the adjustment',
  },
  'Current stock is only {quantity}. Reduce the quantity.': {
    id: 'Stok saat ini hanya {quantity}. Kurangi jumlahnya.',
    en: 'Current stock is only {quantity}. Reduce the quantity.',
  },
  'Cost price not available yet': {
    id: 'Harga modal belum tersedia',
    en: 'Cost price not available yet',
  },
  '{name} is waiting for a price. No item stock changes until the document is posted.': {
    id: '{name} menunggu harga. Stok semua item belum berubah sampai dokumen diposting.',
    en: '{name} is waiting for a price. No item stock changes until the document is posted.',
  },
  'No adjustment items yet': {
    id: 'Belum ada item penyesuaian',
    en: 'No adjustment items yet',
  },
  '{count} added': {
    id: '{count} ditambahkan',
    en: '{count} added',
  },
  '{count} reduced': {
    id: '{count} dikurangi',
    en: '{count} reduced',
  },
  'Choose the item, adjustment type, and reason.': {
    id: 'Pilih item, jenis penyesuaian, dan alasan.',
    en: 'Choose the item, adjustment type, and reason.',
  },
  'Search by name or SKU.': {
    id: 'Cari berdasarkan nama atau SKU.',
    en: 'Search by name or SKU.',
  },
  'Choose a type': {
    id: 'Pilih jenis',
    en: 'Choose a type',
  },
  'Choose an adjustment type.': {
    id: 'Pilih jenis penyesuaian.',
    en: 'Choose an adjustment type.',
  },
  'Choose a reason': {
    id: 'Pilih alasan',
    en: 'Choose a reason',
  },
  'Only the built-in reasons are available right now.': {
    id: 'Saat ini hanya alasan bawaan yang tersedia.',
    en: 'Only the built-in reasons are available right now.',
  },
  '+ Add reason "{name}"': {
    id: '+ Tambah alasan "{name}"',
    en: '+ Add reason "{name}"',
  },
  'Adjustment details': {
    id: 'Rincian penyesuaian',
    en: 'Adjustment details',
  },
  'Quantity added': {
    id: 'Jumlah ditambahkan',
    en: 'Quantity added',
  },
  'Quantity reduced': {
    id: 'Jumlah dikurangi',
    en: 'Quantity reduced',
  },
  'Before the adjustment': {
    id: 'Sebelum penyesuaian',
    en: 'Before the adjustment',
  },
  'Reduce at most {quantity}': {
    id: 'Kurangi maksimal {quantity}',
    en: 'Reduce at most {quantity}',
  },
  'Short {quantity}': {
    id: 'Kurang {quantity}',
    en: 'Short {quantity}',
  },
  'Found again': {
    id: 'Ketemu lagi',
    en: 'Found again',
  },
  'Returned goods': {
    id: 'Barang kembali',
    en: 'Returned goods',
  },
  'Document deleted.': { id: 'Dokumen dihapus.', en: 'Document deleted.' },
  Delete: { id: 'Hapus', en: 'Delete' },
  Edit: { id: 'Ubah', en: 'Edit' },
  Confirm: { id: 'Konfirmasi', en: 'Confirm' },
  'Changes saved. Stock has not changed.': {
    id: 'Perubahan tersimpan. Stok belum berubah.',
    en: 'Changes saved. Stock has not changed.',
  },
  'Cost price available. Stock has not changed.': {
    id: 'Harga modal tersedia. Stok belum berubah.',
    en: 'Cost price available. Stock has not changed.',
  },
  'Check the stock before confirming.': {
    id: 'Periksa stok sebelum konfirmasi.',
    en: 'Check the stock before confirming.',
  },
  'A user with the stock adjustment permission can confirm this document.': {
    id: 'Dokumen dapat dikonfirmasi oleh pengguna dengan izin penyesuaian stok.',
    en: 'A user with the stock adjustment permission can confirm this document.',
  },
  'Cost price of {name} is not available yet.': {
    id: 'Harga modal belum tersedia untuk {name}.',
    en: 'Cost price of {name} is not available yet.',
  },
  'Stock before': { id: 'Stok sebelum', en: 'Stock before' },
  'Net adjustment value': { id: 'Nilai bersih penyesuaian', en: 'Net adjustment value' },
  'Delete document {number}?': { id: 'Hapus dokumen {number}?', en: 'Delete document {number}?' },
  'All items are removed. Stock does not change.': {
    id: 'Semua item akan dihapus. Stok tidak berubah.',
    en: 'All items are removed. Stock does not change.',
  },
  'Delete document': { id: 'Hapus dokumen', en: 'Delete document' },
  'Changes saved.': { id: 'Perubahan tersimpan.', en: 'Changes saved.' },
  'Adjustment detail': { id: 'Detail penyesuaian', en: 'Adjustment detail' },
  'Business reason': { id: 'Alasan bisnis', en: 'Business reason' },
  'This adjustment changed since you last saw it.': {
    id: 'Penyesuaian ini berubah sejak terakhir Anda lihat.',
    en: 'This adjustment changed since you last saw it.',
  },
  'The document and its review do not match.': {
    id: 'Dokumen dan hasil tinjauannya tidak cocok.',
    en: 'The document and its review do not match.',
  },
  'Could not refresh this adjustment.': {
    id: 'Penyesuaian ini belum dapat dimuat ulang.',
    en: 'Could not refresh this adjustment.',
  },
  'Recorded by {name} at {time}': {
    id: 'Dicatat oleh {name} pukul {time}',
    en: 'Recorded by {name} at {time}',
  },
  'Recorded at {time}': { id: 'Dicatat pukul {time}', en: 'Recorded at {time}' },
  '{count} items remaining': { id: '{count} item tersisa', en: '{count} items remaining' },
  '{count} checked': { id: '{count} diperiksa', en: '{count} checked' },
  'Tick if the quantity is not recorded yet.': {
    id: 'Centang jika jumlah belum tercatat.',
    en: 'Tick if the quantity is not recorded yet.',
  },
  'Tick if the quantity is not recorded yet. If it is, change the quantity or remove the item.': {
    id: 'Centang jika jumlah belum tercatat. Jika sudah, ubah jumlah atau hapus item.',
    en: 'Tick if the quantity is not recorded yet. If it is, change the quantity or remove the item.',
  },
  'Actions for {name}': { id: 'Aksi untuk {name}', en: 'Actions for {name}' },
  'Already posted': { id: 'Sudah diposting', en: 'Already posted' },
  'Edit adjustment': { id: 'Ubah penyesuaian', en: 'Edit adjustment' },
  Reload: { id: 'Muat ulang', en: 'Reload' },
  'Save to update the document.': {
    id: 'Simpan untuk memperbarui dokumen.',
    en: 'Save to update the document.',
  },
  'Stock changes only after the posting is confirmed.': {
    id: 'Stok hanya berubah setelah konfirmasi posting.',
    en: 'Stock changes only after the posting is confirmed.',
  },
  'Discard changes?': { id: 'Batalkan perubahan?', en: 'Discard changes?' },
  'The last saved content stays. Stock does not change.': {
    id: 'Isi terakhir yang disimpan tetap berlaku. Stok tidak berubah.',
    en: 'The last saved content stays. Stock does not change.',
  },
  'Discard changes': { id: 'Batalkan perubahan', en: 'Discard changes' },
  'Keep editing': { id: 'Lanjut ubah', en: 'Keep editing' },
  'Note: {note}': { id: 'Catatan: {note}', en: 'Note: {note}' },
  'Adjustment date': { id: 'Tanggal penyesuaian', en: 'Adjustment date' },
  'Ending stock': { id: 'Stok akhir', en: 'Ending stock' },
  Check: { id: 'Pemeriksaan', en: 'Check' },
  'Keep at least one item. To delete the document, go back and choose Delete.': {
    id: 'Sisakan minimal satu item. Untuk menghapus dokumen, kembali ke detail dan pilih Hapus.',
    en: 'Keep at least one item. To delete the document, go back and choose Delete.',
  },
  'Remove {name} from the list?': {
    id: 'Hapus {name} dari daftar?',
    en: 'Remove {name} from the list?',
  },
  'The change applies when the document is saved.': {
    id: 'Perubahan berlaku saat dokumen disimpan.',
    en: 'The change applies when the document is saved.',
  },
  'Review adjustment': { id: 'Tinjau penyesuaian', en: 'Review adjustment' },
  'Stock of {name} changed from {from} to {to}.': {
    id: 'Stok {name} berubah dari {from} ke {to}.',
    en: 'Stock of {name} changed from {from} to {to}.',
  },
  'Remove the item from the adjustment?': {
    id: 'Hapus item dari penyesuaian?',
    en: 'Remove the item from the adjustment?',
  },
  'The addition of {quantity} for {name} is removed from {number}. Stock does not change.': {
    id: 'Penambahan {quantity} untuk {name} akan dihapus dari {number}. Stok tidak berubah.',
    en: 'The addition of {quantity} for {name} is removed from {number}. Stock does not change.',
  },
  'The reduction of {quantity} for {name} is removed from {number}. Stock does not change.': {
    id: 'Pengurangan {quantity} untuk {name} akan dihapus dari {number}. Stok tidak berubah.',
    en: 'The reduction of {quantity} for {name} is removed from {number}. Stock does not change.',
  },
  'Review the adjustment again': {
    id: 'Tinjau ulang penyesuaian',
    en: 'Review the adjustment again',
  },
  Continue: { id: 'Lanjutkan', en: 'Continue' },
  'Reload and check the latest result before confirming.': {
    id: 'Muat ulang dan periksa hasil terbaru sebelum konfirmasi.',
    en: 'Reload and check the latest result before confirming.',
  },
  '{name} is no longer tracked.': {
    id: '{name} tidak lagi dilacak.',
    en: '{name} is no longer tracked.',
  },
  'Remove this item before continuing.': {
    id: 'Hapus item ini sebelum melanjutkan.',
    en: 'Remove this item before continuing.',
  },
  'Not enough stock of {name}.': {
    id: 'Stok {name} tidak cukup.',
    en: 'Not enough stock of {name}.',
  },
  'Change the quantity or remove the item before continuing.': {
    id: 'Ubah jumlah atau hapus item sebelum melanjutkan.',
    en: 'Change the quantity or remove the item before continuing.',
  },
  'Check the quantities before posting.': {
    id: 'Periksa jumlah sebelum posting.',
    en: 'Check the quantities before posting.',
  },
  'No stock has changed yet.': { id: 'Belum ada perubahan stok.', en: 'No stock has changed yet.' },
  Checked: { id: 'Diperiksa', en: 'Checked' },
  'Needs a check': { id: 'Perlu diperiksa', en: 'Needs a check' },
  '{count} need a check': { id: '{count} perlu diperiksa', en: '{count} need a check' },
  'Check items': { id: 'Periksa item', en: 'Check items' },
  'Check again': { id: 'Tinjau ulang', en: 'Check again' },
  'Post this adjustment?': { id: 'Posting penyesuaian ini?', en: 'Post this adjustment?' },
  'Stock changes for every item. A posted document cannot be changed.': {
    id: 'Stok akan berubah untuk semua item. Dokumen yang sudah diposting tidak dapat diubah.',
    en: 'Stock changes for every item. A posted document cannot be changed.',
  },
  'Confirm posting': { id: 'Konfirmasi posting', en: 'Confirm posting' },
  'Checked: {name}': { id: 'Diperiksa: {name}', en: 'Checked: {name}' },
  'Source document': { id: 'Dokumen sumber', en: 'Source document' },
  'Recorded quantity': { id: 'Jumlah tercatat', en: 'Recorded quantity' },
  'Variance {quantity}': { id: 'Selisih {quantity}', en: 'Variance {quantity}' },
  'Check adjustment items': { id: 'Periksa item penyesuaian', en: 'Check adjustment items' },
  '{checked} of {count} items checked': {
    id: '{checked} dari {count} item diperiksa',
    en: '{checked} of {count} items checked',
  },
  'Save check': { id: 'Simpan pemeriksaan', en: 'Save check' },
  'Tick if the adjustment is not yet included in the source document.': {
    id: 'Centang jika penyesuaian belum termasuk dalam dokumen sumber.',
    en: 'Tick if the adjustment is not yet included in the source document.',
  },
  '{count} remaining': { id: '{count} tersisa', en: '{count} remaining' },
  'Change quantity': { id: 'Ubah jumlah', en: 'Change quantity' },
  'Change adjustment quantity': { id: 'Ubah jumlah penyesuaian', en: 'Change adjustment quantity' },
  'Previously {quantity}': { id: 'Sebelumnya {quantity}', en: 'Previously {quantity}' },
  'Ready to confirm': { id: 'Siap dikonfirmasi', en: 'Ready to confirm' },
  'This action is not available for this document.': {
    id: 'Tindakan ini tidak tersedia untuk dokumen ini.',
    en: 'This action is not available for this document.',
  },
  'The reason does not fit this adjustment type.': {
    id: 'Alasan tidak sesuai dengan jenis penyesuaian.',
    en: 'The reason does not fit this adjustment type.',
  },
  'Choose an available reason.': {
    id: 'Pilih alasan yang tersedia.',
    en: 'Choose an available reason.',
  },
  'This reason is no longer active. Choose another reason.': {
    id: 'Alasan ini tidak aktif lagi. Pilih alasan lain.',
    en: 'This reason is no longer active. Choose another reason.',
  },
  'This reason name is already used.': {
    id: 'Nama alasan ini sudah dipakai.',
    en: 'This reason name is already used.',
  },
  'This reason does not exist.': {
    id: 'Alasan ini tidak ditemukan.',
    en: 'This reason does not exist.',
  },
  'Stock changed since the review. Review it again.': {
    id: 'Stok berubah sejak ditinjau. Tinjau ulang.',
    en: 'Stock changed since the review. Review it again.',
  },
  'Some added items have no cost price yet.': {
    id: 'Sebagian item yang ditambah belum memiliki harga modal.',
    en: 'Some added items have no cost price yet.',
  },
  'Check the items that may already be counted.': {
    id: 'Periksa item yang mungkin sudah tercatat.',
    en: 'Check the items that may already be counted.',
  },
  'An adjustment cannot take stock below zero.': {
    id: 'Penyesuaian tidak boleh membuat stok di bawah nol.',
    en: 'An adjustment cannot take stock below zero.',
  },
  'This document was changed by someone else.': {
    id: 'Dokumen ini sudah diubah pengguna lain.',
    en: 'This document was changed by someone else.',
  },
  'This request was already sent with different content. Try again.': {
    id: 'Permintaan ini sudah terkirim dengan isi berbeda. Coba lagi.',
    en: 'This request was already sent with different content. Try again.',
  },
  'Item list': {
    id: 'Daftar item',
    en: 'Item list',
  },
  'Item list ({count})': {
    id: 'Daftar item ({count})',
    en: 'Item list ({count})',
  },
  'Total of filled rows': {
    id: 'Total baris terisi',
    en: 'Total of filled rows',
  },
};
