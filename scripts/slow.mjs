// Controlled localhost transfer test. Not an end-to-end page-load benchmark.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { variant } from '../game/media.ts'
import { request } from '../game/link.ts'

const files = new Map()
function take(path) {
  if (files.has(path)) return
  const raw = readFileSync(join('dist/public', path))
  files.set(path, path.endsWith('.webp') ? raw : gzipSync(raw))
  if (!path.endsWith('.js')) return
  for (const [, rel] of raw.toString().matchAll(/(?:from|import)"(\.\/[^"]+\.js)"/g))
    take(join(dirname(path), rel))
}
for (const path of ['/index.html', '/game.js', '/game.css']) take(path)
assert.ok([...files.keys()].some((k) => k.includes('/chunks/')))
assert.ok(![...files.keys()].some((k) => /\/[a-z]{2}-/.test(k)), 'Non-default locales must be lazy')
for (const k of [
  'isle',
  'sky',
  'land0',
  'land1',
  'b0',
  'b1',
  'b2',
  'u0',
  'u1',
  'u2',
  'j2',
  'aurel0',
  'gear1',
  'm0-1',
  'm1-1',
]) {
  take(variant(k, 0).split('?')[0])
}
async function profile(kbps, latency) {
  let next = 0,
    attempts = 0
  const entries = [...files.entries()]
  const body = JSON.stringify({ key: 'same-action', version: 0, action: { op: 'language', language: 'es' } })
  const server = createServer(async (req, res) => {
    await delay(latency)
    if (req.url === '/command') {
      let got = ''
      for await (const part of req) got += part
      assert.equal(got, body)
      if (++attempts === 1) return res.destroy()
      return res.end('{"ok":true}')
    }
    const bytes = files.get(req.url)
    if (!bytes) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Length': bytes.length })
    for (let i = 0; i < bytes.length; i += 4096) {
      const chunk = bytes.subarray(i, i + 4096)
      const now = performance.now()
      next = Math.max(now, next) + (chunk.length * 8) / kbps
      await delay(Math.max(0, next - now))
      res.write(chunk)
    }
    res.end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  try {
    const start = performance.now()
    let bytes = 0
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (entries.length) {
          const [key, data] = entries.shift()
          const r = await fetch(url + key)
          assert.equal(r.status, 200)
          const received = Buffer.from(await r.arrayBuffer())
          assert.ok(received.equals(data))
          bytes += received.length
        }
      }),
    )
    const seconds = (performance.now() - start) / 1000
    const response = await request(url + '/command', { method: 'POST', body }, fetch, 100)
    assert.equal((await response.json()).ok, true)
    assert.equal(attempts, 2)
    console.log({ kbps, latency, files: files.size, bytes, seconds: +seconds.toFixed(2), attempts })
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
await Promise.all([profile(128, 1000), profile(256, 600), profile(512, 300), profile(1000, 300)])
