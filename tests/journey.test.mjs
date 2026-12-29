import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apply, openIsland } from '../game/commands.ts'
import { journal, ends, instruction } from '../game/academy.ts'
import { achievements, regions } from '../game/journey.ts'
import { exercise, attempt } from '../game/practice.ts'
import { kingdom, phase, full } from '../game/architect.ts'
import { village, grid, suggest, cost } from '../game/island.ts'
import { names, market, crops, sprite, egg, skills, elements, tier } from '../game/lore.ts'
import { skeleton } from '../game/anatomy.ts'

const start = 2_000_000
test('Academia · 15 ações, dois sentidos de zoom, pausas e graduação com resgates únicos', () => {
  let s = openIsland('aurora', start),
    now = start
  const run = (op, params = {}) => {
    s = apply(s, { op, ...params }, now, () => 0.8)
    return journal(s).step
  }
  const lesson = (index, id) => run('lesson', { index, id })
  const id = s.animals[0].id
  assert.throws(() => run('learn', { index: 0 }))
  assert.throws(() => run('profile', { index: 0, honor: 9 }))
  assert.equal(lesson(4), 0)
  run('pause')
  assert.equal(lesson(0), 0)
  run('pause')
  assert.equal(lesson(0), 1)
  assert.equal(lesson(1), 1)
  assert.equal(lesson(1), 1)
  assert.equal(lesson(2), 2)
  assert.equal(lesson(3, s.animals[1].id), 2)
  assert.equal(lesson(3, id), 3)
  assert.equal(run('collect', { id: s.animals[0].home }), 4)
  assert.throws(() => run('build', { piece: village[0] }))
  assert.equal(run('build', { piece: suggest(s, { kind: 2, element: 2, x: 24, y: 6 }), architect: true }), 5)
  const water = s.buildings.at(-1).id
  assert.equal(run('build', { piece: suggest(s, village[8]), architect: true }), 6)
  const field = s.buildings.at(-1)
  assert.equal(run('plant', { id: field.id, index: 0 }), 6)
  assert.throws(() => run('collect', { id: field.id }))
  now += 15000
  assert.equal(run('collect', { id: field.id }), 7)
  assert.equal(run('feed', { id }), 8)
  assert.equal(run('feed', { id }), 9)
  assert.equal(run('buy', { index: 2 }), 10)
  assert.equal(run('incubate', { index: 0, nest: 0, id: s.buildings[3].id }), 10)
  now = s.eggs[0].end
  assert.equal(run('hatch', { id: water, index: 0 }), 11)
  run('start', { ids: s.animals.map((a) => a.id), index: 0 })
  while (s.fight.actor >= 3 && !s.fight.result) run('turn', { auto: true })
  assert.equal(run('turn', { skill: 0, index: 3 }), 12)
  run('finish')
  assert.equal(run('trip', { id, index: 0 }), 13)
  assert.equal(lesson(4), 14)
  assert.equal(run('unlock', { index: 0 }), 15)
  assert.ok(achievements(s)[9].ok)
  run('profile', { index: 0, honor: 9 })
  const before = s.food
  for (const index of ends.keys()) run('learn', { index })
  assert.equal(s.food, before + 90)
  run('present', { index: 2 })
  run('language', { auto: true })
  run('setting', { index: 4, auto: true })
  run('restart')
  s = JSON.parse(JSON.stringify(s))
  assert.equal(journal(s).best, 15)
  assert.equal(journal(s).step, 0)
  assert.equal(journal(s).flags[4], true)
  assert.match(instruction(journal(s)), /Drag/)
  assert.deepEqual(journal(s).seen, [2])
  assert.equal(s.honor, 9)
  for (const index of ends.keys()) assert.throws(() => run('learn', { index }))
  assert.equal(s.food, before + 90)
})
test('Treino livre · nove exercícios isolados, colisão, pais diferentes, vantagem e nascimento', () => {
  const routes = [
    [0, 0, 0, 0],
    [13, 0],
    [1, 0, 0],
    [0, 0],
    [0, 1, 0, 0],
    [1, 1],
    [0, 0],
    [1, 2],
    [2, 0],
  ]
  for (const [c, path] of routes.entries()) {
    const original = exercise(c)
    const before = structuredClone(original)
    const complete = path.reduce((r, i) => attempt(r, i), original)
    assert.deepEqual(original, before)
    assert.ok(complete.result)
    assert.equal(attempt(complete), complete)
    assert.equal(complete.island.academy?.best ?? 0, 0)
    if (c === 5) assert.match(complete.result, /Água vence Fogo/)
    if (c === 4) assert.equal(complete.island.animals.length, 3)
  }
  assert.throws(() => attempt(attempt(exercise(1), 0)))
  assert.throws(() => attempt(attempt(exercise(4), 0), 0))
  const tooYoung = attempt(exercise(4), 0)
  tooYoung.island.animals[0].level = 5
  assert.throws(() => attempt(tooYoung, 1))
})
test('Fazenda · 5 fases, preço agregado, canteiros livres e colheita única', () => {
  const v = openIsland('vale', start)
  assert.throws(() => apply(v, { op: 'sow', index: 0, nest: 3 }, start))
  const s = apply(v, { op: 'sow', index: 0, nest: 4 }, start)
  const f = s.buildings.find((t) => t.kind === 3)
  assert.equal(v.gold - s.gold, 4 * crops[0].price)
  for (let i = 0; i < 5; i++) assert.equal(phase(f, start + i * 3750), i)
  assert.throws(() => apply(s, { op: 'harvest' }, start + 14999))
  const n = apply(s, { op: 'harvest' }, start + 15000)
  assert.equal(n.food, v.food + 4 * crops[0].yield)
  assert.throws(() => apply(n, { op: 'harvest' }, start + 15000))
})
test('Visão do Reino · plano editável, quotas, recusa de colisões e oito habitats reais', () => {
  let s = openIsland('aurora', start)
  const original = structuredClone(s)
  const { plans } = kingdom(s, [village[2], village[2], village[12]])
  assert.deepEqual(s, original)
  assert.equal(plans.length, 32)
  assert.equal(plans.filter((t) => t.pinned).length, 1)
  for (const piece of plans) {
    const gold = s.gold
    s = apply(s, { op: 'build', piece, architect: true }, start)
    assert.equal(s.gold, gold - cost[piece.kind])
  }
  assert.equal(s.buildings.filter((t) => t.kind === 2).length, 8)
  assert.ok(full(s, 2))
  assert.equal(kingdom(s, [suggest(s, village[2])]).plans.length, 0)
  assert.throws(() => apply(s, { op: 'build', architect: true, piece: suggest(s, village[2]) }, start))
  assert.equal(
    grid(s).filter((t) => t.state === 1).length,
    village.reduce((acc, p) => acc + [36, 9, 16, 25, 36, 25, 1, 1][p.kind - 2], 0),
  )
  assert.ok(grid(s).filter((t) => t.state === 0).length > 700)
})
test('Expedição · preserva recompensa, prazo e reserva de ovos', () => {
  const s = openIsland('aurora', start)
  const out = apply(s, { op: 'trip', index: 3, id: s.animals[0].id }, start)
  assert.throws(() => apply(out, { op: 'return' }, out.trip.until - 1))
  const n = apply(out, { op: 'return' }, out.trip.until + 9999, () => 0)
  assert.equal(n.eggs[0].species, regions[3].egg)
  assert.equal(n.records.trips, 1)
  assert.throws(() => apply(n, { op: 'return' }, out.trip.until + 9999))
})
test('Catálogo · 24 ovos e 72 formas exclusivas com arte e dados completos', () => {
  const assets = new Set()
  assert.equal(names.length, 24)
  for (const i of names.keys()) {
    for (const l of [1, 3, 6]) {
      const rig = skeleton(i, l)
      assert.ok(rig.head.every(Number.isFinite))
      for (const pair of rig.legs) assert.ok(pair.every(Number.isFinite))
    }
    assert.ok(market[i] > 0 && skills[i].length >= 2 && elements[i].length && tier[i] >= 0)
    for (const k of [egg(i), sprite(i, 1), sprite(i, 3), sprite(i, 6)]) {
      const b = readFileSync(new URL('../public/art/' + k + '.webp', import.meta.url))
      assert.equal(b.subarray(8, 12).toString(), 'WEBP')
      assets.add(b.toString('base64'))
    }
  }
  assert.equal(assets.size, 96)
})
