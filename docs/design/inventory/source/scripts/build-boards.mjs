// Builds every board set into one self-contained HTML file and regenerates the copy table.
// Run from docs/design/inventory/source: `npm run build`.
import { copyFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { copyGroups } from '../src/copy.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, '..');
const target = resolve(source, '..');

/** Board set entry (src/<entry>.html) → published file next to README.md. */
const sets = [
  ['backoffice', '01-backoffice.html'],
  ['pos', '02-pos.html'],
  ['reports', '03-reports.html'],
];

for (const [entry, file] of sets) {
  process.env.BOARD_ENTRY = entry;
  await build({ configFile: resolve(source, 'vite.config.ts'), logLevel: 'warn' });
  await copyFile(resolve(source, 'dist', entry, `${entry}.html`), resolve(target, file));
  console.log(`built ${file}`);
}

const escape = (value) => String(value).replaceAll('|', '\\|');
let markdown = `# Inventory Release 1 copy table

Authority for every user-facing text of Inventory Release 1. Implementing agents map each key to their localization catalog and keep the text exactly; they do not write user text.

- **Key** is the English source string, as in the existing \`copy('…')\` catalogs. \`{name}\` marks a value filled at runtime.
- **Status**: NEW (added by Inventory), CHANGED (existing text changed by Inventory), EXISTING (unchanged, listed because the boards show it).
- **Where** names the board (see README) or the moment the text appears.
- Inventory uses its own key "Unit of measure" (ID "Satuan") so it does not collide with the existing Operational key "Unit".

This file is generated from \`source/src/copy.mjs\`. Edit that file, then run \`npm run build\` in \`source/\`.
`;
for (const group of copyGroups) {
  markdown += `\n## ${group.title}\n\nStatus: ${group.status}\n\n| Key | Indonesian (id) | English (en) | Where |\n| --- | --- | --- | --- |\n`;
  for (const [key, id, en, where] of group.rows)
    markdown += `| ${escape(key)} | ${escape(id)} | ${escape(en ?? key)} | ${escape(where)} |\n`;
}
const total = copyGroups.reduce((count, group) => count + group.rows.length, 0);
markdown += `\n${total} rows.\n`;
await writeFile(resolve(target, 'inventory-copy.md'), markdown);
console.log(`wrote inventory-copy.md (${total} rows)`);
