import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initial,
  grid,
  cells,
  village,
  reject,
  inverse,
  project,
  roads,
  migrate,
  pending,
  key,
  CORE,
  SIDE,
  MARGIN,
} from '../game/island.ts'
import { apply } from '../game/commands.ts'
import { params, odds, stage } from '../game/lore.ts'
import { createHmac } from 'node:crypto'
import { telegramUser } from '../game/telegram.ts'
const t = 1234567890000
const game = (test = false) => {
  let state = initial(test, t)
  return {
    get s() {
      return state
    },
    run(op, a = {}, time = t) {
      state = apply(state, { op, ...a }, time, () => 0)
      return state
    },
  }
}
test('40 × 40 livres no centro, quatro setores e 3.500 após a limpeza', () => {
  const a = initial(false, t)
  a.buildings = []
  assert.equal(grid(a).length, 3600)
  assert.equal(grid(a).filter((c) => !c.state).length, 1600)
  assert.equal(grid(initial(true, t)).filter((c) => !c.state).length, 3484)
  const g = game(true)
  for (const c of grid(g.s)) if (c.state === 2) g.run('clear', { index: key(c.x, c.y) })
  assert.equal(grid(g.s).filter((c) => !c.state).length, 3500)
})
test('oito habitats grandes, quatro fazendas, incubadora, santuário, duas especiais e 20 decorações', () => {
  const g = game(true),
    used = new Set()
  for (const piece of village) {
    assert.equal(reject(g.s, piece), 0)
    for (const c of cells(piece)) {
      const k = key(c.x, c.y)
      assert.ok(!used.has(k))
      used.add(k)
    }
    g.run('build', { piece })
  }
  assert.equal(used.size, 446)
  assert.equal(g.s.buildings.length, 36)
  assert.equal(grid(g.s).filter((c) => !c.state).length, 3038)
  assert.equal(roads(g.s).length, 148)
  g.run('roads')
  assert.equal(grid(g.s).filter((c) => !c.state).length, 2890)
  assert.deepEqual(grid(JSON.parse(JSON.stringify(g.s))), grid(g.s))
  assert.throws(() => g.run('roads'))
})
test('terceiro habitat no nível 1, rejeição de colisão e de terreno inválido', () => {
  const g = game()
  g.run('build', { piece: village[2] })
  assert.equal(g.s.buildings.filter((b) => b.kind < 3).length, 3)
  assert.equal(reject(g.s, village[0]), 1)
  for (const [x, y, expect] of [
    [-10, 5, 2],
    [-3, 8, 3],
    [-10, -10, 4],
    [-11, 1, 4],
    [1.5, 15, 4],
  ])
    assert.equal(reject(g.s, { kind: 8, x, y }), expect)
})
test('movimento conserva produção e id', () => {
  const g = game(),
    b = g.s.buildings[0]
  g.run('move', { id: b.id, piece: { x: 2, y: 9 } })
  assert.equal(g.s.buildings[0].id, b.id)
  assert.equal(g.s.buildings[0].since, b.since)
})
test('nível e dinheiro não são aceitos do cliente', () => {
  const g = game()
  g.s.gold = 0
  assert.throws(() => g.run('build', { piece: { ...village[2], cost: 0 }, gold: 9999 }))
  assert.equal(g.s.gold, 0)
})
test('abertura de setor e remoção de obstáculo', () => {
  const g = game()
  g.run('unlock', { index: 3 })
  g.run('clear', { index: key(-10, 5) })
  assert.equal(grid(g.s)[key(-10, 5)].state, 0)
  assert.throws(() => g.run('clear', { index: key(-10, 5) }))
})
test('projeção isométrica reversível', () => {
  for (let x = -MARGIN; x < CORE + MARGIN; x++)
    for (let y = -MARGIN; y < CORE + MARGIN; y++) {
      const p = project(x + 0.5, y + 0.5),
        q = inverse(p.x, p.y)
      assert.equal(Math.floor(q.x), x)
      assert.equal(Math.floor(q.y), y)
    }
})
test('migração de cópia v1 preserva progresso e vínculos', () => {
  const a = initial(false, t)
  a.schema = 1
  a.buildings[0].x = -5
  a.eggs.push({ species: 3, ready: t })
  const old = structuredClone(a),
    s = migrate(a)
  grid(s)
  assert.deepEqual(a, old)
  assert.deepEqual(s.animals, a.animals)
  assert.deepEqual(s.eggs, a.eggs)
  assert.deepEqual(migrate(s), s)
  assert.throws(() => migrate({ ...a, schema: 9 }))
})
test('alimentação e evolução nas duas espécies, custo real e teto', () => {
  const g = game()
  for (const a of g.s.animals)
    for (let i = 1; i <= 5; i++) {
      const food = g.s.food
      g.run('feed', { id: a.id })
      const v = g.s.animals.find((p) => p.id === a.id)
      assert.equal(v.xp, 10 * i)
      assert.equal(stage(v.level), [0, 0, 1, 1, 1, 2][i])
      assert.equal(g.s.food, food - i * 10)
    }
  assert.deepEqual(params(1, 6), [241, 72, 24, 28, 11])
  assert.equal(g.s.food, 200)
  const a = g.s.animals[0]
  a.level = 14
  assert.throws(() => g.run('feed', { id: a.id }))
  g.s.essence = 2
  a.level = 30
  assert.throws(() => g.run('feed', { id: a.id }))
  a.level = 3
  g.s.food = 0
  assert.throws(() => g.run('feed', { id: a.id }))
})
test('ouro, plantio e colheita sem duplicação', () => {
  const g = game(),
    v = g.s.buildings[0],
    id = g.s.buildings[2].id
  assert.ok(pending(v, t) > 0)
  g.run('collect', { id: v.id })
  assert.throws(() => g.run('collect', { id: v.id }))
  g.run('plant', { id, index: 0 })
  assert.throws(() => g.run('collect', { id }, t + 14000))
  assert.equal(g.run('collect', { id }, t + 15000).food, 535)
  assert.throws(() => g.run('collect', { id }, t + 20000))
})
test('cruzamento, incubação e nascimento único', () => {
  const g = game(),
    ids = g.s.animals.map((p) => p.id)
  g.run('build', { piece: village[13] })
  assert.throws(() => g.run('breed', { ids }))
  for (const id of ids) for (let l = 1; l < 6; l++) g.run('feed', { id })
  g.run('breed', { ids })
  const id = g.s.buildings[3].id
  assert.throws(() => g.run('incubate', { id, index: 0 }))
  g.run('incubate', { id, index: 0 }, t + 15000)
  const home = g.s.animals[0].home
  assert.throws(() => g.run('hatch', { id: home, index: 0 }, t + 20000))
  assert.throws(() => g.run('hatch', { id, index: 0 }, t + 90000))
  g.run('hatch', { id: home, index: 0 }, t + 90000)
  assert.equal(g.s.animals.length, 3)
  assert.throws(() => g.run('hatch', { id: home, index: 0 }, t + 90000))
})
test('campanha, recompensas e expedição', () => {
  const g = game(),
    ids = g.s.animals.map((a) => a.id)
  for (const id of ids) for (let l = 1; l < 6; l++) g.run('feed', { id })
  assert.throws(() => g.run('start', { index: 1, ids }))
  g.run('start', { index: 0, ids })
  assert.equal(g.s.fight.units.length, 6)
  for (let i = 0; i < 90 && !g.s.fight.result; i++) g.run('turn', { auto: true })
  assert.equal(g.s.fight.result, 'win')
  assert.equal(g.s.eggs.length, 1)
  assert.throws(() => g.run('turn', { auto: true }))
  g.run('finish')
  g.run('trip', { index: 0, id: ids[0] })
  assert.throws(() => g.run('return'))
  g.run('return', {}, t + 1800001)
  assert.throws(() => g.run('return', {}, t + 1800002))
})
test('probabilidades de todas as combinações', () => {
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      assert.ok(Math.abs(1 - odds(i, j, 12).reduce((n, a) => n + a.p, 0)) < 1e-9)
})
test('assinatura Telegram e recusa de sessão alterada ou expirada', async () => {
  const token = 'mock-token',
    user = JSON.stringify({ id: 123 }),
    auth_date = t / 1000
  const secret = createHmac('sha256', 'WebAppData').update(token).digest()
  const hash = createHmac('sha256', secret)
    .update('auth_date=' + auth_date + '\nuser=' + user)
    .digest('hex')
  const data = new URLSearchParams({ user, hash, auth_date }).toString()
  assert.equal(await telegramUser(data, token, t), 'tg:123')
  for (const [raw, when] of [
    [data, t + 3600001],
    [data + '&hash=' + hash, t],
    [data.replace('123%7D', '999%7D'), t],
    ['', t],
  ])
    assert.equal(await telegramUser(raw, token, when), null)
})
import { isDragon, travel } from '../game/motion.ts'
import { existsSync } from 'node:fs'
test('Pyro e Aquaris têm caminhada, decolagem, voo e pouso nas três idades', () => {
  for (const id of [9, 23])
    for (const level of [1, 3, 6]) {
      assert.ok(isDragon(id))
      const cycle = Array.from({ length: 720 }, (_, i) => travel(id, level, i / 60))
      const poses = new Set(cycle.map((p) => p.key))
      assert.equal(poses.size, 1)
      assert.ok(new Set(cycle.map((a) => Math.floor(a.wing * 20))).size >= 19)
      for (const k of poses) assert.ok(existsSync('public/art/' + k + '.webp'))
      assert.ok(Math.max(...cycle.map((p) => p.height)) > 0.5)
      assert.equal(cycle[0].height, 0)
      assert.equal(cycle.at(-1).height, 0)
      for (let i = 1; i < cycle.length; i++) assert.ok(Math.abs(cycle[i].r - cycle[i - 1].r) < 0.024)
    }
})

