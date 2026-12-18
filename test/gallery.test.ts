import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gallery } from '../scripts/gallery.ts';

test('find and save a verified example without overwriting local edits', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const html = '<h1>Choose your seats</h1>';
  const item = {
    id: 'seat-map',
    name: 'Seat map',
    group: 'Booking',
    usage: 'Find two seats together.',
    page: 'https://ui.xprmts.com/choose-seats',
    html: 'https://ui.xprmts.com/examples/seat-map.html',
    sha256: createHash('sha256').update(html).digest('hex'),
  };
  let body = html;
  let redirect = 'https://example.org/seat-map';
  const request = t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.includes('/components/')) return new Response(null, { status: 404 });
    if (url === 'https://ui.xprmts.com/components.json') return Response.json([item]);
    if (url === item.html) return new Response(null, { status: 307, headers: { location: redirect } });
    assert.equal(url, 'https://ui.xprmts.com/examples/seat-map');
    return new Response(body);
  });
  const run = (...args: string[]) => gallery(args, dir);
  await assert.rejects(run('get', '../seat-map'), /component ID/);
  assert.equal(request.mock.callCount(), 0);
  assert.match(await run('search', 'TOGETHER', 'booking'), /seat-map/);
  await assert.rejects(run('search', 'missing'), /No matches/);
  assert.deepEqual(JSON.parse(await run('info', 'choose-seats')), item);
  await assert.rejects(run('get', 'missing'), /Unknown component/);
  await assert.rejects(run('get', item.id), /HTTP 307/);
  redirect = '/examples/seat-map';
  body = 'stale file';
  await assert.rejects(run('get', item.id), /does not match/);
  assert.deepEqual(await readdir(dir), []);
  body = html;
  assert.match(await run('get', item.id), /Saved seat-map.html/);
  await assert.rejects(run('get', item.id), { code: 'EEXIST' });
  assert.equal(await readFile(join(dir, 'seat-map.html'), 'utf8'), html);
});

test('add checks the JS file, tag and URL before writing an element', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const code = '/* verified script */';
  const url = 'https://ui.xprmts.com/elements/seat-map.js';
  const element = { url, tag: 'xpui-seat-map', sha256: createHash('sha256').update(code).digest('hex') };
  const item = { id: 'seat-map', page: 'https://ui.xprmts.com/choose-seats', element };
  let data: object = { id: item.id };
  let body = 'wrong script';
  t.mock.method(globalThis, 'fetch', async (path: string) => {
    if (path.includes('/components/')) return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
    if (path === 'https://ui.xprmts.com/components.json') return Response.json([data]);
    assert.equal(path, url);
    return new Response(body);
  });
  const add = () => gallery(['add', item.id], dir);
  await assert.rejects(add(), /get seat-map/);
  data = { ...item, element: { ...element, url: 'https://example.org/x.js' } };
  await assert.rejects(add(), /Unexpected download URL/);
  data = { ...item, element: { ...element, tag: 'script' } };
  await assert.rejects(add(), /Unexpected element tag/);
  data = item;
  await assert.rejects(add(), /does not match/);
  assert.deepEqual(await readdir(dir), []);
  body = code;
  const result = await gallery(['add', 'choose-seats'], dir);
  assert.ok(result.includes('<script src="./seat-map.js" defer></script>'));
  assert.ok(result.includes('<xpui-seat-map id="seat-map"></xpui-seat-map>'));
  await assert.rejects(add(), { code: 'EEXIST' });
  assert.equal(await readFile(join(dir, 'seat-map.js'), 'utf8'), code);
});

test('demo combines verified files, escapes labels and leaves old projects alone', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const sha = (s: string) => createHash('sha256').update(s).digest('hex');
  const origin = 'https://ui.xprmts.com';
  const items = [
    {
      id: 'stream-chart',
      name: 'Trend',
      page: origin + '/trend',
      event: 'periodchange',
      element: {
        tag: 'xpui-stream-chart',
        url: origin + '/elements/stream-chart.js',
        sha256: sha('chart'),
      },
    },
    {
      id: 'button',
      name: '<button>',
      usage: 'Import JSON',
      source: 'src/button',
      html: origin + '/examples/button.html',
      sha256: sha('example'),
    },
  ];
  let body = 'partial';
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url === origin + '/components.json') return Response.json(items);
    if (url.endsWith('stream-chart.js')) return new Response('chart');
    assert.equal(url, items[1]!.html);
    return new Response(body);
  });
  const make = () => gallery(['demo', 'stream-chart', 'trend', 'button'], dir);
  assert.match(await gallery(['search', 'js'], dir), /^stream-chart[^\n]+$/);
  assert.match(await gallery(['search', 'typescript'], dir), /^button[^\n]+$/);
  await assert.rejects(make(), /does not match/);
  await assert.rejects(gallery(['demo', '../oops'], dir), /component ID/);
  assert.deepEqual(await readdir(dir), []);
  body = 'example';
  const saved = await make();
  const folder = join(dir, (await readdir(dir))[0]!);
  const html = await readFile(join(folder, 'index.html'), 'utf8');
  assert.equal(html.match(/<xpui-stream-chart /g)?.length, 1);
  assert.ok(html.includes("addEventListener('periodchange', showEvent)"));
  assert.ok(html.includes('<iframe title="&lt;button&gt;" src="./button.html"'));
  assert.equal(await readFile(join(folder, 'stream-chart.js'), 'utf8'), 'chart');
  assert.equal(await readFile(join(folder, 'button.html'), 'utf8'), 'example');
  assert.notEqual(await make(), saved);
});

