import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { request } from 'node:http'
import { previewOptions } from '../scripts/preview.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import { client } from '../scripts/client.mjs'
import { build } from 'esbuild'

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
    const call = (host, path = '/', origin, body, method = 'GET') =>
      new Promise((resolve, reject) => {
        const req = request(
          {
            hostname: '127.0.0.1',
            port,
            path,
            method: body ? 'POST' : method,
            headers: { host, ...(origin && { origin }), ...(body && { 'content-type': 'application/json' }) },
          },
          (res) => {
            let text = ''
            res.setEncoding('utf8')
            res.on('data', (chunk) => {
              text += chunk
            })
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }))
          },
        )
        req.on('error', reject)
        req.end(body && JSON.stringify(body))
      })
    for (const host of [local, '127.0.0.1:' + port, preview, 'preview.example.org']) {
      const response = await call(host)
      assert.equal(response.status, 200)
      assert.match(response.text, /Mythic Origins/)
      const id = response.headers['x-preview-build']
      assert.match(id, /^[a-f0-9]{16}$/)
      assert.ok(response.text.includes('/game.js?v=' + id))
      const head = await call(host, '/', undefined, undefined, 'HEAD')
      assert.equal(head.headers['x-preview-build'], id)
      assert.equal(head.text, '')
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

test('prévia recompila mudanças de pose sem reiniciar e preserva requisições em andamento', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'mythic-rebuild-'))
  let live
  t.after(async () => {
    await live?.close()
    await rm(root, { recursive: true, force: true })
  })
  await mkdir(join(root, 'app'))
  const dependency = join(root, 'app/pose.ts')
  await writeFile(dependency, "export const pose='m0-0'")
  await writeFile(join(root, 'app/main.tsx'), "import { pose } from './pose';console.log(pose)")
  await writeFile(join(root, 'app/index.html'), '<body><script src="/game.js"></script></body>')
  live = await client(root, true)
  const old = live.version
  const js = (v) => Buffer.from(live.asset('/game.js', v)).toString()
  assert.match(js(), /m0-0/)
  assert.match(live.asset('/index.html').toString(), /checkBuild/)
  await writeFile(dependency, "export const pose='pose0-0'")
  for (let i = 0; i < 80 && old === live.version; i++) await delay(75)
  assert.notEqual(live.version, old)
  assert.match(js(), /pose0-0/)
  assert.match(js(old), /m0-0/)
  const release = await client(root)
  const html = release.get('/index.html').toString()
  assert.ok(html.includes('/game.js?v=' + live.version))
  assert.doesNotMatch(html, /checkBuild|X-Preview-Build/)
})

test('prévia · o habitat ignora retratos e rotas de outra idade mesmo com rede lenta', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'mythic-pasture-'))
  const outfile = join(dir, 'pasture.mjs')
  const original = globalThis.Image
  t.after(async () => {
    if (original) globalThis.Image = original
    else delete globalThis.Image
    await rm(dir, { recursive: true, force: true })
  })
  // Bundle the actual scene entry just as the preview resolves its TS imports.
  await build({
    entryPoints: ['game/pasture.ts'],
    bundle: true,
    format: 'esm',
    outfile,
  })
  const { resident } = await import(pathToFileURL(outfile).href)
  const requested = []
  globalThis.Image = class {
    // A decoder can have metadata before a first drawable frame.
    complete = true
    naturalWidth = 256
    naturalHeight = 255
    set src(path) {
      requested.push(path.split('?')[0])
    }
  }
  for (const [level, pose] of [
    [1, 'm0-0'],
    [3, 'pose0-0'],
    [6, 'pose0-3'],
  ]) {
    const route = { x: 0, y: 0, jump: 0, sz: 31, pose }
    // Still downloading. No creature should be painted or selectable yet.
    const result = resident({}, { species: 0, level }, { x: 0, y: 0 }, route, false)
    assert.equal(result, undefined)
  }
  assert.deepEqual(
    requested.map((path) => path.replace(/\.q\d+\./, '.')),
    ['/art/pose0-0.webp', '/art/pose0-3.webp', '/art/pose0-6.webp'],
  )
})
