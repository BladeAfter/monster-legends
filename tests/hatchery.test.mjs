import test from 'node:test'
import assert from 'node:assert/strict'
import { initial } from '../game/island.ts'
import { apply } from '../game/commands.ts'
import { eggAt, progress } from '../game/hatchery.ts'
import { additions } from '../game/landscape.ts'
import { configurePacks, incubation, packs, quote } from '../game/market.ts'
import { market } from '../game/lore.ts'
import { division, seasonKey, delta } from '../game/league.ts'
import { existsSync, readFileSync } from 'node:fs'
const t = 2010000000
const island = () => initial(false, t)
const lab = (s) => s.buildings.find((b) => b.kind === 4)
const cmd = (s, op, index = 0, nest = 0, dt = 0) => apply(s, { op, index, nest, id: lab(s).id }, t + dt)
test('four independent nests and migration of old eggs without resetting timers', () => {
  let s = island()
  for (let i = 0; i < 4; i++) s = cmd(s, 'buy', i)
  assert.throws(() => cmd(s, 'buy', 0))
  s = cmd(s, 'incubate')
  for (const n of [0, 1, 1.1, -1, 4, '1']) assert.throws(() => cmd(s, 'incubate', 1, n))
  const end = s.eggs[0].end,
    before = s.gold
  delete s.eggs[0].started
  delete s.eggs[0].nest
  for (let i = 1; i < 4; i++) {
    s = cmd(s, 'upgrade')
    s = cmd(s, 'incubate', i, i)
    assert.equal(additions(lab(s)).length, i)
    assert.equal(eggAt(s, lab(s), i), i)
  }
  s = JSON.parse(JSON.stringify(s))
  assert.equal(end, s.eggs[0].end)
  assert.equal(before - s.gold, 480)
  assert.throws(() => cmd(s, 'upgrade'))
  assert.equal(eggAt(s, lab(s), 0), 0)
  for (let j = 0; j <= 4; j++) assert.equal(progress(s.eggs[0], t + 5000 * j), j / 4)
  assert.throws(() => cmd(s, 'birth', 0, 0, 19999))
  assert.throws(() => cmd(s, 'birth', 1, 0, 90000))
  s = cmd(s, 'birth', 0, 0, 90000)
  assert.throws(() => cmd(s, 'birth', 0, 0, 90000))
  assert.equal(s.eggs.length, 3)
  assert.equal(eggAt(s, lab(s), 1), 0)
})
test('safe reserve even without a home', () => {
  let s = cmd(cmd(island(), 'buy', 2), 'incubate')
  assert.throws(() => cmd({ ...s, gems: 0 }, 'speed'))
  const gems = s.gems
  s = cmd(s, 'speed')
  assert.equal(s.gems, gems - 1)
  assert.throws(() => cmd(s, 'speed'))
  s = cmd(s, 'birth')
  const p = s.animals.at(-1)
  assert.equal(p.species, 2)
  assert.equal(p.home, undefined)
  assert.throws(() => apply(s, { op: 'relocate', id: p.id, home: 'origin-0' }, t))
  assert.throws(() => cmd(s, 'birth'))
  assert.equal(s.eggs.length, 0)
  assert.equal(s.animals.length, 3)
})
test('independent timers and compatible placement', () => {
  let s = cmd(cmd(cmd(island(), 'buy', 1), 'buy', 0), 'upgrade')
  s = cmd(cmd(s, 'incubate'), 'incubate', 1, 1)
  const end = s.eggs[1].end
  s = cmd(cmd(s, 'speed'), 'birth')
  assert.equal(s.eggs[0].end, end)
  assert.throws(() => cmd(s, 'birth', 0, 1))
  const id = s.animals.at(-1).id
  const n = apply(s, { op: 'relocate', id, home: 'origin-1' }, t)
  assert.equal(n.animals.at(-1).home, 'origin-1')
})
test('18 distinct pieces of resource art and real trades', () => {
  assert.equal(
    new Set(packs.map((p) => readFileSync('public/art/' + p.art + '.webp').toString('base64'))).size,
    18,
  )
  packs.forEach((p, index) => {
    const s = { ...island(), gems: 500, essence: 500 }
    const n = apply(s, { op: 'exchange', index }, t)
    assert.equal(n[['gold', 'food', 'gems'][p.resource]], s[['gold', 'food', 'gems'][p.resource]] + p.amount)
  })
})
test('operator rules and server quotes', () => {
  const x = configurePacks('{"coins0":{"amount":300,"price":2},"fruit0":false,"jewels1":{"price":-4}}')
  assert.notEqual(quote(packs[0]), quote(x[0]))
  assert.equal(x[6].active, false)
  assert.equal(x[13].active, false)
  assert.throws(() => apply(island(), { op: 'exchange', index: 6 }, t, () => 0, x))
})
test('original prices stay fixed and all 24 eggs follow the duration table', () => {
  assert.deepEqual(market.slice(0, 12), [125, 125, 150, 225, 275, 300, 480, 500, 860, 1100, 640, 925])
  assert.equal(market.length, 24)
  market.forEach((price, i) => {
    const s = cmd(cmd(island(), 'buy', i), 'incubate')
    assert.equal(s.eggs[0].end - t, incubation(i))
    assert.equal(s.gold, 5000 - price)
  })
})
test('all sanctuary assets present', () => {
  for (const name of [
    'dawn.webp',
    'dawn-tall.webp',
    'dawn.mp3',
    'nest.mp3',
    'cradle.webp',
    'seal-0.webp',
    'seal-1.webp',
  ])
    assert.ok(existsSync('public/art/' + name))
})
test('UTC season, divisions, symmetric points', () => {
  assert.equal(division(-4), 0)
  assert.equal(division(1810), 5)
  assert.equal(seasonKey(Date.UTC(2026, 1, 1)), '2026-02')
  assert.equal(delta(1100, 1100, true), -delta(1100, 1100, false))
})
