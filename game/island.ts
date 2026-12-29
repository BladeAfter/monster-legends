import { requiredLevel } from './market.ts'
import { el, names, crops, elements } from './lore.ts'
import type { Battle } from './combat.ts'
export type Pet = {
  id: string
  species: number
  level: number
  xp: number
  home?: string
  favorite?: boolean
  nickname?: string
}
export type Pos = { x: number; y: number }
export type Piece = Pos & { kind: number; element?: number }
export type Building = Piece & { id: string; level: number; since: number; crop?: number; lastCrop?: number }
export type Egg = {
  started?: number
  nest?: number
  species: number
  ready: number
  end?: number
  incubator?: string
  parents?: number[]
}
export type Island = {
  schema: number
  version: number
  gold: number
  food: number
  gems: number
  essence: number
  level: number
  xp: number
  unlocked: number[]
  cleared: number[]
  buildings: Building[]
  animals: Pet[]
  eggs: Egg[]
  stars: number[]
  guide: number
  paused: boolean
  genes: string[]
  claims: number[]
  actions: string[]
  fight?: Battle
  offense?: string[]
  defense?: string[]
  arenaStamp?: string
  awards?: { season: string; division: number }[]
  dailyOffer?: number
  academy?: import('./academy.ts').Training
  joined?: number
  avatar?: number
  frame?: number
  honor?: number
  records?: { trips: number; births: number; wins: number; partial: boolean }
  trip?: { id: string; until: number; rate: number }
}
export const types = [
  'Habitat pequeno',
  'Habitat médio',
  'Habitat grande',
  'Fazenda',
  'Incubadora',
  'Santuário da Origem',
  'Castelo',
  'Portal',
  'Jardim',
  'Lanterna',
  'Caminho',
  'Pinheiro',
  'Cerejeira',
  'Armazém real',
  'Centro de treinamento',
  'Estátua de dragão',
  'Fonte mágica',
  'Cristais elementais',
  'Ponte do riacho',
  'Monumento solar',
  'Ruínas ancestrais',
  'Arco do Festival dos Pandas',
]
export const size = [4, 5, 6, 3, 4, 5, 6, 5, 1, 1, 1, 1, 2, 4, 5, 2, 2, 1, 3, 2, 3, 3],
  cost = [120, 190, 280, 100, 230, 260, 350, 300, 8, 8, 1, 12, 18, 450, 550, 65, 90, 35, 55, 110, 85, 120],
  limit = 32
export const tileArt = (p: Piece) =>
  p.kind < 3
    ? 'land' + p.element
    : [
        'b0',
        'b1',
        'b2',
        'b3',
        'b4',
        'b8',
        'e8',
        'e7',
        'e0',
        'e2',
        'furniture0',
        'furniture1',
        'furniture2',
        'furniture3',
        'furniture4',
        'furniture5',
        'relics0',
        'relics1',
        'relics2',
      ][p.kind - 3]
export const label = (p: Piece) => (p.kind < 3 ? 'Habitat de ' + el[p.element!] : types[p.kind])
// Central coordinates stay 0…39. Expansion adds ten rows on each side.
export const CORE = 40,
  MARGIN = 10,
  SIDE = CORE + 2 * MARGIN,
  TOTAL = SIDE * SIDE,
  SCHEMA = 3
export const DX = 21.4,
  DY = 10.4
