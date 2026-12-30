import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {
  grid,
  project,
  initial,
  storage,
  capacity,
  hourly,
  upgradeCost,
  pending,
  tileArt,
} from '../game/island.ts'
import { terrain, wideZoom, additions, markerVisible } from '../game/landscape.ts'
import { openIsland, apply } from '../game/commands.ts'
import { availableParents, breedingReason } from '../game/breeding.ts'
import { sprite, egg, names } from '../game/lore.ts'
import { begin, turn } from '../game/combat.ts'
const art = (k) => sharp(new URL('../public/art/' + k + '.webp', import.meta.url).pathname)
const now = 1750000000000
test('cada canto de cada célula utilizável cai em relva opaca, inclusive na expansão', async () => {
  const { data, info } = await art('isle').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  assert.equal(width / height, terrain.width / terrain.height)
  let total = 0
  for (const c of grid(initial(true, now)))
    if (c.state !== 4) {
      for (const i of [0, 1])
        for (const j of [0, 1]) {
          const p = project(c.x + i, c.y + j)
          const x = Math.round(((terrain.x + (p.x - 768) / terrain.scale) * width) / terrain.width),
            y = Math.round(((terrain.y + (p.y - 451) / terrain.scale) * height) / terrain.height)
          const idx = (x + y * width) * 4
          assert.ok(
            data[idx + 3] >= 250 && data[idx + 1] > data[idx + 2] && data[idx + 1] >= 0.95 * data[idx],
            [x, y, data.slice(idx, idx + 4).join('/')].join(','),
          )
          total++
        }
    }
  assert.equal(total, 14000)
  assert.equal(data[3], 0)
  for (const [w, h] of [
    [320, 568],
    [360, 740],
    [430, 932],
    [1363, 936],
  ]) {
    const ratio = (wideZoom(w, h) * terrain.width * terrain.scale) / w
    assert.ok(ratio >= 0.75 && ratio <= 0.9)
  }
})
test('sprites de todos os tipos, níveis, estágios, ovos e atlas decodificam', async () => {
  const keys = new Set(['sky', 'panel', 'casts', 'arena'])
  for (let e = 0; e < 12; e++)
    for (let kind = 0; kind < 13; kind++) {
      const b = { kind, element: e, level: 5 }
      keys.add(tileArt(b))
      for (const a of additions(b)) keys.add(a.k)
    }
  for (let j = 0; j < 16; j++) keys.add('act' + j)
  for (const i of names.keys()) {
    for (const level of [1, 3, 6]) keys.add(sprite(i, level))
    keys.add(egg(i))
  }
  for (const k of keys) {
    const d = await art(k).resize(32, 32).ensureAlpha().raw().toBuffer()
    assert.ok(
      d.some((v, i) => i % 4 === 3 && v > 190),
      k,
    )
  }
  assert.deepEqual((({ width, height }) => [width, height])(await art('casts').metadata()), [
    288 * 4,
    288 * 7,
  ])
})
test('marcador só aparece quando a base já foi desenhada, visível e legível', () => {
  const ok = (painted, x, y, width) => markerVisible(painted, { x, y }, 360, 740, width)
  assert.equal(ok(false, 110, 110, 80), false)
  assert.equal(ok(true, 110, 817, 90), false)
  assert.equal(ok(true, 500, 110, 90), false)
  assert.equal(ok(true, 110, 110, 12), false)
  assert.ok(ok(true, 110, 110, 90))
})
test('melhoria e coleta respeitam a prévia e o limite original', () => {
  let s = initial(false, now)
  for (let level = 1; level <= 5; level++) {
    const b = s.buildings[0],
      id = b.id
    assert.equal(b.level, level)
    assert.equal(hourly(b), 1200 * level)
    assert.equal(storage, 250)
    assert.equal(capacity(b), 3 + Math.floor((level - 1) / 2))
    assert.equal(additions(b).length, level - 1)
    const gold = s.gold
    if (level === 5) {
      assert.throws(() => apply(s, { op: 'upgrade', id }, now))
      break
    }
    const earned = pending(b, now)
    s = apply(s, { op: 'upgrade', id }, now)
    assert.equal(s.gold, gold + earned - upgradeCost(b))
    assert.equal(pending(s.buildings[0], now), 0)
    assert.throws(() => apply(s, { op: 'collect', id }, now))
  }
})
test('cruzamento só avança com dois adultos válidos e preserva o ovo após recarga', () => {
  const s = openIsland('vale', now),
    parents = s.animals.slice(0, 2),
    ids = parents.map((a) => a.id)
  const action = { op: 'breed', ids }
  assert.match(breedingReason(s, parents, now), /nível 6/)
  parents.forEach((p) => (p.level = 6))
  assert.equal(breedingReason(s, parents, now), '')
  assert.throws(() => apply(s, { ...action, ids: ids.concat('x') }, now))
  assert.throws(() => apply(s, { ...action, ids: [ids[0], ids[0]] }, now))
  const away = { ...s, trip: { id: ids[1] } }
  assert.ok(!availableParents(away).includes(parents[1]))
  assert.throws(() => apply(away, action, now))
  assert.throws(() => apply({ ...s, gold: 59 }, action, now))
  const saved = JSON.parse(JSON.stringify(apply(s, action, now, () => 0)))
  assert.equal(saved.gold, s.gold - 60)
  assert.equal(saved.eggs.length, 1)
  assert.match(breedingReason(saved, parents, now), /formação/)
  assert.throws(() => apply(saved, action, now + 14999))
  assert.match(breedingReason({ ...s, eggs: Array(4).fill(saved.eggs[0]) }, parents, now), /Fila cheia/)
  assert.equal(breedingReason(saved, parents, now + 15000), '')
})
test('servidor registra o tipo de ataque, dano efetivo e crítico para a animação', () => {
  for (let skill = 0; skill <= 2; skill++) {
    const f = begin(
      [0, 1, 2].map((species) => ({ species, level: 6 })),
      0,
    )
    const actor = f.actor,
      hp = f.units[3].hp
    f.units[actor].charge = 2
    assert.ok(turn(f, 3, skill, false, 0))
    assert.equal(f.skill, skill)
    assert.ok(f.critical)
    assert.equal(f.damage, hp - f.units[3].hp)
    assert.equal(f.source, actor)
  }
})
