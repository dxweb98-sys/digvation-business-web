// Fails when a board uses a text that has no row in the copy table, or a table row (other than
// texts no board shows) is not used by any board.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyGroups } from '../src/copy.mjs';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src');
/** Labels passed through lookup maps (movement, status, tracking) instead of literal t('…') calls. */
const mapped = [
  'Opening balance', 'Receipt', 'Purchase receipt', 'Sale', 'Service usage', 'Returned from cancellation',
  'Adjustment', 'Count variance', 'Periodic usage', 'In stock', 'Low stock', 'Out of stock', 'Below zero',
  'Not tracked', 'Per transaction', 'Periodic', 'Draft', 'Counting', 'Posted', 'Cancelled', 'Ordered',
  'Partly received', 'Received', 'Waiting for price',
];

async function files(directory) {
  const out = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) out.push(...(await files(path)));
    else if (extname(entry.name) === '.tsx') out.push(path);
  }
  return out;
}

const used = new Set(mapped);
for (const file of await files(src)) {
  const text = await readFile(file, 'utf8');
  for (const match of text.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) used.add(match[1]);
  // Report boards pass KPI labels, report types, and statuses through t() indirectly.
  if (file.endsWith('reports.tsx')) {
    for (const match of text.matchAll(/label: '((?:[^'\\]|\\.)*)', value: [^}]*kind:/g)) used.add(match[1]);
    for (const match of text.matchAll(/status: '((?:[^'\\]|\\.)*)', (?:variant|materials):/g)) used.add(match[1]);
    for (const list of text.matchAll(/_TYPES = \[([^\]]*)\]/g))
      for (const match of list[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) used.add(match[1]);
  }
}
const table = new Set(copyGroups.flatMap((group) => group.rows.map((row) => row[0])));
const missing = [...used].filter((key) => !table.has(key));
const unused = copyGroups
  .filter((group) => group.id !== 'unshown')
  .flatMap((group) => group.rows.map((row) => row[0]))
  .filter((key) => !used.has(key));
if (missing.length) console.error(`Texts without a copy row:\n- ${missing.join('\n- ')}`);
if (unused.length) console.error(`Copy rows no board uses:\n- ${unused.join('\n- ')}`);
if (missing.length || unused.length) process.exit(1);
console.log(`Copy table matches the boards (${table.size} keys).`);