export const project = (x: number, y: number) => ({ x: 768 + (x - y) * DX, y: 451 + (x + y - CORE) * DY })
export const inverse = (x: number, y: number) => ({
  x: CORE / 2 + ((y - 451) / DY + (x - 768) / DX) / 2,
  y: CORE / 2 + ((y - 451) / DY - (x - 768) / DX) / 2,
})
export const center = (p: Piece) => project(p.x + size[p.kind] / 2, p.y + size[p.kind] / 2)
export const key = (x: number, y: number) => x + MARGIN + (y + MARGIN) * SIDE
export const inside = (v: number) => Number.isInteger(v) && v >= -MARGIN && v < CORE + MARGIN
export const sector = (x: number, y: number) => (y < 0 ? 0 : x >= CORE ? 1 : y >= CORE ? 2 : x < 0 ? 3 : -1)
export const sectors = ['Nordeste', 'Sudeste', 'Sudoeste', 'Noroeste']
export const reasons = [
  'Posição válida',
  'Construção sobreposta',
  'Terreno bloqueado por obstáculo',
  'Setor ainda não desbloqueado',
  'Fora da ilha',
  'Limite de habitats atingido',
  'Recursos insuficientes',
  'Construção inválida',
]
export function cells(p: Piece) {
  const n = size[p.kind]
  return Array.from({ length: n * n }, (_, i) => ({ x: p.x + (i % n), y: p.y + Math.floor(i / n) }))
}
export function grid(s: Island, skip?: string) {
  const mask = Array.from({ length: TOTAL }, (_, i) => {
    const x = (i % SIDE) - MARGIN,
      y = Math.floor(i / SIDE) - MARGIN,
      k = sector(x, y)
    const a = Math.min(x + MARGIN, CORE + MARGIN - 1 - x),
      b = Math.min(y + MARGIN, CORE + MARGIN - 1 - y)
    const cliff = a + b < 6 || (a + b === 6 && Math.min(a, b) < 2)
    const rock = (a === 0 || b === 0) && [5, 15, 24, 34].includes(b === 0 ? x : y) && !s.cleared.includes(i)
    return { x, y, state: cliff ? 4 : rock ? 2 : k < 0 || s.unlocked.includes(k) ? 0 : 3, owner: '' }
  })
  for (const b of s.buildings)
    if (b.id !== skip)
      for (const t of cells(b)) {
        const c = mask[key(t.x, t.y)]
        if (!inside(t.x) || !inside(t.y) || c.state) throw Error('Posição inválida nos dados salvos.')
        c.state = 1
        c.owner = b.id
      }
  return mask
}
export function reject(s: Island, p: Piece, skip?: string, m = grid(s, skip)) {
  if (
    !p ||
    !Number.isInteger(p.kind) ||
    !size[p.kind] ||
    (p.kind < 3 && (!Number.isInteger(p.element) || !el[p.element!]))
  )
    return 7
  if (!skip && s.level < requiredLevel(p.kind)) return 8
  if (!skip && [13, 14].includes(p.kind) && s.buildings.some((b) => b.kind === p.kind)) return 9
  for (const { x, y } of cells(p)) {
    if (!inside(x) || !inside(y)) return 4
    const v = m[key(x, y)].state
    if (v) return v
  }
  if (!skip && p.kind < 3 && s.buildings.filter((b) => b.kind < 3).length >= limit) return 5
  return !skip && s.gold < cost[p.kind] ? 6 : 0
}
export function suggest(s: Island, p: Piece) {
  const m = grid(s),
    a = m
      .filter((t) => !t.state)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
  for (const { x, y } of a) {
    const t = { ...p, x, y }
    if (!reject({ ...s, gold: 1e7 }, t, undefined, m)) return t
  }
  return p
}
const previousPlan: Piece[] = [
  [9, 16],
  [16, 9],
  [9, 2],
  [16, 23],
  [23, 16],
  [16, 2],
  [2, 9],
  [23, 9],
  [4, 24],
  [17, 19],
  [24, 24],
  [17, 16],
  [10, 10],
  [3, 16],
  [3, 3],
  [10, 23],
  [3, 24],
  [3, 26],
  [5, 27],
  [7, 25],
  [7, 27],
  [23, 2],
  [23, 3],
  [23, 5],
  [23, 6],
  [23, 7],
  [23, 24],
  [23, 26],
  [25, 27],
  [27, 25],
  [27, 27],
  [16, 17],
  [16, 19],
  [16, 21],
  [20, 17],
  [20, 20],
].map(([x, y], i) => ({
  x,
  y,
  kind: i < 8 ? 2 : i < 12 ? 3 : i < 16 ? i - 8 : (i - 16) % 5 === 0 ? 9 : 8,
  ...(i < 8 ? { element: i } : {}),
}))
export const village: Piece[] = [
  [13, 21],
  [21, 13],
  [15, 3],
  [13, 31],
  [24, 26],
  [25, 4],
  [3, 15],
  [31, 14],
  [5, 32],
  [31, 24],
  [32, 32],
  [24, 21],
  [19, 20],
  [13, 13],
  [5, 5],
  [4, 25],
  [9, 12],
  [11, 16],
  [9, 21],
  [11, 24],
  [11, 28],
  [12, 3],
  [13, 8],
  [22, 5],
  [23, 8],
  [32, 11],
  [29, 21],
  [33, 22],
  [34, 28],
  [29, 33],
  [25, 33],
  [19, 29],
  [12, 19],
  [22, 11],
  [26, 25],
  [21, 25],
].map(([x, y], i) => ({
  x,
  y,
  kind: i < 8 ? 2 : i < 12 ? 3 : i < 16 ? i - 8 : (i - 16) % 5 === 0 ? 9 : 8,
  ...(i < 8 ? { element: i } : {}),
}))
export function next(s: Island) {
  const a = [...s.buildings]
  return village.find((p) => {
    const i = a.findIndex((b) => p.kind === b.kind && p.element === b.element)
    if (i < 0) return true
    a.splice(i, 1)
    return false
  })
}
// Screen-space zigzags follow the two directions of the isometric lattice.
const lanes = [
  [
    [8, 11],
    [11, 11],
    [11, 12],
    [19, 12],
    [19, 10],
    [23, 10],
    [23, 11],
    [31, 11],
    [31, 12],
    [34, 12],
    [34, 13],
  ],
  [
    [9, 18],
    [10, 18],
    [10, 17],
    [12, 17],
    [12, 12],
  ],
  [
    [12, 18],
    [17, 18],
    [17, 19],
    [20, 19],
    [20, 12],
  ],
  [
    [12, 18],
    [11, 18],
    [11, 23],
    [10, 23],
    [10, 27],
    [9, 27],
    [9, 31],
    [6, 31],
  ],
  [
    [10, 27],
    [16, 27],
    [16, 29],
    [18, 29],
    [18, 30],
    [22, 30],
    [22, 24],
    [20, 24],
    [20, 27],
    [16, 27],
  ],
  [
    [23, 19],
    [27, 19],
    [27, 20],
    [30, 20],
    [30, 17],
  ],
  [
    [22, 24],
    [23, 24],
    [23, 23],
    [23, 19],
    [20, 19],
  ],
  [
    [23, 24],
    [28, 24],
    [28, 25],
    [30, 25],
    [30, 31],
    [33, 31],
  ],
  [
    [22, 30],
    [23, 30],
  ],
  [
    [19, 10],
    [19, 9],
  ],
  [
    [8, 11],
    [8, 14],
  ],
]
const trail = new Map<number, Piece>()
for (const line of lanes) {
  let [x, y] = line[0]
  for (const [tx, ty] of line) {
    while (true) {
      trail.set(key(x, y), { x, y, kind: 10 })
      if (x === tx && y === ty) break
      if (x !== tx) x += Math.sign(tx - x)
      else y += Math.sign(ty - y)
    }
  }
}
export function roads(s: Island) {
  const m = grid(s)
  return [...trail.values()].filter(
    (t) =>
      !m[key(t.x, t.y)].state &&
      !village.some((p) => t.x >= p.x && t.y >= p.y && t.x < p.x + size[p.kind] && t.y < p.y + size[p.kind]),
  )
}
export function initial(test: boolean, now: number): Island {
  return {
    schema: SCHEMA,
    joined: now,
    records: { trips: 0, births: 0, wins: 0, partial: false },
    version: 0,
    level: 1,
    xp: 0,
    gold: 5000,
    food: 500,
    gems: 20,
    essence: 0,
    guide: 0,
    paused: test,
    genes: [],
    claims: [],
    actions: [],
    eggs: [],
    stars: [0, 0, 0],
    unlocked: test ? [0, 1, 2, 3] : [],
    cleared: [],
    animals: names.slice(0, test ? 8 : 2).map((_, i) => ({
      id: 'pet-' + i,
      species: i,
      level: 1,
      xp: 0,
      ...(test ? {} : { home: 'origin-' + i }),
    })),
    buildings: test
      ? []
      : [0, 1, 11, 12].map((j, i) => ({ ...village[j], id: 'origin-' + i, level: 1, since: now - 125000 })),
  }
}
export const storage = 250,
  interval = 15000,
  maxLevel = 5
