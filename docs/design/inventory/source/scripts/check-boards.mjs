// Opens every board in every state, with and without cost access, at every width of its set.
// Fails on a console error, a missing copy key, or page-level horizontal scroll.
// Usage: node scripts/check-boards.mjs [screenshot-folder]
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const target = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, { recursive: true });

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const problems = [];
let opened = 0;
for (const file of ['01-backoffice.html', '02-pos.html', '03-reports.html']) {
  const url = pathToFileURL(resolve(target, file)).href;
  const index = await (async () => {
    const page = await browser.newPage();
    await page.goto(url);
    const value = await page.evaluate(() => window.__boardIndex);
    await page.close();
    return value;
  })();
  for (const width of index.widths) {
    const page = await browser.newPage({ viewport: { width: width.width, height: width.height } });
    const errors = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    for (const board of index.boards)
      for (const state of board.states)
        for (const cost of board.costAware ? ['1', '0'] : ['1'])
          for (const lang of ['id', 'en']) {
            errors.length = 0;
            await page.goto(`${url}#frame=1&board=${board.id}&state=${state}&cost=${cost}&lang=${lang}`);
            await page.reload();
            await page.waitForTimeout(400);
            opened += 1;
            const scroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
            const name = `${board.id}-${state}-cost${cost}-${lang}-${width.width}`;
            if (shots && lang === 'id') await page.screenshot({ path: resolve(shots, `${name}.png`) });
            if (errors.length) problems.push(`${file} ${name}: ${errors.join(' | ')}`);
            if (scroll) problems.push(`${file} ${name}: horizontal scroll`);
          }
    await page.close();
  }
}
await browser.close();
if (problems.length) {
  console.error(`Board problems (${problems.length}):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Opened ${opened} board views: no console error, no missing copy key, no page-level horizontal scroll.`);
