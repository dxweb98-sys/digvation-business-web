# Inventory Release 1 design boards

Design for Inventory Release 1, inside POS Salon and Backoffice. These boards and the copy table are the authority for every Inventory screen and text in Release 1. No backend or frontend unit starts before the product owner approves them.

| File                 | Content                                                                                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-backoffice.html` | Backoffice: Persediaan menu, Catalog stock profile, service material units, stock, documents, stock counts, purchasing, import, Finance expense category                          |
| `02-pos.html`        | POS Salon (Operational app): Persediaan menu, stock warning while selling, materials used on a service line, cancellation question, stock lookup, receive, count, purchase orders |
| `03-reports.html`    | Reports: Inventory report types on the existing Reports page, and Business Performance with and without Inventory                                                                 |
| `inventory-copy.md`  | Every user-facing text in Indonesian and English, with a key and where it appears, including toasts, confirmations, errors, and permission messages no board shows                |

## How to open the boards

Open a board file in any browser. It works offline: no CDN, font, or network call.

- The left list holds every board, grouped by screen.
- The top bar switches width (Backoffice and reports 1440 and 1280; POS phone 390, tablet 820, desktop 1280), screen state (Isi, Kosong, Memuat, Gagal) where a board has states, cost visibility ("Tanpa inventory:read-cost" hides every cost and value), and language (ID or EN).
- Each board shows the real screen at the chosen width inside a frame. Scroll inside the frame to see the rest of a page or dialog.
- A text missing from the copy table renders as `⟦key⟧` and logs `COPY_KEY_MISSING`, so the boards cannot drift from `inventory-copy.md`.

## How the boards were built

The boards render the real Design System, not a drawing of it:

- `@digvation/ui` 2.0.0 (the version both apps pin), its `styles.css`, Tailwind 4.3.3 and `lucide-react` 1.37.0, bundled into one self-contained file per board set.
- Shell, page, and dialog markup copied class for class from `apps/backoffice/src/app/shell/backoffice-shell.tsx`, `app/layout/backoffice-page.tsx`, `shared/ui/record-dialog.tsx`, `features/catalog/ui/catalog-shared.tsx`, `features/catalog/item-editor/ui/*`, `features/expenses/ui/expense-dialog.tsx`, and from `apps/operational/src/app/shell/operational-shell.tsx`, `features/sell/catalog/ui/reference-catalog-card.tsx`, `features/sell/queue/ui/sale-line-task-dialog.tsx`, `features/sell/transaction/ui/reference-cancel-dialog.tsx`, `features/customers/customer-page.tsx`, and the Reports page from `apps/backoffice/src/features/reporting/ui/{reports-page,report-controls,report-insights,report-records}.tsx` with `components/analytics/*`.
- Data is realistic Nova data: hair colour 60 g tube, 1 box = 10 tube = 600 g, BOM 30 g, actual 45 g "rambut tebal", shampoo sachet 1 karton = 12 pack = 240 pcs, Rupiah and quantities in `id-ID` format.

## How to change a board

The HTML files and `inventory-copy.md` are generated. Do not edit them by hand.

1. `cd docs/design/inventory/source && npm ci` (its own `package.json`; it is not a pnpm workspace package).
2. Edit the boards in `source/src/boards/*.tsx` and every text in `source/src/copy.mjs`. A board reads text only through `t('English key')`; a key missing from `copy.mjs` renders as `⟦key⟧`.
3. `npm run build`: builds `01-backoffice.html`, `02-pos.html`, and `03-reports.html`, regenerates `inventory-copy.md`, and checks that every text on the boards has a copy row and every copy row (except "texts no board shows") is used.
4. `npm run typecheck`.
5. `npm run check:boards [screenshot-folder]`: opens every board in every state, with and without cost access, in ID and EN, at every width of its set (Playwright Chromium; run `npx playwright install chromium` once, or set `CHROME_PATH`). It fails on a console error, a missing copy key, or page-level horizontal scroll.
6. From the repository root: `pnpm prettier --write docs/design/inventory/*.md`.

Last run (Draft 9.1, 2026-12-10): `npm run build` passed (597 keys), `npm run typecheck` passed.

## Board index

### Backoffice (`01-backoffice.html`)

| ID   | Screen                                                                                     | States                         | Without read-cost                         |
| ---- | ------------------------------------------------------------------------------------------ | ------------------------------ | ----------------------------------------- |
| BO-0 | Tenant without Inventory: sidebar and Catalog item exactly as today                        | default                        | n/a                                       |
| S1   | Inventory settings (read-only values in Release 1)                                         | default                        | n/a                                       |
| P1   | Catalog item, Stock tab, item not tracked yet                                              | empty                          | n/a                                       |
| P2   | Stock tab: settings per variant, hair colour tube and box chain, base unit locked          | default                        | average cost hidden                       |
| P3   | Stock tab: new shampoo sachet, periodic, karton and pack chain, services that use the item | default                        | n/a                                       |
| P4   | Stock tab: approximate unit (1 bal ≈ 500 g) and unit type legend                           | default                        | average cost hidden                       |
| B1   | Service materials with a unit per line (empty = base unit)                                 | default                        | n/a                                       |
| L1   | Stock list with summary                                                                    | default, empty, loading, error | value column and tile hidden              |
| L2   | Stock card, the movement that took the balance below zero                                  | default                        | cost and value hidden                     |
| D1   | Stock documents list with status (Posted, Waiting for price)                               | default, empty, loading, error | value hidden, no Complete price action    |
| D2   | Opening balance                                                                            | default                        | prices hidden, saved as Waiting for price |
| D3   | Manual receipt (box, bal ≈ with measured amount, botol)                                    | default                        | prices hidden, saved as Waiting for price |
| D6   | Complete the price of a receipt waiting for price, then post                               | default                        | n/a (cost permission only)                |
| D4   | Adjustment with reason, refused because stock would go below zero                          | default                        | n/a                                       |
| D5   | Adjustment linked to a completed sale's service line                                       | default                        | n/a                                       |
| C1   | Stock counts list                                                                          | default, empty, loading, error | variance value hidden                     |
| C2   | Counting: blind entry, count time per item                                                 | default                        | n/a                                       |
| C3   | Review: difference in quantity and value, periodic usage                                   | default                        | values hidden                             |
| C4   | Post confirmation, poster differs from counter                                             | default                        | n/a                                       |
| C5   | Posted stock count, read-only                                                              | default                        | values hidden                             |
| U1   | Suppliers                                                                                  | default, empty, loading, error | n/a                                       |
| U2   | Add supplier                                                                               | default                        | n/a                                       |
| U3   | Purchase orders                                                                            | default, empty, loading, error | totals hidden                             |
| U4   | Purchase order draft, any unit per line                                                    | default                        | prices hidden                             |
| U5   | Receive against an order: partial, in another unit                                         | default                        | n/a                                       |
| I1   | Import: choose type and file                                                               | default                        | n/a                                       |
| I2   | Import result: row errors and service materials check                                      | default                        | n/a                                       |
| I3   | Import opening balances: item that already has one                                         | default                        | n/a                                       |
| F1   | Finance expense with "Pembelian persediaan" and optional stock reference                   | default                        | n/a                                       |

### POS Salon (`02-pos.html`)

| ID    | Screen                                                                                              | States                         | Without read-cost                         |
| ----- | --------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------- |
| POS-0 | Tenant without Inventory: menu and catalog cards exactly as today                                   | default                        | n/a                                       |
| O1    | POS menu with the Persediaan group (compact placement)                                              | default                        | n/a                                       |
| W1    | Stock pill on product cards: low, out, below zero, in stock                                         | default                        | n/a                                       |
| W2    | Adding a product that is out of stock: warning toast, sale continues                                | default                        | n/a                                       |
| M1    | Materials used on a service line: standard vs actual, extra material, reason                        | default                        | n/a                                       |
| M2    | Materials used: reason missing                                                                      | default                        | n/a                                       |
| V1    | Cancel a completed transaction: one answer per transaction to "was the service actually performed?" | default                        | n/a                                       |
| V2    | Same, answered "not performed": service materials return to stock                                   | default                        | n/a                                       |
| K1    | Stock lookup                                                                                        | default, empty, loading, error | n/a                                       |
| K2    | Receive stock                                                                                       | default                        | prices hidden, saved as Waiting for price |
| K3    | Stock count, counting                                                                               | default                        | n/a                                       |
| K6    | Stock count, review and post in POS (`inventory:count-post`)                                        | default                        | values hidden                             |
| K7    | Stock count, post confirmation in POS                                                               | default                        | n/a                                       |
| K4    | Purchase orders waiting for delivery                                                                | default                        | n/a                                       |
| K5    | Receive from a purchase order                                                                       | default                        | n/a                                       |

### Reports (`03-reports.html`)

| ID  | Screen                                                                                     | States                         | Without read-cost             |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------ | ----------------------------- |
| R1  | Stock Card Report: opening, in, out, closing; the movement that went below zero            | default                        | values hidden                 |
| R2  | Standard vs Actual Usage per service and per employee                                      | default, empty, loading, error | line counts instead of values |
| R3  | Voided After Work Started: voids of unfinished transactions, with their standard materials | default                        | values hidden                 |
| R4  | Stock Count Variance: per posted count and item                                            | default                        | values and chart hidden       |
| R5  | Cost of Goods and Gross Margin per Product and Service                                     | default                        | report type not listed        |
| R6  | Purchasing Report: ordered, received, open per order and supplier                          | default                        | counts instead of values      |
| R7  | Business Performance with Inventory: stock purchases split out, HPP and gross profit       | default                        | HPP and gross profit hidden   |
| R8  | Business Performance without Inventory: unchanged                                          | default                        | n/a                           |

## Decisions taken while designing

1. Backoffice sidebar gets a "Persediaan" group between "Data Master" and "Keuangan" with three pages: Stok, Riwayat, and Hitung stok (decision 26), plus Pesanan pembelian and Pemasok (both only with `INVENTORY_PURCHASING`). Inventory settings live under "Konfigurasi" as "Persediaan", after Bisnis and Kontrol Akses (PO, 2026-12-10). Each entry appears only when its feature is delivered; the group is hidden while it has no entry.
2. The stock profile is a new "Stok" tab in the existing Catalog item dialog, for Products only. Each variant has its own tracking, units, and minimum stock per location (PO, 2026-12-09); a variant picker sits at the top of the tab, with "Salin ke varian lain" to copy one variant's settings to others.
3. The service material row gains a "Satuan" select. Empty means the base unit, with the hint "Kosong berarti satuan dasar (ml)". A chosen packaging unit shows the base amount ("= 30 g per jasa").
4. One action, one entry point: Opening balance, Adjust stock, and Receive stock start from the Stock documents page; Import starts from the Stock page; purchase orders are created in Backoffice only, and POS receives against them.
5. Options that do not exist yet are hidden, not disabled (PO, 2026-12-09): FIFO is not shown, and placement "Separate" (Release 2) is not shown either. Release 1 has one value for each setting, so the settings page shows them as values (Moving average, Compact) plus the stock below zero policy.
6. An adjustment that would take stock below zero is refused inline on the quantity field with the available and requested amounts.
7. Every stock document line stores the unit used; the form shows the base unit equivalent under the unit, and with cost access the cost per base unit under the price.
8. POS stock warning is a small pill on the card image band, so card height and the price area stay exactly as today. Selling is never blocked; adding an out-of-stock product shows a warning toast.
9. Materials used is a new card inside the existing Transaction item dialog. The dialog description changes only when Inventory is enabled (copy table, CHANGED).
10. The cancellation question lives inside the existing Cancel transaction dialog: one structured answer per transaction, shown only when Inventory is active and the transaction has service materials (scope, Reversal of a finalized Sale). It lists the services in the transaction. "Batalkan transaksi" stays disabled until it is answered. Products always return to stock and say so.
11. "Pembelian persediaan" is a reserved Finance expense category with an optional reference to a receipt or purchase order. The info note says stock comes from the receipt, not from the expense.
12. Quantities show the base unit first and the packaging breakdown under it (`1.250 g`, `20 tube + 50 g`). Approximate conversions always show "≈".
13. Inventory uses the copy key "Unit of measure" (ID "Satuan") because the Operational catalog already has a key "Unit" with the value "Unit".
14. Blind count (PO, 2026-12-09): system quantities are hidden while counting (C2, K3) and appear on review (C3, K6).
15. Counting and posting follow permissions, not the application (PO, 2026-12-09): `inventory:count` enters counts in POS or Backoffice; `inventory:count-post` reviews and posts in POS (K6, K7) or Backoffice (C3, C4). A store manager without Backoffice access can post from POS.
16. Receipts without cost access (PO, 2026-12-09, option B): a user without `inventory:read-cost` saves a manual receipt or opening balance as "Menunggu harga"; stock does not change yet. A user with cost access opens it from Stock documents, clicks Lengkapi harga, fills in the prices, and posts; stock increases then (D6). A receipt against a purchase order takes the price from the order and is never held (U5, K5). This adds a draft state to receipts and opening balances, so it is pending confirmation in the architecture discussion chat and in `scopes/INVENTORY.md` (affects the stock documents backend unit).
17. Creating a stock profile lists the services that use the item, with quantity and unit, so the quantities can be confirmed in the right unit (scope, BOM line units).
18. Material usage (M1, M2) needs `sales:record-material-usage`; the linked adjustment after completion (D5) needs `inventory:adjust`. Low-stock and below-zero notifications go to owner and manager (copy table).
19. Inventory reports join the existing "Report type" select and reuse the Reports page. With Inventory, Business Performance shows operating expenses without the "Pembelian persediaan" category, cash spent on stock separately, and, with cost access, HPP, gross profit, and net revenue = revenue − HPP − operating expenses (PO, 2026-12-09). Without cost access these three are hidden, because HPP can be worked out from net revenue. Without Inventory the page is unchanged. This changes what net revenue means when Inventory is active; confirm it in `scopes/INVENTORY.md` through the architecture discussion chat.
20. Every dialog has one header at the top: the `DDialog` title, description, and close button (Backoffice record dialogs use `RecordDialogTitle` in the same slot). Do not put a second title row or a second close button inside the dialog body. The existing POS `SaleLineTaskDialog` renders `DDialog` without a title and then its own header, which shows two close buttons; the Inventory version of that dialog (M1, M2) fixes this.
21. Buttons with an icon use `leftIcon`. Footer buttons stay on one line and wrap as a group on narrow screens. Unit selects that must always have a value are not clearable. Purchase order lines use the same two-row layout as stock document lines (item and variant, then quantity, unit, price, and line total).
22. One opening balance per item (or variant) and location (PO, 2026-12-09). An opening balance saved as "Menunggu harga" counts. The opening balance dialog does not list items that already have one (D2); the import rejects those rows with "Item ini sudah punya saldo awal di lokasi ini. Pakai Penyesuaian untuk mengubah jumlah." and imports the rest (I3); the API returns the same message if a second one is posted. A wrong opening balance is corrected with an adjustment or a count.
23. Document dates are for the record only (PO, 2026-12-10). "Tanggal saldo" (D2), "Tanggal terima" (D3), and "Tanggal" (D4) default to today, cannot be in the future, appear in the document list and detail, and set the year of the document number. Stock moves when the document is posted; the stock card, average cost, and stock count use the posting time. The date field hint says so.
24. A tracking method change between Per transaction and Periodic on an item that already has stock movements waits for the next posted stock count that includes the item (scope). The Stock tab shows it as an info note "Menunggu: {method}" (P2).
25. Stock count rules (PO, 2026-12-10): posting is refused until every item has a counted quantity (enter 0 for items not found); a periodic item counted above its system quantity is recorded as a count variance, not as negative usage; cancelling a count needs `inventory:count-post`. The count list shows "Semua item" for a count of every tracked item at the location, otherwise the categories of the chosen items (C1).
26. Stok pages written for salon staff (PO, 2026-12-10, after the slice 2 review). Stok, Riwayat, and Hitung stok are three separate pages in the sidebar, each with its own title; no tabs. "Barang keluar" and "Barang masuk" sit in the header of Stok and Riwayat; "Mulai hitung stok" sits on the Hitung stok page. Riwayat lists everything recorded: stok awal, barang masuk, barang keluar, and finished stock counts. Every action opens a dialog over its page, never a new page: Barang masuk, Barang keluar, Stok awal, Lengkapi harga, Lihat dokumen (read-only, same layout), Lihat riwayat barang (wide dialog over Stok), and a stock count (wide dialog over Hitung stok with the steps inside). Words: Stok awal, Barang masuk, Barang keluar, Riwayat, Hitung stok (steps Hitung stok, Periksa selisih, Selesaikan), Tersimpan, Selesai, Harga belum diisi, Harga modal rata-rata; stock states stay Tersedia, Stok menipis, Habis. Barang keluar only reduces stock; extra stock is corrected through Hitung stok. Opening stock is filled in when tracking starts (Catalog Stok tab) or from the reminder on the Stok page. Items without opening stock are not included in a stock count. The count list shows the variance value and, for periodic items, the used value separately. Dates and times follow the date and time format in the Business settings.

## Questions for the product owner

Answered on 2026-12-09: blind count (yes), where a count is posted (by permission, POS or Backoffice), receipts without cost access (option B, "Menunggu harga"), stock settings per variant, unavailable options hidden. The six proposals of draft 3 were accepted as well (stock pill for items in stock, one reason per service line, supplier field hidden without `INVENTORY_PURCHASING`, stock card oldest first); the cancellation question follows the scope (decision 10). See decisions 2, 5, 10, 14, 15, 16.

Also answered on 2026-12-09: one opening balance per item and location (decision 22) and net revenue with Inventory subtracts HPP (decision 19).

Still open: none.

## Repository facts found while designing

- Business Web has no dark mode: neither app sets `data-ds-mode` or uses `DThemeProvider`, and tenant theme tokens are light. The boards are light only, matching production.
- `@digvation/ui` ships its utilities unlayered, so they win over an app's layered responsive utilities (for example `hidden md:flex`). The real shells use their own CSS classes (`backoffice-shell__sidebar`, `operational-shell__sidebar`) for this; the boards copy those classes. Implementing agents must follow the same pattern for any responsive show or hide.
- `DCheckbox` renders round in this Design System version (same known issue as CORE UI).

## Design System follow-ups

- A selectable option card (radio card with title, description, badge): built here from `DRadio` inside a bordered label (S1, P2 to P4, I1).
- A compact stock status pill for catalog cards: built from `DBadge` (W1).
- Inputs inside `DDataTable` cells for count entry: works with `DDecimalInput` and `DSelect` (C2); a dense input size would help.
- Owner notification for stock below zero uses the existing notification bell; no new component.

## Not in Release 1

Transfers and the Inventory application with placement "Separate" (Release 2), batch and expiry, FIFO behavior, supplier payables, returns to supplier, blocking a sale for missing stock.