test('offline mode reads a local catalogue and never falls back to the network', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const request = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected fetch'));
  const html = '<button>Save</button>';
  const item = {
    id: 'button',
    name: 'Button',
    html: 'https://ui.xprmts.com/examples/button.html',
    sha256: createHash('sha256').update(html).digest('hex'),
  };
  await writeFile(join(dir, 'components.json'), JSON.stringify([item]));
  await mkdir(join(dir, 'examples'));
  const file = join(dir, 'examples', 'button.html');
  const make = () => gallery(['--offline', 'demo', 'button'], dir);
  await assert.rejects(make(), { code: 'ENOENT' });
  await writeFile(file, 'partial');
  await assert.rejects(make(), /does not match/);
  await writeFile(file, html);
  assert.match(await make(), /index.html/);
  await gallery(['--offline', 'get', 'button'], dir);
  assert.equal(await readFile(join(dir, 'button.html'), 'utf8'), html);
  assert.equal(request.mock.callCount(), 0);
});

test('one ID needs only its record and a verified download', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const origin = 'https://ui.xprmts.com';
  const path = origin + '/components/wet-ink.json';
  const url = origin + '/elements/wet-ink.js';
  const code = '/* verified */';
  const element = { tag: 'xpui-wet-ink', url, sha256: createHash('sha256').update(code).digest('hex') };
  let id = 'wrong';
  let bytes = 'old version';
  const request = t.mock.method(globalThis, 'fetch', async (target: string) => {
    if (target === path) return Response.json({ id, element });
    assert.equal(target, url);
    return new Response(bytes);
  });
  const add = () => gallery(['add', 'wet-ink'], dir);
  await assert.rejects(add(), /component ID/);
  assert.equal(request.mock.callCount(), 1);
  id = 'wet-ink';
  await assert.rejects(add(), /does not match/);
  assert.deepEqual(await readdir(dir), []);
  bytes = code;
  request.mock.resetCalls();
  await add();
  assert.deepEqual(request.mock.calls.map(call => call.arguments[0]), [path, url]);
  assert.equal(await readFile(join(dir, 'wet-ink.js'), 'utf8'), code);
});

test('demo passes a trial as inert JSON and escapes its instructions', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const data = { session: { symbol: '</script><script>alert(1)</script>', pricesCents: [95, 105] } };
  const item = {
    id: 'price-alert',
    name: 'Price alert',
    event: 'pricealertchange',
    element: {
      tag: 'xpui-price-alert',
      url: 'https://ui.xprmts.com/elements/price-alert.js',
      sha256: createHash('sha256').update('alert').digest('hex'),
      listen: '<script>ignored()</script>',
    },
    trial: { kind: 'configure', expect: 'Price < $1', data },
  };
  await mkdir(join(dir, 'elements'));
  await writeFile(join(dir, 'elements/price-alert.js'), 'alert');
  await writeFile(join(dir, 'components.json'), JSON.stringify([item]));
  await gallery(['--offline', 'demo', 'price-alert'], dir);
  const folder = (await readdir(dir)).find((name) => name.startsWith('xprmts-demo-'))!;
  const html = await readFile(join(dir, folder, 'index.html'), 'utf8');
  assert.ok(html.includes('Price &lt; $1'));
  assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(!html.includes('ignored()'));
  const json = html.match(/id="price-alert-sample">(.+?)<\/script>/)![1]!;
  assert.deepEqual(JSON.parse(json), data);
});

test('demo uses escaped instructions and only switches data attributes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const item = {
    id: 'joining-drops',
    name: 'Joining drops',
    event: 'joiningdropschange',
    element: {
      tag: 'xpui-joining-drops',
      url: 'https://ui.xprmts.com/elements/joining-drops.js',
      sha256: createHash('sha256').update('demo').digest('hex'),
    },
    trial: {
      kind: 'sample-setting', setting: 'data-mode', value: 'ember" hidden="',
      expect: 'Material → Ember. Try another material.', task: 'Add <one> drop.', fields: ['count', 'style'],
    },
  };
  await mkdir(join(dir, 'elements'));
  await writeFile(join(dir, 'elements/joining-drops.js'), 'demo');
  async function generate() {
    await writeFile(join(dir, 'components.json'), JSON.stringify([item]));
    const result = await gallery(['--offline', 'demo', 'joining-drops'], dir);
    return readFile(result.slice('Open '.length, -' in your browser.'.length), 'utf8');
  }
  const html = await generate();
  assert.match(html, /Add &lt;one&gt; drop/);
  assert.match(html, /Try Material → Ember/);
  assert.match(html, /data-value="ember&quot; hidden=&quot;"/);
  assert.match(html, /Inspect count, style/);
  item.trial.setting = 'onclick';
  assert.doesNotMatch(await generate(), /data-attribute="onclick"/);
});
