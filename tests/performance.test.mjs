import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {
  autoTier,
  networkMode,
  resolve,
  parseOptions,
  profile,
  due,
  adaptation,
  rates,
  limits,
} from '../game/quality.ts'
import { request } from '../game/link.ts'
import { media } from '../game/mediaIndex.ts'
import { variant } from '../game/media.ts'
import { readFile } from 'node:fs/promises'
test('30 simulated minutes per FPS target on a 120 Hz panel', () => {
  for (const fps of rates) {
    let next = 0,
      frames = 0
    for (let i = 0; i < 120 * 1800; i++) {
      const ready = due((i * 1000) / 120, next, fps)
      if (ready) {
        frames++
        next = ready
      }
    }
    assert.ok(Math.abs(frames - 1800 * fps) <= 1, fps + ' ' + frames)
  }
})
test('low memory and slow networks, independent graphics, motion and battery', () => {
  const hw = { deviceMemory: 1, hardwareConcurrency: 2 }
  assert.equal(autoTier(hw), 0)
  for (const downlink of [0.128, 0.256, 0.512, 1]) assert.ok(networkMode({ connection: { downlink } }) <= 1)
  assert.equal(networkMode({}, 1000), 0)
  assert.equal(networkMode({}, 600), 1)
  assert.equal(networkMode({}, 300), 2)
  const manual = parseOptions('{"mode":4,"fps":30,"data":0}')
  const full = resolve(manual, hw, 6)
  assert.equal(full.fps, 30)
  assert.equal(full.delivery, 0)
  assert.equal(full.resolution, 4)
  assert.equal(resolve({ ...manual, mode: 0, fps: 60 }, hw).fps, 60)
  assert.equal(resolve({ ...manual, battery: true }, hw).particles, 0)
  assert.equal(resolve(manual, hw, 0, 0, true).creatures, 0)
  assert.equal(adaptation(3, 3, 0), 4)
  assert.equal(adaptation(3, 0, 8), 2)
  assert.equal(adaptation(3, 1, 1), 3)
  for (const flag of [
    'reflections',
    'lighting',
    'falls',
    'clouds',
    'elements',
    'bloom',
    'aa',
    'cinema',
    'shake',
    'post',
    'weather',
    'play',
    'decor',
  ])
    assert.equal(profile(0)[flag], false)
})
test('lost response, broken payload and timeout repeat the same transaction exactly', async () => {
  const body = JSON.stringify({ action: { op: 'collect' }, key: crypto.randomUUID(), version: 14 })
  const ledger = new Set()
  let n = 0
  const r = await request(
    '/api/island',
    { method: 'POST', body },
    async (_path, init) => {
      n++
      assert.equal(init.body, body)
      ledger.add(JSON.parse(init.body).key)
      if (n === 1) throw Error('lost packet')
      if (n === 2) return new Response('{"sta')
      if (n === 3)
        return new Promise((_, reject) =>
          init.signal.addEventListener('abort', () => reject(Error('timeout'))),
        )
      return Response.json({ version: 15 })
    },
    1,
    30,
  )
  assert.equal((await r.json()).version, 15)
  assert.equal(ledger.size, 1)
  assert.equal(n, 4)
  let tries = 0
  const failed = await request(
    '/api/island',
    {},
    async () => {
      tries++
      return Response.json({ error: 'conflict' }, { status: 409 })
    },
    1,
  )
  assert.equal(failed.status, 409)
  assert.equal(tries, 1)
})
test('assets really fit the declared delivery limit and byte count', async () => {
  for (const [key, row] of Object.entries(media)) {
    if (key.endsWith('.mp3')) continue
    let edge = 0,
      last = ''
    for (let n = 0; n < limits.length; n++) {
      const url = variant(key, n).split('?')[0]
      if (last !== url) {
        const data = await readFile('public' + url)
        const meta = await sharp(data).metadata()
        edge = Math.max(meta.width, meta.height)
        assert.equal(data.length, row[n + 2] || row[1], key)
        last = url
      }
      assert.ok(edge <= limits[n], key + ' ' + edge)
    }
  }
})