import { roam, winged } from '../game/motion.ts'
import { names } from '../game/lore.ts'
import { skeleton } from '../game/anatomy.ts'
test('passos articulados, pausas e voo nas 72 combinações de idade e espécie', () => {
  for (let id = 0; id < names.length; id++)
    for (const l of [1, 3, 6]) {
      const poses = new Set(),
        cycle = Array.from({ length: 1600 }, (_, j) => roam(id, l, 6, 0, 1, j / 30, 8))
      for (const a of cycle) poses.add(a.pose)
      const model = skeleton(id, l)
      assert.ok(model.head.length >= 8 && (model.legs.length >= 2 || [2, 6, 13, 16, 18, 19, 21].includes(id)))
      const walk = cycle.filter((p) => p.walk > 0.99 && !p.flight)
      assert.ok(walk.length > 100)
      assert.ok(walk.every((p) => p.jump === 0))
      assert.ok(cycle.every((p) => p.flight || p.jump === 0))
      assert.ok(cycle.some((p) => p.sniff > 0.9))
      assert.ok(cycle.some((p) => p.turning > 0.9))
      assert.ok(Math.max(...cycle.map((p) => p.x)) - Math.min(...cycle.map((p) => p.x)) > 100)
      for (const [index, , , , , left, right] of model.legs) {
        assert.ok(left < right)
        assert.ok(walk.some((p) => p.paws[index].lift > 0.03))
        assert.ok(walk.some((p) => p.paws[index].planted && !p.paws[index].lift))
      }
      assert.ok(walk.every((p) => p.paws[2].planted || p.paws[3].planted))
      assert.equal(
        cycle.some((p) => p.jump > 0),
        winged(id),
      )
      if (winged(id)) assert.ok(model.wing && new Set(cycle.map((a) => a.wing)).size > 100)
      const still = roam(id, l, 6, 0, 1, 500, 1, true)
      assert.deepEqual(still, roam(id, l, 6, 0, 1, 800, 1, true))
      assert.ok(!still.jump && !still.walk && !still.flight && !still.blink)
      for (const k of poses) assert.ok(existsSync('public/art/' + k + '.webp'), k)
      for (const k of ['blink', 'active', 'sleep', 'play'])
        assert.ok(
          cycle.some((a) => a[k]),
          names[id] + ': ' + k,
        )
      assert.equal(
        cycle.some((a) => a.flight),
        winged(id),
      )
    }
})
test('1 a 3 moradores permanecem dentro de cada habitat e respondem aos vizinhos', () => {
  for (let id = 0; id < names.length; id++)
    for (let n = 4; n <= 6; n++)
      for (let count = 1; count <= 3; count++) {
        let social = false
        for (let i = 0; i < count; i++)
          for (let j = 0; j < 480; j++) {
            const a = roam(id, 6, n, i, count, j / 12, 3)
            assert.ok((Math.abs(a.x) + a.sz * 0.5) / 21.4 + Math.abs(a.y) / 10.4 < n)
            assert.ok(a.sz <= n * 40 * 0.3 && a.sz >= n * 40 * 0.2)
            for (const lv of [1, 3]) {
              const young = roam(id, lv, n, i, count, j / 12, 3)
              assert.ok(a.sz > young.sz)
              assert.ok((Math.abs(young.x) + young.sz * 0.5) / 21.4 + Math.abs(young.y) / 10.4 < n)
            }
            if (a.social > 0.9) social = true
          }
        assert.equal(social, count > 1)
      }
})
test('migração de 32 × 32, inclusive ovos, produção, caminhos e obstáculos', () => {
  const g = initial(false, t)
  g.schema = 2
  g.cleared = [5 * 32]
  g.eggs.push({ species: 4, ready: t + 12000 })
  g.buildings[0].x = 9
  g.buildings[0].y = 16
  g.buildings[1].x = 16
  g.buildings[1].y = 9
  g.buildings.push(
    { x: 3, y: 3, kind: 6, since: t, id: 'castle', level: 2 },
    { x: 8, y: 0, kind: 10, since: t, id: 'path', level: 1 },
  )
  const copy = structuredClone(g),
    result = migrate(g)
  assert.deepEqual(g, copy)
  assert.equal(result.schema, 3)
  for (const k of [
    'animals',
    'gold',
    'food',
    'gems',
    'essence',
    'level',
    'xp',
    'eggs',
    'guide',
    'stars',
    'genes',
  ])
    assert.deepEqual(result[k], g[k])
  assert.deepEqual(result.cleared, [key(-10, 5)])
  for (const b of g.buildings) {
    const moved = result.buildings.find((o) => o.id === b.id)
    assert.equal(moved.since, b.since)
    assert.equal(moved.level, b.level)
  }
  grid(result)
})

