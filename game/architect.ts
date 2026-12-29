import {
  grid,
  inside,
  key,
  roads,
  village,
  cells,
  size,
  type Building,
  type Island,
  type Piece,
} from './island.ts'
import { crops } from './lore.ts'
export const phase = (b: Building, now: number) =>
  Math.max(0, Math.min(4, Math.floor((now - b.since) / (250 * crops[b.crop!].seconds))))
export const group = (k: number) => (k === 9 ? 8 : k)
export function full(s: Island, k: number, planned: Piece[] = []) {
  const goal = village.filter((t) => group(t.kind) === group(k)).length
  return goal > 0 && [...s.buildings, ...planned].filter((t) => group(t.kind) === group(k)).length >= goal
}
export type Plot = Piece & { pinned?: boolean }
export function kingdom(s: Island, pins: Piece[]) {
  const m = grid(s),
    plans: Plot[] = [],
    needs = [...village]
  function reserve(p: Piece) {
    const n = size[p.kind]
    for (let x = p.x; x < p.x + n; x++)
      for (let y = p.y; y < p.y + n; y++) if (!inside(x) || !inside(y) || m[key(x, y)].state) return false
    return true
  }
  function used(b: Piece) {
    let i = needs.findIndex((p) => b.kind === p.kind && b.element === p.element)
    if (i < 0) i = needs.findIndex((p) => group(p.kind) === group(b.kind))
    if (i >= 0) needs.splice(i, 1)
  }
  for (const b of s.buildings) used(b)
  function add(p: Piece, pinned = false) {
    plans.push({ ...p, pinned })
    for (const t of cells(p)) m[key(t.x, t.y)].state = 1
  }
  for (const p of pins)
    if (!full(s, p.kind, plans) && reserve(p)) {
      used(p)
      add(p, true)
    }
  const rest = needs.filter((p) => {
    if (!reserve(p)) return true
    add(p)
    return false
  })
  for (const p of rest) {
    let best: Piece | undefined,
      d = Infinity
    for (const { x, y, state } of m) {
      const dd = (x - p.x) ** 2 + (y - p.y) ** 2
      if (!state && dd < d && reserve({ ...p, x, y })) {
        d = dd
        best = { ...p, x, y }
      }
    }
    if (best) add(best)
  }
  return { plans, paths: roads(s).filter(reserve) }
}
