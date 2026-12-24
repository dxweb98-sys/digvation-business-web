import type { PurchaseOrder } from '../api/purchase-order-api';
import { quantityText } from '../model/stock-quantity';
import { printPage, printTable, escapeHtml } from './print-page';
import { purchaseOrderStatusLabel } from './purchase-order-shared';

type Copy = (key: string, params?: Record<string, string>) => string;

/** Prints the order for the supplier: who, when, what was ordered, and the total when costs are visible. */
export function printPurchaseOrder({
  order,
  copy,
  money,
  formatDate,
  locale,
}: {
  order: PurchaseOrder;
  copy: Copy;
  money: (value: string) => string;
  formatDate: (value: string) => string;
  locale: 'id' | 'en';
}) {
  const priced = order.total !== undefined;
  const head = [
    { label: copy('Item') },
    { label: copy('Ordered'), numeric: true },
    ...(priced
      ? [
          { label: copy('Cost price'), numeric: true },
          { label: copy('Subtotal'), numeric: true },
        ]
      : []),
  ];
  const rows = order.lines.map((line) => [
    line.variantName ? `${line.itemName} · ${line.variantName}` : line.itemName,
    quantityText(line.quantity, line.unitName, locale),
    ...(priced
      ? [line.unitPrice ? money(line.unitPrice) : '', line.total ? money(line.total) : '']
      : []),
  ]);
  const details = [
    `${copy('Supplier')}: ${order.supplier.name}`,
    `${copy('Order date')}: ${formatDate(order.orderDate)}`,
    `${copy('Location')}: ${order.sellingLocationName}`,
  ];
  const title = `${order.number} · ${copy('Purchase order')}`;
  printPage(
    title,
    `<h1>${escapeHtml(title)}</h1><p>${details.map(escapeHtml).join('<br>')}</p>` +
      printTable(head, rows) +
      (order.total
        ? `<p style="text-align:right;margin-top:12px"><strong>${escapeHtml(copy('Total {amount}', { amount: money(order.total) }))}</strong></p>`
        : '') +
      (order.note ? `<p>${escapeHtml(order.note)}</p>` : ''),
  );
}

/** Prints the orders as listed on screen. */
export function printPurchaseOrderList({
  orders,
  copy,
  money,
  formatDate,
  priced,
}: {
  orders: PurchaseOrder[];
  copy: Copy;
  money: (value: string) => string;
  formatDate: (value: string) => string;
  priced: boolean;
}) {
  const head = [
    { label: copy('Order') },
    { label: copy('Supplier') },
    { label: copy('Items'), numeric: true },
    ...(priced ? [{ label: copy('Total'), numeric: true }] : []),
    { label: copy('Status') },
  ];
  const rows = orders.map((order) => [
    `${order.number} · ${formatDate(order.orderDate)}`,
    order.supplier.name,
    String(order.lines.length),
    ...(priced ? [order.total ? money(order.total) : '—'] : []),
    copy(purchaseOrderStatusLabel(order.status)),
  ]);
  const title = copy('Purchase orders');
  printPage(title, `<h1>${escapeHtml(title)}</h1>${printTable(head, rows)}`);
}
