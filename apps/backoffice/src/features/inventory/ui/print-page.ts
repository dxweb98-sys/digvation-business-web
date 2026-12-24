/** Hands a self-contained page to the browser print dialog through a hidden frame. */
export function printPage(title: string, body: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>` +
      `<style>body{font:13px/1.45 system-ui,sans-serif;color:#111;margin:24px}` +
      `h1{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:#555}` +
      `table{width:100%;border-collapse:collapse}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}` +
      `th{font-weight:600;color:#555}td.n,th.n{text-align:right}</style></head><body>${body}</body></html>`,
  );
  doc.close();
  const view = frame.contentWindow;
  if (!view) {
    frame.remove();
    return;
  }
  view.onafterprint = () => frame.remove();
  view.focus();
  view.print();
}

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
}

/** A printable table: `numeric` columns are right aligned. */
export function printTable(head: { label: string; numeric?: boolean }[], rows: string[][]) {
  const cls = (index: number) => (head[index]?.numeric ? ' class="n"' : '');
  return `<table><thead><tr>${head
    .map((cell, index) => `<th${cls(index)}>${escapeHtml(cell.label)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell, index) => `<td${cls(index)}>${escapeHtml(cell)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table>`;
}

/** Prints a list as a titled table. */
export function printList(
  title: string,
  head: { label: string; numeric?: boolean }[],
  rows: string[][],
) {
  printPage(title, `<h1>${escapeHtml(title)}</h1>${printTable(head, rows)}`);
}
