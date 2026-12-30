import { curtain, dust, quality, options, stats, measured } from './quality.ts'
import { due } from './quality.ts'
type Job = { call: FrameRequestCallback; scene: string; next: number; id: number; enabled?: () => boolean }
const jobs = new Map<number, Job>()
const deadlines = new WeakMap<FrameRequestCallback, number>()
let seq = 0,
  raf = 0
function wake() {
  if (jobs.size && !raf && !curtain()) raf = requestAnimationFrame(frame)
}
export function later(call: FrameRequestCallback, scene = '', enabled?: () => boolean) {
  const id = ++seq
  jobs.set(id, { call, scene, next: deadlines.get(call) ?? 0, id, enabled })
  wake()
  return id
}
export function cancel(id: number) {
  jobs.delete(id)
}
let sampling = false
export function particles(n: number) {
  const value = dust(n)
  if (sampling) stats.particles += value
  return value
}
export function countObject() {
  if (sampling) stats.objects++
}
function frame(ms: number) {
  raf = 0
  if (curtain()) return
  for (const j of Array.from(jobs.values())) {
    if (!jobs.has(j.id) || (j.enabled && !j.enabled())) continue
    const next = due(ms, j.next, quality.fps)
    if (!next) continue
    jobs.delete(j.id)
    deadlines.set(j.call, next)
    const start = performance.now()
    sampling = options.meter && !!j.scene
    if (sampling) stats.objects = stats.particles = stats.draws = 0
    j.call(ms)
    if (j.scene) measured(ms, performance.now() - start, j.scene)
    sampling = false
  }
  wake()
}
const instrumented = new WeakSet<CanvasRenderingContext2D>()
export function meter(g: CanvasRenderingContext2D) {
  if (!options.meter || instrumented.has(g)) return
  instrumented.add(g)
  for (const n of ['drawImage', 'fill', 'stroke', 'fillRect', 'fillText', 'strokeText'] as const) {
    const original = g[n]
    Object.defineProperty(g, n, {
      configurable: true,
      value: (...args: unknown[]) => {
        if (sampling) stats.draws++
        return Reflect.apply(original, g, args)
      },
    })
  }
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('origins:visibility', wake)
}