import { openIsland } from '../game/commands.ts'
import { elements } from '../game/lore.ts'
test('a vila de teste tem 12 moradores compatíveis e fica separada da ilha inicial', () => {
  const a = openIsland('aurora', t),
    v = openIsland('vale', t)
  assert.equal(a.animals.length, 2)
  assert.equal(a.gold, 5000)
  assert.equal(a.buildings.length, 4)
  assert.equal(v.version, 0)
  assert.equal(v.gold, 912)
  assert.equal(v.animals.length, 12)
  for (const pet of v.animals)
    assert.ok(elements[pet.species].includes(v.buildings.find((b) => b.id === pet.home).element))
  for (const b of v.buildings) assert.ok(v.animals.filter((p) => p.home === b.id).length <= 3)
  assert.equal(grid(v).filter((c) => c.state === 1).length, 594)
})

test('patas apoiadas ficam no mesmo ponto durante o avanço em ambas as direções', () => {
  for (let id = 0; id < 12; id++)
    for (const level of [1, 3, 6]) {
      let previous
      const direction = new Set()
      for (let j = 0; j < 2400; j++) {
        const p = roam(id, level, 6, 0, 1, j / 60, 0)
        if (previous && p.walk === 1 && previous.walk === 1) {
          for (const k of [0, 1, 2, 3]) {
            if (!p.paws[k].planted || !previous.paws[k].planted) continue
            const contact = (r) => r.x + r.face * r.sz * r.paws[k].x
            assert.ok(Math.abs(contact(p) - contact(previous)) < 1e-5, names[id])
            direction.add(p.face)
          }
        }
        previous = p
      }
      assert.equal(direction.size, 2)
    }
})
