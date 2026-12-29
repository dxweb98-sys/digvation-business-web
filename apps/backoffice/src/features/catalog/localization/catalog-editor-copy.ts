/** Item editor and item detail copy. Placeholders such as {count} are replaced by the caller. */
export const catalogEditorCopy: Record<string, { id: string; en: string }> = {
  'Location pricing availability could not be checked.': {
    id: 'Ketersediaan harga lokasi tidak dapat diperiksa.',
    en: 'Location pricing availability could not be checked.',
  },
  'Existing location prices could not be checked.': {
    id: 'Harga lokasi yang ada tidak dapat diperiksa.',
    en: 'Existing location prices could not be checked.',
  },
  'Existing location prices still apply until reconciled. Changing the general price may not change the selling price.':
    {
      id: 'Harga lokasi yang ada tetap berlaku sampai direkonsiliasi. Mengubah harga umum mungkin tidak mengubah harga jual.',
      en: 'Existing location prices still apply until reconciled. Changing the general price may not change the selling price.',
    },
  'Location prices': { id: 'Harga lokasi', en: 'Location prices' },
  'Locations use the general price unless a location price is set.': {
    id: 'Lokasi memakai harga umum kecuali harga lokasi diatur.',
    en: 'Locations use the general price unless a location price is set.',
  },
  'Set location price': { id: 'Atur harga lokasi', en: 'Set location price' },
  // Item information and status
  'Item information': { id: 'Informasi item', en: 'Item information' },
  'Item settings': { id: 'Pengaturan item', en: 'Item settings' },
  'Item details': { id: 'Detail item', en: 'Item details' },
  'For example: Haircut': { id: 'Contoh: Potong rambut', en: 'For example: Haircut' },
  'Select category': { id: 'Pilih kategori', en: 'Select category' },
  'For example: PRD-001': { id: 'Contoh: PRD-001', en: 'For example: PRD-001' },
  'For example: Shampoo 250 ml': { id: 'Contoh: Sampo 250 ml', en: 'For example: Shampoo 250 ml' },
  'Leave empty for an automatic code.': {
    id: 'Kosongkan untuk otomatis.',
    en: 'Leave empty for an automatic code.',
  },
  Locked: { id: 'Terkunci', en: 'Locked' },
  'Not shown at checkout.': {
    id: 'Draf dan Nonaktif tidak tampil di kasir.',
    en: 'Not shown at checkout.',
  },
  'Shown at checkout.': { id: 'Tampil di kasir.', en: 'Shown at checkout.' },
  'Shown at checkout and usable as a service material.': {
    id: 'Tampil di kasir dan bisa dipakai sebagai bahan jasa.',
    en: 'Shown at checkout and usable as a service material.',
  },
  'Used as a service material, not shown at checkout.': {
    id: 'Dipakai sebagai bahan jasa, tidak tampil di kasir.',
    en: 'Used as a service material, not shown at checkout.',
  },
  'Item photo': { id: 'Foto item', en: 'Item photo' },
  'Add item photo': { id: 'Tambah foto item', en: 'Add item photo' },
  'Replace item photo': { id: 'Ganti foto item', en: 'Replace item photo' },
  'Add photo': { id: 'Tambah foto', en: 'Add photo' },
  'JPG, PNG, or WebP': { id: 'JPG, PNG, atau WebP', en: 'JPG, PNG, or WebP' },

  // Additional information
  'Other settings': { id: 'Pengaturan lain', en: 'Other settings' },
  'Turn off if it is only used as a service material.': {
    id: 'Matikan jika hanya dipakai sebagai bahan jasa.',
    en: 'Turn off if it is only used as a service material.',
  },
  'Additional information': { id: 'Informasi tambahan', en: 'Additional information' },
  'Product (service material)': { id: 'Produk (bahan jasa)', en: 'Product (service material)' },
  'Product sales are not active; this product is not shown at checkout.': {
    id: 'Penjualan produk tidak aktif; produk ini tidak ditampilkan di kasir.',
    en: 'Product sales are not active; this product is not shown at checkout.',
  },
  'Service duration': { id: 'Durasi jasa', en: 'Service duration' },
  'Service duration (minutes)': { id: 'Durasi jasa (menit)', en: 'Service duration (minutes)' },
  'Duration must be a positive whole number.': {
    id: 'Durasi harus berupa angka bulat positif.',
    en: 'Duration must be a positive whole number.',
  },
  Duration: { id: 'Durasi', en: 'Duration' },
  '{minutes} minutes': { id: '{minutes} menit', en: '{minutes} minutes' },
  'Add-on items at sale': { id: 'Item tambahan saat transaksi', en: 'Add-on items at sale' },
  'Require an add-on item at sale': {
    id: 'Wajib pilih item tambahan',
    en: 'Require an add-on item at sale',
  },
  'Add-on item required': { id: 'Wajib memakai item tambahan', en: 'Add-on item required' },
  'The cashier must choose at least one add-on item before the service can be added to the cart. When unchecked, add-on items stay optional.':
    {
      id: 'Kasir harus memilih item tambahan sebelum item masuk keranjang.',
      en: 'The cashier must choose at least one add-on item before the service can be added to the cart. When unchecked, add-on items stay optional.',
    },
  'The cashier must choose at least one add-on item before the product can be added to the cart. When unchecked, add-on items stay optional.':
    {
      id: 'Kasir harus memilih item tambahan sebelum item masuk keranjang.',
      en: 'The cashier must choose at least one add-on item before the product can be added to the cart. When unchecked, add-on items stay optional.',
    },
  Usage: { id: 'Cara pakai', en: 'Usage' },
  'Sold at checkout': { id: 'Dijual di kasir', en: 'Sold at checkout' },
  'Product sales are not active; the product is used only as a service material.': {
    id: 'Penjualan produk tidak aktif; produk hanya dipakai sebagai bahan jasa.',
    en: 'Product sales are not active; the product is used only as a service material.',
  },
  'Item description': { id: 'Deskripsi item', en: 'Item description' },
  'Item description (optional)': {
    id: 'Deskripsi item (opsional)',
    en: 'Item description (optional)',
  },
  'No description has been added for this item.': {
    id: 'Belum ada deskripsi untuk item ini.',
    en: 'No description has been added for this item.',
  },

  // Loyalty
  'Member loyalty points': { id: 'Poin loyalitas member', en: 'Member loyalty points' },
  'Loading point rules...': { id: 'Memuat aturan poin...', en: 'Loading point rules...' },
  'Follows the business setting: no points.': {
    id: 'Mengikuti pengaturan bisnis: tidak dapat poin.',
    en: 'Follows the business setting: no points.',
  },
  'Follows the business setting: {points} points per unit.': {
    id: 'Mengikuti pengaturan bisnis: {points} poin per unit.',
    en: 'Follows the business setting: {points} points per unit.',
  },
  'Uses a specific rule for this item.': {
    id: 'Memakai aturan khusus untuk item ini.',
    en: 'Uses a specific rule for this item.',
  },
  'Point earning': { id: 'Perolehan poin', en: 'Point earning' },
  'View only.': { id: 'Hanya dapat dilihat.', en: 'View only.' },
  'This item does not give member points.': {
    id: 'Item ini tidak memberikan poin member.',
    en: 'This item does not give member points.',
  },
  'Uses a specific point rule for this item.': {
    id: 'Memakai aturan poin khusus untuk item ini.',
    en: 'Uses a specific point rule for this item.',
  },
  'Follows the business point setting.': {
    id: 'Mengikuti pengaturan poin bisnis.',
    en: 'Follows the business point setting.',
  },

  // Selling model and pricing
  'How the item is sold': { id: 'Cara item dijual', en: 'How the item is sold' },
  'Choose how the item is sold': {
    id: 'Pilih cara item dijual',
    en: 'Choose how the item is sold',
  },
  'Sold without variants': { id: 'Dijual tanpa varian', en: 'Sold without variants' },
  'The item is sold at its base price.': {
    id: 'Item dijual dengan harga dasar.',
    en: 'The item is sold at its base price.',
  },
  'Variant required': { id: 'Wajib pilih varian', en: 'Variant required' },
  'The cashier must choose a variant. The item is not sold without a variant.': {
    id: 'Kasir wajib memilih varian. Item tidak dijual tanpa varian.',
    en: 'The cashier must choose a variant. The item is not sold without a variant.',
  },
  'Variants optional': { id: 'Bisa tanpa varian', en: 'Variants optional' },
  'The item is sold at its base price; variants are extra options.': {
    id: 'Item dijual dengan harga dasar; varian menjadi pilihan tambahan.',
    en: 'The item is sold at its base price; variants are extra options.',
  },
  'Pricing & variants': { id: 'Harga & varian', en: 'Pricing & variants' },
  Primary: { id: 'Utama', en: 'Primary' },
  'Base price': { id: 'Harga dasar', en: 'Base price' },
  'Optional variants': { id: 'Boleh tanpa varian', en: 'Optional variants' },
  'Required variants': { id: 'Wajib pilih varian', en: 'Required variants' },
  'The item can be sold directly at the base price. Variants are an extra choice.': {
    id: 'Item bisa dijual langsung dengan harga dasar. Varian hanya pilihan tambahan.',
    en: 'The item can be sold directly at the base price. Variants are an extra choice.',
  },
  'The cashier must choose a variant. The price is set per variant.': {
    id: 'Kasir harus memilih varian. Harga ditentukan per varian.',
    en: 'The cashier must choose a variant. The price is set per variant.',
  },
  'How it is sold': { id: 'Cara menjual', en: 'How it is sold' },
  'Sold directly, variant required, or both.': {
    id: 'Dijual langsung, wajib pilih varian, atau keduanya.',
    en: 'Sold directly, variant required, or both.',
  },
  'Without variants': { id: 'Tanpa varian', en: 'Without variants' },
  'Price of the item without choosing a variant.': {
    id: 'Harga jual item tanpa memilih varian.',
    en: 'Price of the item without choosing a variant.',
  },
  'Set all prices': { id: 'Atur harga semua', en: 'Set all prices' },
  'Final price of each variant. An empty SKU is generated.': {
    id: 'Harga akhir tiap varian. SKU kosong dibuat otomatis.',
    en: 'Final price of each variant. An empty SKU is generated.',
  },
  'Price without variant': { id: 'Harga tanpa varian', en: 'Price without variant' },
  'The item can be sold without choosing a variant. Variants are extra options.': {
    id: 'Item dapat dijual tanpa memilih varian. Varian menjadi pilihan tambahan.',
    en: 'The item can be sold without choosing a variant. Variants are extra options.',
  },
  'For example: 100000': { id: 'Contoh: 100000', en: 'For example: 100000' },
  'Loading the current price...': {
    id: 'Memuat harga saat ini...',
    en: 'Loading the current price...',
  },
  'Price is set per variant': { id: 'Harga ditentukan per varian', en: 'Price is set per variant' },
  'Base price {amount} stays saved but is not used while this mode is active.': {
    id: 'Harga dasar {amount} tetap tersimpan, tetapi tidak dipakai selama mode ini aktif.',
    en: 'Base price {amount} stays saved but is not used while this mode is active.',
  },
  'Price must be greater than zero.': {
    id: 'Harga harus lebih dari nol.',
    en: 'Price must be greater than zero.',
  },
  'Enter the price without a variant.': {
    id: 'Isi harga tanpa varian.',
    en: 'Enter the price without a variant.',
  },
  'Set a current base price before scheduling a future price.': {
    id: 'Tetapkan harga dasar yang berlaku sekarang sebelum menjadwalkan harga mendatang.',
    en: 'Set a current base price before scheduling a future price.',
  },
  'No price yet': { id: 'Belum ada harga', en: 'No price yet' },
  'Change price': { id: 'Ubah harga', en: 'Change price' },
  'Set price': { id: 'Atur harga', en: 'Set price' },

  // Variants
  variant: { id: 'varian', en: 'variant' },
  'New variant': { id: 'Varian baru', en: 'New variant' },
  Variants: { id: 'Varian', en: 'Variants' },
  'Item variants': { id: 'Varian item', en: 'Item variants' },
  'Variant & SKU': { id: 'Varian & SKU', en: 'Variant & SKU' },
  'Without variant': { id: 'Tanpa varian', en: 'Without variant' },
  'Loading variants...': { id: 'Memuat varian...', en: 'Loading variants...' },
  '{count} inactive variants are not shown in this editor.': {
    id: '{count} varian nonaktif tidak ditampilkan di editor ini.',
    en: '{count} inactive variants are not shown in this editor.',
  },
  'Use the base price': { id: 'Pakai harga dasar', en: 'Use the base price' },
  'No required variants yet.': {
    id: 'Varian wajib belum ditambahkan.',
    en: 'No required variants yet.',
  },
  'No extra variants yet.': { id: 'Belum ada varian tambahan.', en: 'No extra variants yet.' },
  'Add at least one variant with a final price.': {
    id: 'Tambahkan minimal satu varian dengan harga final.',
    en: 'Add at least one variant with a final price.',
  },
  'The item can still be sold at its base price without a variant.': {
    id: 'Item tetap dapat dijual dengan harga dasar tanpa varian.',
    en: 'The item can still be sold at its base price without a variant.',
  },
  'Set all prices at once': { id: 'Atur semua harga sekaligus', en: 'Set all prices at once' },
  'Enter once, then adjust each variant if needed.': {
    id: 'Isi sekali, lalu ubah per varian bila perlu.',
    en: 'Enter once, then adjust each variant if needed.',
  },
  'Price for all variants': { id: 'Harga untuk semua varian', en: 'Price for all variants' },
  'Apply to {count} variants': {
    id: 'Terapkan ke {count} varian',
    en: 'Apply to {count} variants',
  },
  'Final price': { id: 'Harga akhir', en: 'Final price' },
  Actions: { id: 'Aksi', en: 'Actions' },
  'For example: Large': { id: 'Contoh: Besar', en: 'For example: Large' },
  Automatic: { id: 'Otomatis', en: 'Automatic' },
  'The price is shown once the item is active.': {
    id: 'Harga tampil setelah item aktif.',
    en: 'The price is shown once the item is active.',
  },
  'No variant price yet': { id: 'Belum ada harga varian', en: 'No variant price yet' },
  Unchanged: { id: 'Tidak berubah', en: 'Unchanged' },
  Current: { id: 'Saat ini', en: 'Current' },
  Remove: { id: 'Hapus', en: 'Remove' },
  '{count} active variants with a final price.': {
    id: '{count} varian aktif dengan harga final.',
    en: '{count} active variants with a final price.',
  },
  '{missing} of {count} variants have no price yet.': {
    id: '{missing} dari {count} varian belum memiliki harga.',
    en: '{missing} of {count} variants have no price yet.',
  },
  '{count} variants.': { id: '{count} varian.', en: '{count} variants.' },
  'All variants priced': { id: 'Semua varian berharga', en: 'All variants priced' },
  'Enter the variant name.': { id: 'Isi nama varian.', en: 'Enter the variant name.' },
  'Enter the variant SKU.': { id: 'Isi SKU varian.', en: 'Enter the variant SKU.' },
  'Use letters, numbers, periods, underscores, or hyphens.': {
    id: 'Gunakan huruf, angka, titik, garis bawah, atau tanda hubung.',
    en: 'Use letters, numbers, periods, underscores, or hyphens.',
  },
  'Enter the variant price.': { id: 'Isi harga varian.', en: 'Enter the variant price.' },
  'Price must be greater than zero, with up to 4 decimal places.': {
    id: 'Harga harus lebih dari nol, maksimal 4 angka desimal.',
    en: 'Price must be greater than zero, with up to 4 decimal places.',
  },
  'This item has no variants yet.': {
    id: 'Item ini belum memakai varian.',
    en: 'This item has no variants yet.',
  },
  'This item has no variants.': {
    id: 'Item ini tidak memiliki varian.',
    en: 'This item has no variants.',
  },
  '{count} active variants have no price and cannot be sold.': {
    id: '{count} varian aktif belum memiliki harga dan tidak bisa dijual.',
    en: '{count} active variants have no price and cannot be sold.',
  },
  'Set their prices in Edit item → Pricing & variants.': {
    id: 'Atur harganya lewat Ubah item → harga & varian.',
    en: 'Set their prices in Edit item → Pricing & variants.',
  },
  'Activate variant': { id: 'Aktifkan varian', en: 'Activate variant' },
  'Deactivate variant': { id: 'Nonaktifkan varian', en: 'Deactivate variant' },
  'Activate variant?': { id: 'Aktifkan varian?', en: 'Activate variant?' },
  'Deactivate variant?': { id: 'Nonaktifkan varian?', en: 'Deactivate variant?' },
  'The variant is not available for new sales until it is activated again.': {
    id: 'Varian tidak tersedia untuk penjualan baru sampai diaktifkan kembali.',
    en: 'The variant is not available for new sales until it is activated again.',
  },
  'The variant becomes available for new sales again.': {
    id: 'Varian tersedia kembali untuk penjualan baru.',
    en: 'The variant becomes available for new sales again.',
  },
  Activate: { id: 'Aktifkan', en: 'Activate' },
  'Variant updated.': { id: 'Varian diperbarui.', en: 'Variant updated.' },
  'The variant could not be updated.': {
    id: 'Varian tidak dapat diperbarui.',
    en: 'The variant could not be updated.',
  },
  'Price history': { id: 'Riwayat harga', en: 'Price history' },
  'The latest price changes are shown first.': {
    id: 'Perubahan harga terbaru ditampilkan lebih dulu.',
    en: 'The latest price changes are shown first.',
  },
  'Show less': { id: 'Tampilkan lebih sedikit', en: 'Show less' },
  'Show all history': { id: 'Tampilkan semua riwayat', en: 'Show all history' },

  // Service materials
  'Service materials': { id: 'Bahan layanan', en: 'Service materials' },
  Material: { id: 'Bahan', en: 'Material' },
  Used: { id: 'Dipakai', en: 'Used' },
  'Applies to': { id: 'Berlaku untuk', en: 'Applies to' },
  'All variants': { id: 'Semua varian', en: 'All variants' },
  materials: { id: 'bahan', en: 'materials' },
  Materials: { id: 'Bahan', en: 'Materials' },
  'Primary materials': { id: 'Bahan utama', en: 'Primary materials' },
  'Custom materials': { id: 'Bahan khusus', en: 'Custom materials' },
  'Products used when this service is sold. Materials are not shown as separate lines at checkout.':
    {
      id: 'Produk yang dipakai saat layanan ini dijual. Bahan tidak tampil sebagai baris terpisah di kasir.',
      en: 'Products used when this service is sold. Materials are not shown as separate lines at checkout.',
    },
  'Loading materials...': { id: 'Memuat bahan...', en: 'Loading materials...' },
  'No materials yet.': { id: 'Belum ada bahan.', en: 'No materials yet.' },
  'Add material': { id: 'Tambah bahan', en: 'Add material' },
  'Remove material': { id: 'Hapus bahan', en: 'Remove material' },
  'Per variant': { id: 'Per varian', en: 'Per variant' },
  'Use primary materials': { id: 'Pakai bahan utama', en: 'Use primary materials' },
  'Customize for this variant': {
    id: 'Atur khusus untuk varian ini',
    en: 'Customize for this variant',
  },
  'Custom materials replace all primary materials for this variant.': {
    id: 'Bahan khusus menggantikan seluruh bahan utama untuk varian ini.',
    en: 'Custom materials replace all primary materials for this variant.',
  },
  'This variant uses the primary materials.': {
    id: 'Varian ini memakai bahan utama.',
    en: 'This variant uses the primary materials.',
  },
  Sales: { id: 'Penjualan', en: 'Sales' },
  'Price range': { id: 'Rentang harga', en: 'Price range' },
  'Varies by variant · {count} active variants': {
    id: 'Beda tiap varian · {count} varian aktif',
    en: 'Varies by variant · {count} active variants',
  },
  'Activate item': { id: 'Aktifkan item', en: 'Activate item' },
  'Item activated.': { id: 'Item diaktifkan.', en: 'Item activated.' },
  'The item could not be activated.': {
    id: 'Item tidak dapat diaktifkan.',
    en: 'The item could not be activated.',
  },
  'Add-on item': { id: 'Item tambahan', en: 'Add-on item' },
  'Latest price changes': { id: 'Perubahan harga terakhir', en: 'Latest price changes' },
  Change: { id: 'Perubahan', en: 'Change' },
  'Old price': { id: 'Harga lama', en: 'Old price' },
  'Initial price': { id: 'Harga awal', en: 'Initial price' },
  Stock: { id: 'Stok', en: 'Stock' },
  'Variant details': { id: 'Detail varian', en: 'Variant details' },
  'Service material only': { id: 'Hanya bahan layanan', en: 'Service material only' },
  'Material product': { id: 'Produk bahan', en: 'Material product' },
  'Choose a variant': { id: 'Pilih varian', en: 'Choose a variant' },
  'Product without variant': { id: 'Produk tanpa varian', en: 'Product without variant' },
  'Add the material price to the service price': {
    id: 'Tambahkan harga bahan ke harga layanan',
    en: 'Add the material price to the service price',
  },
  'The material is included in the service price.': {
    id: 'Bahan sudah termasuk dalam harga layanan.',
    en: 'The material is included in the service price.',
  },
  'Price source': { id: 'Sumber harga', en: 'Price source' },
  'Follow the product price': { id: 'Ikuti harga produk', en: 'Follow the product price' },
  'Custom price': { id: 'Harga khusus', en: 'Custom price' },
  'Custom price per unit': { id: 'Harga khusus per unit', en: 'Custom price per unit' },
  'Current product price': { id: 'Harga produk saat ini', en: 'Current product price' },
  Contribution: { id: 'Kontribusi', en: 'Contribution' },
  'Choose a product.': { id: 'Pilih produk.', en: 'Choose a product.' },
  'Choose a product variant.': { id: 'Pilih varian produk.', en: 'Choose a product variant.' },
  'Quantity must be greater than zero, with up to 4 decimal places.': {
    id: 'Jumlah harus lebih dari nol, maksimal 4 angka desimal.',
    en: 'Quantity must be greater than zero, with up to 4 decimal places.',
  },
  'Enter the custom price per unit.': {
    id: 'Isi harga khusus per unit.',
    en: 'Enter the custom price per unit.',
  },
  'The same product and variant is already in these materials.': {
    id: 'Produk dan varian yang sama sudah ada di bahan ini.',
    en: 'The same product and variant is already in these materials.',
  },
  'Current configured materials and their pricing.': {
    id: 'Bahan layanan dan pengaturan harganya saat ini.',
    en: 'Current configured materials and their pricing.',
  },
  'Included in service price': { id: 'Termasuk harga jasa', en: 'Included in service price' },
  'Unit unavailable': { id: 'Satuan tidak tersedia', en: 'Unit unavailable' },
  'Base unit': { id: 'Satuan dasar', en: 'Base unit' },
  'Price unavailable': { id: 'Harga tidak tersedia', en: 'Price unavailable' },
  'Material contribution': { id: 'Kontribusi harga bahan', en: 'Material contribution' },
  'Configured selling price': { id: 'Harga jual terkonfigurasi', en: 'Configured selling price' },
  'General prices': { id: 'Harga umum', en: 'General prices' },
  'General base price; configured materials and location prices are shown below.': {
    id: 'Harga dasar umum; bahan dan harga lokasi terkonfigurasi ditampilkan di bawah.',
    en: 'General base price; configured materials and location prices are shown below.',
  },
  'General price': { id: 'Harga umum', en: 'General price' },
  'Location price': { id: 'Harga lokasi', en: 'Location price' },
  'Variant price': { id: 'Harga varian', en: 'Variant price' },
  'Item price': { id: 'Harga item', en: 'Item price' },
  'Current setup. Recorded on every sale of this service; not shown to the customer and does not add to the price.':
    {
      id: 'Pengaturan saat ini. Dicatat di setiap penjualan layanan ini, tidak tampil ke pelanggan, dan tidak menambah harga.',
      en: 'Current setup. Recorded on every sale of this service; not shown to the customer and does not add to the price.',
    },
  'Loading service materials…': { id: 'Memuat bahan layanan…', en: 'Loading service materials…' },
  'Service materials could not be loaded.': {
    id: 'Bahan layanan tidak dapat dimuat.',
    en: 'Service materials could not be loaded.',
  },
  'No service materials yet. Add them in Edit item when this service uses specific products every time.':
    {
      id: 'Belum ada bahan layanan. Tambahkan lewat Ubah item bila layanan ini selalu memakai produk tertentu.',
      en: 'No service materials yet. Add them in Edit item when this service uses specific products every time.',
    },
  'No primary materials.': { id: 'Tidak ada bahan utama.', en: 'No primary materials.' },
  'No primary materials; only some variants use materials.': {
    id: 'Tidak ada bahan utama; hanya varian tertentu yang memakai bahan.',
    en: 'No primary materials; only some variants use materials.',
  },
  'Other variants use the primary materials': {
    id: 'Varian lain memakai bahan utama',
    en: 'Other variants use the primary materials',
  },

  // Save results
  'Item added.': { id: 'Item ditambahkan.', en: 'Item added.' },
  'Item updated.': { id: 'Item diperbarui.', en: 'Item updated.' },
  'Service saved, but its materials were not updated.': {
    id: 'Jasa tersimpan, tetapi bahannya belum diperbarui.',
    en: 'Service saved, but its materials were not updated.',
  },
  'Item saved, but its point rule was not updated.': {
    id: 'Item tersimpan, tetapi aturan poinnya belum diperbarui.',
    en: 'Item saved, but its point rule was not updated.',
  },
  'Item saved, but its initial settings are incomplete.': {
    id: 'Item tersimpan, tetapi pengaturan awalnya belum lengkap.',
    en: 'Item saved, but its initial settings are incomplete.',
  },
  'Item saved, but its price, image, or related settings were not fully updated.': {
    id: 'Item tersimpan, tetapi harga, gambar, atau pengaturan terkait belum selesai diperbarui.',
    en: 'Item saved, but its price, image, or related settings were not fully updated.',
  },
  'Saving was stopped': { id: 'Penyimpanan dihentikan', en: 'Saving was stopped' },
  'Try saving again. The same request is sent, so nothing is added twice.': {
    id: 'Coba simpan lagi. Permintaan yang sama dikirim ulang, jadi tidak ada data ganda.',
    en: 'Try saving again. The same request is sent, so nothing is added twice.',
  },
  'Check the Catalog list before adding this item again.': {
    id: 'Periksa daftar Katalog sebelum menambahkan item ini lagi.',
    en: 'Check the Catalog list before adding this item again.',
  },
  'Close before saving finishes?': {
    id: 'Tutup sebelum penyimpanan selesai?',
    en: 'Close before saving finishes?',
  },
  'You do not have permission to save this item. Ask the owner to check your role.': {
    id: 'Anda tidak punya izin menyimpan item ini. Minta pemilik memeriksa peran Anda.',
    en: 'You do not have permission to save this item. Ask the owner to check your role.',
  },
  'The item could not be saved.': {
    id: 'Item tidak dapat disimpan.',
    en: 'The item could not be saved.',
  },
};
