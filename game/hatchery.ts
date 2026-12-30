import type { Island, Building, Egg } from './island.ts'
import { eggLimit } from './breeding.ts'
import { incubation } from './market.ts'
export const hatchMax = eggLimit,
  speedCost = 1
export const nestOf = (e: Egg) => e.nest ?? 0
export const eggAt = (s: Island, b: Building, n: number) =>
  s.eggs.findIndex((e) => e.incubator === b.id && nestOf(e) === n)
export const unlocked = (b: Building, n: number) =>
  b.kind === 4 && Number.isInteger(n) && n >= 0 && n < Math.min(b.level, hatchMax)
// A legacy incubation already owns the first nest. Never change its deadline.
export function progress(e: Egg, now: number) {
  if (e.end === undefined) return 0
  if (e.end <= now) return 1
  const start = e.started ?? e.end - incubation(e.species)
  return Math.min(1, Math.max(0, (now - start) / Math.max(1, e.end - start)))
}
