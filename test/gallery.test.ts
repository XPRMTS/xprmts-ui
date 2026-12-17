import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gallery } from '../scripts/gallery.ts';

test('find and save a verified example without overwriting local edits', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xpui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const html = '<h1>Choose your seats</h1>';
  const item = {
    id: 'seat-map', name: 'Seat map', group: 'Booking', usage: 'Find two seats together.',
    page: 'https://ui.xprmts.com/choose-seats',
    html: 'https://ui.xprmts.com/examples/seat-map.html',
    sha256: createHash('sha256').update(html).digest('hex'),
  };
  let body = html;
  let redirect = 'https://example.org/seat-map';
  const request = t.mock.method(globalThis, 'fetch', async (url: string) => {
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
