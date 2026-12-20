// Local example. Start one process in the extracted starter folder.
import {createServer} from 'node:http'
import {readFileSync, writeFileSync, renameSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {read} from './validate.js'

const file = name => new URL(name, import.meta.url)
const tag = text => '"' + createHash('sha256').update(text).digest('hex') + '"'
const scripts = ['/connect.js', '/validate.js', '/editable-data-grid.js', '/inventory.js']
const server = createServer(async (req, res) => {
  const origin = 'http://127.0.0.1:' + server.address().port
  function send(status, body = '', type = 'text/plain') {
    res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store'})
    res.end(body)
  }
  if ('http://' + req.headers.host !== origin) return send(403)
  try {
    if (req.method === 'GET') {
      if (req.url === '/') return send(200, readFileSync(file('inventory.html')), 'text/html')
      if (scripts.includes(req.url)) return send(200, readFileSync(file(req.url.slice(1))), 'text/javascript')
      if (req.url !== '/inventory') return send(404)
      const data = readFileSync(file('data.json'))
      res.setHeader('ETag', tag(data))
      return send(200, data, 'application/json')
    }
    if (req.method !== 'PUT' || req.url !== '/inventory') return send(405)
    if (req.headers.origin !== origin) return send(403)
    if (req.headers['content-type'] !== 'application/json') return send(415)
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 65536) return send(413)
      chunks.push(chunk)
    }
    let data
    try {
      data = JSON.stringify(read(Buffer.concat(chunks).toString('utf8')), null, 2) + '\n'
    } catch { return send(422, 'Check item names and quantities.') }
    // Keep the version check and replacement together in this single process.
    if (req.headers['if-match'] !== tag(readFileSync(file('data.json')))) return send(412)
    writeFileSync(file('.inventory.tmp'), data, {flag:'wx', mode:0o600})
    renameSync(file('.inventory.tmp'), file('data.json'))
    res.setHeader('ETag', tag(data))
    send(204)
  } catch { send(500, 'Check access to the starter folder.') }
})
server.listen(Number(process.env.PORT ?? 8000), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/')
})
