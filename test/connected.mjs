import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBrowser } from '../gallery/build/browser.mjs';
import { pageInput, parseInput } from '../gallery/js/page-inputs.js';
import catalogue from '../gallery/catalogue.json' with { type: 'json' };

let supported = 0;
for (const [id, entry] of Object.entries(catalogue)) {
  const recipe = pageInput({ id, event: entry.event, element: { family: entry.family } });
  if (!recipe) continue;
  assert.deepEqual(parseInput(recipe, JSON.stringify(recipe.sample)), recipe.sample, id);
  assert.throws(() => parseInput(recipe, '{'), id);
  supported++;
}
assert.ok(supported >= 109);
console.log(supported, 'starter inputs validated');

const temp = mkdtempSync(join(tmpdir(), 'inventory demo '));
const dir = join(temp, 'starter');
let browser, server;
try {
  if (process.argv[2]) execFileSync('python3', ['-m', 'zipfile', '-e', process.argv[2], dir]);
  else execFileSync(process.execPath, ['scripts/connect.mjs', 'editable-data-grid', dir]);
  server = spawn(process.execPath, ['inventory.mjs'], {
    cwd: dir,
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const address = Promise.race([
    once(server.stdout, 'data').then(([line]) => line.toString().trim()),
    once(server, 'exit').then(() => {
      throw Error('Server exited before listening');
    }),
  ]);
  const url = await address;
  const errors = [];
  browser = await openBrowser();
  const context = await browser.newContext({
    viewport: { width: 320, height: 800 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  context.setDefaultTimeout(5000);
  const [a, b] = await Promise.all([context.newPage(), context.newPage()]);
  const status = (page, text) => page.locator('main > [role=status]').filter({ hasText: text }).waitFor();
  for (const page of [a, b]) {
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(url);
    await status(page, 'Loaded');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  const change = async (page, number) => {
    await page.locator('input').fill(number);
    await page.getByRole('button', { name: 'Update' }).tap();
    await status(page, 'Unsaved');
    await page.locator('#save').press('Enter');
  };
  await change(a, '0');
  await status(a, 'Saved to data.json');
  await change(b, '7');
  await status(b, 'file changed');
  assert.equal(await b.locator('input').inputValue(), '7');
  await b.reload();
  await status(b, 'Loaded');
  assert.equal(await b.locator('input').inputValue(), '0');
  const current = await fetch(url + 'inventory');
  const headers = {
    'Content-Type': 'application/json',
    Origin: new URL(url).origin,
    'If-Match': current.headers.get('etag'),
  };
  const put = (body, h = headers) => fetch(url + 'inventory', { method: 'PUT', headers: h, body });
  assert.equal((await put('{"items":[{"name":"No","copies":-1}]}')).status, 422);
  assert.equal((await put('x'.repeat(65537))).status, 413);
  assert.equal((await put(await current.text(), { ...headers, Origin: 'https://example.com' })).status, 403);
  assert.equal(JSON.parse(readFileSync(join(dir, 'data.json'))).items[0].copies, 0);
  await b.route('**/inventory', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await change(b, '8');
  await status(b, 'Could not save');
  await b.locator('#save').tap();
  await status(b, 'Saved to data.json');
  assert.equal(JSON.parse(readFileSync(join(dir, 'data.json'))).items[0].copies, 8);
  assert.deepEqual(errors, []);
  console.log('Inventory persisted, stale write blocked, invalid writes rejected, retry saved.');
} finally {
  await browser?.close();
  if (server?.exitCode === null) {
    server.kill();
    await once(server, 'exit');
  }
  rmSync(temp, { recursive: true, force: true });
}
