import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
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
assert.ok(supported >= 183);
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
  const local = await context.newPage();
  local.on('pageerror', (error) => errors.push(error.message));
  await local.route(/^https?:/, (route) => {
    errors.push(route.request().url());
    return route.abort();
  });
  if (process.argv[2]) {
    await local.goto(pathToFileURL(join(dir, 'index.html')).href);
  } else {
    const collection = join(temp, 'my starters');
    execFileSync(process.execPath, ['scripts/connect.mjs', '--offline', collection]);
    assert.equal(readdirSync(collection).length, supported + 1);
    await local.goto(pathToFileURL(join(collection, 'index.html')).href);
    const entries = local.locator('li:visible');
    assert.equal(await entries.count(), supported);
    const files = await local.locator('li').evaluateAll((rows) =>
      rows.map((row) => [
        row.querySelector('.try').getAttribute('href').split('/')[1],
        decodeURIComponent(row.querySelector('.file').href.split(',')[1]),
      ]),
    );
    assert.equal(new Set(files.map(([id]) => id)).size, supported);
    for (const [id, text] of files) {
      assert.equal(readFileSync(join(collection, id, 'data.json'), 'utf8'), text);
      assert.ok(readFileSync(join(collection, id, 'offline.js')).length > 0);
    }
    await local.locator('input').fill('editabledatagridchange');
    assert.equal(await entries.count(), 1);
    const [template] = await Promise.all([local.waitForEvent('download'), entries.locator('.file').tap()]);
    assert.equal(readFileSync(await template.path(), 'utf8'), readFileSync(join(dir, 'data.json'), 'utf8'));
    await entries.locator('.try').press('Enter');
    console.log(supported, 'offline templates match their starter files.');
  }
  const grid = local.locator('xpui-editable-data-grid');
  const open = local.getByRole('button', { name: 'Open JSON' });
  const choose = async (text) => {
    const [chooser] = await Promise.all([local.waitForEvent('filechooser'), open.tap()]);
    await chooser.setFiles({ name: 'rows.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  };
  const data = { items: [{ name: 'Etching', copies: 0 }, { name: 'Screen print', copies: 8 }] };
  await choose(JSON.stringify(data));
  await grid.getByText('Etching', { exact: true }).waitFor();
  assert.equal(await grid.locator('input').inputValue(), '0');
  await grid.locator('input').fill('6');
  await grid.getByRole('button', { name: 'Update' }).tap();
  const [download] = await Promise.all([
    local.waitForEvent('download'),
    local.getByRole('button', { name: 'Save edits as JSON' }).press('Enter'),
  ]);
  const saved = readFileSync(await download.path(), 'utf8');
  data.items[0].copies = 6;
  assert.deepEqual(JSON.parse(saved), data);
  await choose('{');
  await local.getByText(/JSON syntax/).waitFor();
  await choose('x'.repeat(65537));
  await local.getByText(/64 KiB/).waitFor();
  assert.equal(await grid.locator('input').inputValue(), '6');
  await local.locator('[data-reset]').press('Enter');
  await grid.getByText('Poster', { exact: true }).waitFor();
  assert.equal(await local.locator('output').textContent(), '');
  assert.equal(await local.locator('[data-save]').isDisabled(), true);
  assert.equal(await open.evaluate((el) => document.activeElement === el), true);
  await choose(saved);
  await grid.getByText('Etching', { exact: true }).waitFor();
  assert.equal(await grid.locator('input').inputValue(), '6');
  await local.close();
  console.log('Offline inventory loaded, edited, exported, recovered and reopened.');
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

const local = mkdtempSync(join(tmpdir(), 'settings demo '));
let receiver;
try {
  const dir = join(local, 'my app', 'settings');
  execFileSync(process.execPath, ['scripts/connect.mjs', '--service', 'settings-page', dir]);
  assert.throws(
    () => execFileSync(process.execPath, ['scripts/connect.mjs', '--service', 'settings-page', dir], { stdio: 'pipe' }),
    /Already exists/,
  );
  receiver = spawn(process.execPath, ['service.mjs'], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
  const origin = await Promise.race([
    once(receiver.stdout, 'data').then(([chunk]) => chunk.toString().trim()),
    once(receiver, 'exit').then(() => { throw Error('Settings server exited early'); }),
  ]);
  const url = origin + '/records';
  const save = (data) => fetch(url, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const existing = join(dir, 'records.tmp');
  writeFileSync(existing, 'keep this file');
  const value = { orders: true, proofs: true, report: false };
  const request = { id: crypto.randomUUID(), version: 0, value };
  assert.equal((await save({ ...request, value: { ...value, unexpected: true } })).status, 422);
  assert.equal((await save(request)).status, 201);
  assert.equal((await save(request)).status, 200);
  assert.equal((await save({ ...request, id: crypto.randomUUID() })).status, 409);
  assert.equal(readFileSync(existing, 'utf8'), 'keep this file');
  const history = [{ id: request.id, value }];
  assert.deepEqual(await (await fetch(url)).json(), history);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'records.json'))), history);
  console.log('Settings demo persisted one record, rejected extra fields and detected stale writes.');
} finally {
  if (receiver?.exitCode === null) {
    receiver.kill();
    await once(receiver, 'exit');
  }
  rmSync(local, { recursive: true, force: true });
}
