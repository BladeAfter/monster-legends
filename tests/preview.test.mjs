import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { request } from 'node:http'
import { previewOptions } from '../scripts/preview.mjs'

test('prévia respeita a porta da CLI, o host explícito e o padrão local', () => {
  const local = previewOptions([], {})
  assert.equal(local.port, 4174)
  assert.equal(local.host, '127.0.0.1')
  const remote = previewOptions(['--port', '8080'], { PORT: '4174' })
  assert.equal(remote.port, 8080)
  assert.equal(remote.host, '0.0.0.0')
  assert.equal(previewOptions(['--host', '--port=8060'], {}).host, '0.0.0.0')
  assert.equal(previewOptions(['--host=127.0.0.1'], { PORT: '8080' }).host, '127.0.0.1')
  assert.equal(previewOptions([], { PORT: '8181' }).port, 8181)
  for (const p of ['abc', '0', '65536', '4174.5']) assert.throws(() => previewOptions(['--port', p], {}))
  assert.throws(() => previewOptions([], { PREVIEW_ORIGIN: 'https://example.org/not-an-origin' }))
})

test(
  'prévia serve o jogo, os pacotes de idiomas e a API pelo proxy sem aceitar origens alheias',
  { timeout: 15000 },
  async (t) => {
    const probe = createServer()
    probe.listen(0, '127.0.0.1')
    await once(probe, 'listening')
    const { port } = probe.address()
    await new Promise((resolve) => probe.close(resolve))
    const cwd = await mkdtemp(join(tmpdir(), 'mythic-preview-'))
    const server = spawn(
      process.execPath,
      [
        fileURLToPath(new URL('../scripts/local.mjs', import.meta.url)),
        '--port',
        String(port),
        '--host',
        '0.0.0.0',
      ],
      {
        cwd,
        env: { ...process.env, PORT: '4174', PREVIEW_ORIGIN: 'https://preview.example.org' },
        stdio: ['ignore', 'pipe', 'inherit'],
      },
    )
    t.after(async () => {
      if (server.exitCode === null && !server.signalCode) {
        const exited = once(server, 'exit')
        server.kill()
        await exited
      }
      await rm(cwd, { recursive: true, force: true })
    })
    const [start] = await Promise.race([once(server.stdout, 'data'), once(server, 'exit')])
    assert.ok(String(start).includes('0.0.0.0:' + port))
    const local = 'localhost:' + port
    const preview = 'id-preview--b28be382-6c47-4fef-a128-1a28d1a462f7.lovable.app'
    const island = '/api/island?id=aurora'
    const call = (host, path = '/', origin, body) =>
      new Promise((resolve, reject) => {
        const req = request(
          {
            hostname: '127.0.0.1',
            port,
            path,
            method: body ? 'POST' : 'GET',
            headers: { host, ...(origin && { origin }), ...(body && { 'content-type': 'application/json' }) },
          },
          (res) => {
            let text = ''
            res.setEncoding('utf8')
            res.on('data', (chunk) => {
              text += chunk
            })
            res.on('end', () => resolve({ status: res.statusCode, text }))
          },
        )
        req.on('error', reject)
        req.end(body && JSON.stringify(body))
      })
    for (const host of [local, '127.0.0.1:' + port, preview, 'preview.example.org']) {
      const response = await call(host)
      assert.equal(response.status, 200)
      assert.match(response.text, /Mythic Origins/)
    }
    const chunks = await readdir(new URL('../dist/public/chunks/', import.meta.url))
    for (const path of [
      '/game.css',
      '/game.js',
      '/chunks/' + chunks.find((p) => p.startsWith('ru-')),
      '/art/m0-0.webp?v=test',
    ]) {
      assert.equal((await call(preview, path, 'https://' + preview)).status, 200, path)
    }
    const { state } = JSON.parse((await call(preview, island)).text)
    const body = { key: 'test-preview', version: state.version, action: { op: 'language', language: 'ru' } }
    assert.equal((await call(local, island, 'https://other.lovable.app', body)).status, 403)
    assert.equal((await call(preview + '.example.org')).status, 403)
    assert.equal((await call(local, '//example.org/game.js')).status, 403)
    assert.equal((await call(local, island, 'https://' + preview, body)).status, 200)
    assert.equal(JSON.parse((await call(local, island, 'http://' + local)).text).state.academy.language, 'ru')
  },
)