export const upgradeCost = (b: Building) => b.level * 80
export const capacity = (b: Building) => size[b.kind] - 3 + Math.floor((b.level - 1) / 2)
const batch = (b: Building) => b.level * 5
export const hourly = (b: Building) => (3600000 / interval) * batch(b)
export function pending(b: Building, now: number) {
  const c = crops[b.crop!]
  return b.kind < 3
    ? Math.min(storage, Math.max(0, Math.floor((now - b.since) / interval) * batch(b)))
    : b.kind === 3 && c && now >= b.since + c.seconds * 1000
      ? c.yield * b.level
      : 0
}
export const room = (s: Island, b: Building, i: number) =>
  b.kind < 3 &&
  elements[i].includes(b.element!) &&
  s.animals.filter((a) => a.home === b.id).length < capacity(b)
export function migrate(old: Island) {
  if (old.schema === SCHEMA) {
    grid(old)
    return old
  }
  if (
    ![1, 2].includes(old.schema) ||
    ![old.buildings, old.animals, old.eggs].every(Array.isArray) ||
    !Number.isInteger(old.version)
  )
    throw Error('Formato desconhecido')
  const s = { ...initial(false, 0), ...structuredClone(old), buildings: [] as Building[] }
  // Convert old obstacle indices instead of clearing arbitrary cells on the new map.
  s.cleared = (old.cleared || []).flatMap((i) => {
    const x = i % 32,
      y = Math.floor(i / 32),
      k = [5, 12, 19, 26].indexOf(y === 0 || y === 31 ? x : y)
    if (k < 0) return []
    const v = [5, 15, 24, 34][k]
    return [key(x === 0 ? -10 : x === 31 ? 49 : v, y === 0 ? -10 : y === 31 ? 49 : v)]
  })
  const planned = (b: Building) =>
    previousPlan.findIndex((p) => p.kind === b.kind && p.element === b.element && p.x === b.x && p.y === b.y)
  const layout = old.schema === 2 && old.buildings.every((b) => planned(b) !== -1 || b.kind === 10)
  const paths = roads(s)
  for (const b of [...old.buildings].sort((a, b) => size[b.kind] - size[a.kind] || a.kind - b.kind)) {
    if (!size[b.kind] || !b.id || s.buildings.some((a) => a.id === b.id)) throw Error('Dados incompatíveis')
    const desired = layout ? (b.kind === 10 ? paths.shift() : village[planned(b)]) : undefined
    const target = desired ?? { ...b, x: b.x + 4, y: b.y + 4 }
    const { x, y } = reject({ ...s, gold: 1e9 }, target) ? suggest(s, target) : target
    if (reject({ ...s, gold: 1e9 }, { ...b, x, y })) throw Error('Sem espaço. Dados mantidos.')
    s.buildings.push({ ...b, x, y })
  }
  if (s.animals.some((p) => p.home && !s.buildings.some((b) => b.id === p.home)))
    throw Error('Vínculo inválido')
  grid(s)
  s.version++
  s.schema = SCHEMA
  return s
}
