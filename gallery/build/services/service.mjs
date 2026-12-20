import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { accepts } from './contract.mjs';

const file = (name) => new URL(name, import.meta.url);
const store = file('records.json');
const assets = new Map([
  ['/', 'index.html'],
  ['/client.js', 'client.js'],
  ['/contract.mjs', 'contract.mjs'],
  ['/component.js', 'component.js'],
]);
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const read = () => {
  const rows = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : [];
  if (
    !Array.isArray(rows) ||
    !rows.every((r) => typeof r.id === 'string' && uuid.test(r.id) && accepts(r.value))
  )
    throw Error('Check records.json');
  return rows;
};
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'",
  );
  const send = (status, data = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const host = '127.0.0.1:' + server.address().port;
  if (req.headers.host !== host) return send(403);
  try {
    if (req.method === 'GET' && assets.has(req.url)) {
      const data = readFileSync(file(assets.get(req.url)));
      res.writeHead(200, {
        'Content-Type': req.url === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8',
      });
      return res.end(data);
    }
    if (req.url !== '/records') return send(404);
    if (req.method === 'GET') return send(200, read());
    if (req.method !== 'POST') return send(405);
    if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
      return send(403);
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) return send(413);
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return send(400);
    }
    if (
      !body ||
      typeof body.id !== 'string' ||
      !uuid.test(body.id) ||
      !Number.isSafeInteger(body.version) ||
      Object.keys(body).length !== 3 ||
      !accepts(body.value)
    )
      return send(422);
    // No awaits between the version check and the replacement in this single-process example.
    const rows = read();
    const previous = rows.find((r) => r.id === body.id);
    if (previous) return isDeepStrictEqual(previous.value, body.value) ? send(200, rows) : send(409, rows);
    if (rows.length !== body.version) return send(409, rows);
    if (rows.length >= 200) return send(507);
    rows.push({ id: body.id, value: body.value });
    const next = file('records-' + crypto.randomUUID() + '.tmp');
    writeFileSync(next, JSON.stringify(rows, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    renameSync(next, store);
    send(201, rows);
  } catch {
    send(500);
  }
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port));
