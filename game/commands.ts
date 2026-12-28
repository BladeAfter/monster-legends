import { eggAt, unlocked, nestOf, hatchMax, speedCost } from './hatchery.ts'
import { currencies, incubation, packs, offer } from './market.ts'
import { availableParents, breedingReason, breedCost, formTime, eggLimit } from './breeding.ts'
import {
  type Piece,
  type Building,
  type Island,
  initial,
  village,
  reject,
  cost,
  grid,
  room,
  roads,
  reasons,
  pending,
  maxLevel,
  upgradeCost,
  TOTAL,
} from './island.ts'
import { market, missions, names, odds, durations, crops } from './lore.ts'
import { begin, turn } from './combat.ts'
export type Action = {
  op: string
  id?: string
  index?: number
  name?: string
  piece?: Piece
  ids?: string[]
  nest?: number
  skill?: number
  auto?: boolean
  home?: string
}
export class Rule extends Error {}
function valid(test: unknown, text = 'Ação indisponível.'): asserts test {
  if (!test) throw new Rule(text)
}
export function apply(
  input: Island,
  a: Action,
  now: number,
  roll = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296,
  catalog = packs,
) {
  valid(a && typeof a.op === 'string')
  valid(!input.fight?.match, 'Conclua o duelo da arena.')
  const s = structuredClone(input),
    i = a.index ?? -1
  valid(Number.isInteger(i))
  const b = s.buildings.find((b) => b.id === a.id),
    p = s.animals.find((p) => p.id === a.id)
  const pay = (v: number) => {
    valid(s.gold >= v, 'Ouro insuficiente.')
    s.gold -= v
  }
  const teach = (n: number) => {
    if (s.guide === n) s.guide++
  }
  const build = (v: Piece) => {
    const err = reject(s, v)
    valid(!err, reasons[err])
    pay(cost[v.kind])
    const t: Building = { id: crypto.randomUUID(), kind: v.kind, x: v.x, y: v.y, level: 1, since: now }
    if (t.kind < 3) {
      t.element = v.element
      const pet = s.animals.find((c) => !c.home && room(s, t, c.species))
      if (pet) pet.home = t.id
      teach(2)
    }
    s.buildings.push(t)
  }
  const available = (id: string) => s.animals.find((a) => a.id === id && a.home && s.trip?.id !== id)
  switch (a.op) {
    case 'build':
      build(a.piece!)
      break
    case 'roads': {
      const arr = roads(s)
      valid(arr.length)
      pay(arr.length * cost[10])
      for (const p of arr) s.buildings.push({ ...p, id: crypto.randomUUID(), level: 1, since: now })
      break
    }
    case 'move': {
      valid(b && a.piece)
      const { x, y } = a.piece,
        err = reject(s, { ...b, x, y }, b.id)
      valid(!err, reasons[err])
      b.x = x
      b.y = y
      break
    }
    case 'clear':
      valid(i >= 0 && i < TOTAL && grid(s)[i].state === 2)
      pay(15)
      s.cleared.push(i)
      break
    case 'unlock':
      valid(i >= 0 && i < 4 && !s.unlocked.includes(i))
      pay(120)
      s.unlocked.push(i)
      teach(9)
      break
    case 'upgrade':
      valid(b && b.kind <= 4 && b.crop === undefined && b.level < (b.kind === 4 ? hatchMax : maxLevel))
      pay(upgradeCost(b))
      s.gold += pending(b, now)
      b.since = now
      b.level++
      break
    case 'collect': {
      valid(b)
      const n = pending(b, now)
      valid(n, 'A produção ainda não está pronta.')
      if (b.kind === 3) {
        s.food += n
        delete b.crop
      } else {
        s.gold += n
        teach(3)
      }
      b.since = now
      break
    }
    case 'plant':
      valid(b?.kind === 3 && crops[i] && b.crop === undefined)
      pay(crops[i].price)
      b.crop = i
      b.since = now
      teach(4)
      break
    case 'favorite':
      valid(p)
      p.favorite = !p.favorite
      break
    case 'rename':
      valid(
        p && typeof a.name === 'string' && /^[a-zA-ZÀ-ÿ0-9 -]{0,16}$/.test(a.name),
        'Use até 16 letras ou números.',
      )
      p.nickname = a.name.trim()
      break
    case 'feed':
      valid(p && p.level < 30, 'Nível máximo.')
      valid(s.food >= p.level * 10, 'Alimentos insuficientes.')
      if (p.level >= 14) {
        valid(s.essence >= 2, 'Você precisa de 2 essências.')
        s.essence -= 2
      }
      s.food -= p.level * 10
      p.xp += 10
      p.level++
      teach(5)
      break
    case 'warehouse': {
      valid(b?.kind === 13)
      const before = s.gold
      for (const home of s.buildings)
        if (home.kind < 3) {
          const amount = pending(home, now)
          if (amount) {
            s.gold += amount
            home.since = now
          }
        }
      valid(s.gold > before, 'Os habitats ainda estão produzindo.')
      teach(3)
      break
    }
    case 'exchange': {
      const pack = catalog[i]
      valid(pack?.active && pack.price > 0 && pack.amount > 0, 'Pacote indisponível.')
      const payWith = currencies[pack.pay],
        receive = currencies[pack.resource]
      valid(s[payWith] >= pack.price, 'Saldo insuficiente.')
      s[payWith] -= pack.price
      s[receive] += pack.amount
      valid(Number.isSafeInteger(s[receive]), 'Limite de saldo atingido.')
      break
    }
    case 'offer':
    case 'buy':
      valid(names[i] && market[i] > 0, 'Ovo indisponível.')
      valid(s.eggs.length < eggLimit, 'Fila cheia. Choque um ovo primeiro.')
      if (a.op === 'offer') {
        const bundle = offer(now)
        valid(
          i === bundle.species && a.id === String(bundle.day) && bundle.day !== (s.dailyOffer ?? -1),
          'Oferta indisponível.',
        )
        pay(bundle.price)
        s.food += bundle.food
        s.dailyOffer = bundle.day
      } else pay(market[i])
      s.eggs.push({ species: i, ready: now })
      break
    case 'breed': {
      valid(Array.isArray(a.ids) && a.ids.length === 2 && a.ids[0] !== a.ids[1], 'Escolha duas criaturas.')
      const parents = availableParents(s)
      const pair = a.ids.map((id) => parents.find((p) => p.id === id))
      const [x, y] = pair
      valid(x && y, 'Escolha criaturas alojadas que não estejam em expedição.')
      const reason = breedingReason(s, [x, y], now)
      valid(!reason, reason)
      pay(breedCost)
      let r = roll()
      const list = odds(x.species, y.species, x.level + y.level)
      const species = (list.find((v) => (r -= v.p) <= 0) ?? list[0]).i
      s.eggs.push({ species, ready: now + formTime, parents: [x.species, y.species] })
      teach(7)
      break
    }
    case 'incubate': {
      const e = s.eggs[i]
      valid(
        b?.kind === 4 && e && now >= e.ready && !e.incubator && e.end === undefined,
        'Incubadora ou ovo indisponível.',
      )
      const n = a.nest ?? 0
      valid(unlocked(b, n), 'Ninho bloqueado.')
      valid(eggAt(s, b, n) < 0, 'Ninho ocupado.')
      e.started = now
      e.nest = n
      e.incubator = b.id
      e.end = now + incubation(e.species)
      break
    }
    case 'speed': {
      const e = s.eggs[i]
      valid(e && (e.end ?? e.ready) > now, 'Esta etapa já terminou.')
      valid(s.gems >= speedCost, 'Gemas insuficientes.')
      s.gems -= speedCost
      if (e.end) e.end = now
      else e.ready = now
      break
    }
    case 'birth':
    case 'hatch': {
      const e = s.eggs[i],
        origin = e && s.buildings.find((t) => t.id === e.incubator)
      valid(
        e?.incubator &&
          origin &&
          unlocked(origin, nestOf(e)) &&
          e.end !== undefined &&
          e.end <= now &&
          now >= e.ready,
        'A incubação ainda não terminou.',
      )
      const home = a.op === 'hatch' ? b : undefined
      if (a.op === 'hatch')
        valid(home && room(s, home, e.species), 'Escolha um lar compatível após a incubação.')
      else valid(origin.id === b?.id && nestOf(e) === a.nest, 'Confira o ninho selecionado.')
      s.animals.push({ species: e.species, level: 1, xp: 0, home: home?.id, id: crypto.randomUUID() })
      if (e.parents) s.genes = [...new Set([...s.genes, e.parents.join('+') + '=' + e.species])]
      s.eggs.splice(i, 1)
      teach(8)
      break
    }
    case 'relocate': {
      const home = s.buildings.find((t) => t.id === a.home)
      valid(home && p && p.id !== s.trip?.id && room(s, home, p.species))
      p.home = home.id
      break
    }
    case 'start': {
      valid(
        !s.fight &&
          missions[i] &&
          (!i || s.stars[i - 1]) &&
          Array.isArray(a.ids) &&
          a.ids.length <= 3 &&
          new Set(a.ids).size === a.ids.length,
      )
      const team = a.ids.map((id) => {
        const pet = available(id)
        valid(pet)
        return { species: pet.species, level: pet.level }
      })
      if (!i && s.animals.length === 2 && team.length === 2) team.push({ species: 2, level: 2 })
      valid(team.length === 3, 'Escolha três criaturas alojadas.')
      s.fight = begin(team, i)
      break
    }
    case 'turn': {
      const f = s.fight
      valid(f && !f.result && turn(f, i, a.skill!, !!a.auto, roll()), 'Alvo ou habilidade indisponível.')
      if (String(f.result) === 'win') {
        const r = f.region
        if (!s.stars[r] && s.eggs.length < eggLimit) {
          f.egg = missions[r].egg
          s.eggs.push({ species: f.egg, ready: now })
        }
        s.stars[r] = Math.max(f.stars, s.stars[r])
        s.gold += 100 + r * 60
        s.food += 80 + r * 30
        s.essence += f.stars
        teach(6)
      }
      break
    }
    case 'finish':
      valid(s.fight)
      delete s.fight
      break
    case 'trip':
      valid(p && available(p.id) && !s.fight && !s.trip && durations[i])
      s.trip = { id: p.id, rate: i + 1, until: now + 60000 * durations[i] }
      break
    case 'return':
      valid(s.trip && now >= s.trip.until)
      s.food += 85 * s.trip.rate
      s.gold += 140 * s.trip.rate
      s.essence += s.trip.rate
      delete s.trip
      break
    case 'prize':
      valid(new Set(s.animals.map((p) => p.species)).size >= [1, 5, 12][i] && !s.claims.includes(i))
      s.claims.push(i)
      s.gold += [150, 300, 1000][i]
      break
    case 'guide':
      valid(i === s.guide && [0, 1].includes(i))
      teach(i)
      break
    case 'pause':
      s.paused = !s.paused
      break
    default:
      throw new Rule('Operação inválida.')
  }
  if (['build', 'upgrade'].includes(a.op)) {
    s.xp += 5
    if (s.xp >= 100) {
      s.xp -= 100
      s.level++
    }
  }
  grid(s)
  s.version++
  return s
}

// Only new test islands receive this layout. No inventory is shared with Aurora.
export function openIsland(slot: 'aurora' | 'vale', now: number) {
  let s = initial(slot === 'vale', now)
  if (slot === 'aurora') return s
  for (const piece of village) s = apply(s, { op: 'build', piece }, now)
  s = apply(s, { op: 'roads' }, now)
  for (const [species, element] of [
    [8, 3],
    [9, 6],
    [10, 6],
    [11, 1],
  ]) {
    const home = s.buildings.find((b) => b.element === element && room(s, b, species))
    if (home) s.animals.push({ id: 'pet-' + species, species, home: home.id, level: 1, xp: 0 })
  }
  // A new database row starts at version zero, regardless of template size.
  return { ...s, version: 0 }
}
