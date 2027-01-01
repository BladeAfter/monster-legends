import { tr, locale } from './i18n'
import { quality } from './quality'
import { particles } from './clock'
import { glow, img, prepare, rand, ready } from './care'
import { type Island, type Pos } from './island'

import { residentArt } from './motion'
import { ground, terrain } from './landscape'

export async function loadIsland(s: Island) {
  // Warm Bamboo's standing art alongside the terrain, without delaying
  // entry if a creature texture is temporarily unavailable.
  for (const pet of s.animals) {
    if (pet.species === 0 && pet.home && pet.id !== s.trip?.id) img(residentArt(0, pet.level))
  }
  const keys = new Set(['isle', 'sky'])
  await Promise.all([...keys].map(prepare))
}
type Brush = CanvasRenderingContext2D
export function scenery(g: Brush, w: number, h: number, eye: Pos, t: number) {
  const W = Math.max(w, h * 1.5) * 1.15
  const x = (eye.x - 768) * 0.00004,
    y = (eye.y - 451) * 0.000032
  g.imageSmoothingEnabled = quality.aa
  g.imageSmoothingQuality = quality.models > 1 ? 'high' : 'low'
  g.fillStyle = '#87cefb'
  g.fillRect(0, 0, w, h)
  if (ready(img('sky')))
    g.drawImage(img('sky'), w * 0.5 - W * (0.5 + x * 0.72), h * 0.5 - (W / 3) * (1 + y), W, W / 1.5)
  if (!quality.clouds || !quality.decor) return
  for (let i = 0; i < (quality.distance < 2 ? 3 : 10); i++) {
    const v = i % 4,
      a = img('wisp' + v)
    if (!ready(a)) continue
    const r = (i < 5 ? 0.22 : 0.4) * Math.max(w, h),
      u = (i * 0.386 + t * (i < 5 ? 0.0017 : 0.003) + 1 - x * (i < 5 ? 0.45 : 1)) % 1
    g.globalAlpha = i < 5 ? 0.44 : 0.77
    g.drawImage(
      a,
      u * (w + r) - r,
      h * (rand(i * 5 + 12) * 0.89 - y) - r * 0.18,
      r,
      (r * a.naturalHeight) / a.naturalWidth,
    )
  }
  g.globalAlpha = 1
}
export function island(g: Brush, t: number) {
  if (!ready(img('isle'))) return
  const corner = ground(0, 0)
  g.drawImage(img('isle'), corner.x, corner.y, terrain.width * terrain.scale, terrain.height * terrain.scale)
  if (!t || !quality.falls || !quality.water) return
  for (const [left, top, drift] of [
    [226, 481, -12],
    [1281, 505, 34],
  ]) {
    for (let i = 0; i < (quality.water + 1) * 8; i++) {
      const u = (t * 0.77 + rand(i)) % 1,
        p = ground(left + drift * Math.min(1, u * 3) + rand(i + 55) * 47 - 24, top + u * 173)
      g.strokeStyle = 'rgba(231,255,255,' + 0.6 * Math.sin(u * Math.PI) + ')'
      g.lineWidth = 2 + rand(i + 11) * 5
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(p.x + (u < 0.3 ? drift * 0.15 : 0), p.y + 12 + rand(i + 9) * 42)
      g.stroke()
      if (quality.particles && quality.bloom && i < quality.particles * 2) {
        const mist = ground(left + drift + rand(i + 9) * 68 - 34, top + 178 - u * 36)
        glow(g, mist.x, mist.y, 55 + u * 60, '#ecffff36')
      }
    }
  }
}
// Reuse the alpha silhouette for the selected asset. No rectangular mask or grid overlay.
let edge: HTMLCanvasElement | undefined, source: HTMLImageElement | undefined
export function gild(g: Brush, a: HTMLImageElement, x: number, y: number, w: number, h: number, z: number) {
  if (!edge || source !== a) {
    edge = document.createElement('canvas')
    edge.width = a.naturalWidth
    edge.height = a.naturalHeight
    const ctx = edge.getContext('2d')!
    ctx.drawImage(a, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#fff092'
    ctx.fillRect(0, 0, edge.width, edge.height)
    source = a
  }
  g.save()
  g.shadowBlur = quality.bloom ? 12 : 0
  g.shadowColor = '#ffad18'
  for (let i = 0; i < 8; i++) {
    const d = Math.min(w * 0.055, 2.2 / z)
    g.drawImage(edge, x + d * Math.cos((i * Math.PI) / 4), y + d * Math.sin((i * Math.PI) / 4), w, h)
    if (!i) g.shadowBlur = 0
  }
  g.restore()
}

export type Reward = { pos: Pos; when: number; target: HTMLElement; amount: number; food: boolean }
export function fly(g: Brush, r: Reward, origin: Pos, ms: number, still: boolean) {
  const dest = r.target.getBoundingClientRect(),
    x = dest.left + dest.width * 0.5,
    y = dest.top + dest.height * 0.5
  const a = img(r.food ? 'u1' : 'act11')
  g.save()
  if (!still && quality.animations) {
    for (let i = 0, max = particles(24); i < max; i++) {
      const u = Math.min(1, ms / 850),
        angle = i * 2.4,
        dx = Math.cos(angle) * (30 + rand(i) * 65),
        dy = Math.sin(angle) * 40 - 45
      glow(g, origin.x + dx * u, origin.y + dy * u, 8 * (1 - u), '#ffde3aff')
    }
    for (let i = 0; i < 9; i++) {
      const u = (ms - i * 52) / 730
      if (u < 0 || u > 1) continue
      const f = u * u,
        px = origin.x + (x - origin.x) * f + Math.cos(i * 2.4) * 65 * Math.sin(u * Math.PI),
        py = origin.y + (y - origin.y) * f - (55 + rand(i) * 45) * Math.sin(Math.PI * u),
        size = 12 + 15 * Math.sin(Math.PI * u)
      g.save()
      g.translate(px, py)
      glow(g, 0, 0, size, '#fff376be')
      g.scale(r.food ? 1 : 0.28 + 0.72 * Math.abs(Math.cos(u * 10 + i)), 1)
      g.drawImage(a, -size / 2, -size / 2, size, size)
      g.restore()
    }
  }
  g.globalAlpha = Math.max(0, Math.min(1, (1510 - ms) / 370))
  g.font = '900 24px system-ui'
  g.textAlign = 'center'
  g.fillStyle = '#fff69c'
  g.strokeStyle = '#64340d'
  g.lineWidth = 5
  g.lineJoin = 'round'
  const label = '+' + r.amount.toLocaleString(locale()),
    top = origin.y - 18 - (still ? 0 : Math.min(45, ms * 0.068))
  g.strokeText(label, origin.x, top)
  g.fillText(label, origin.x, top)
  g.restore()
}

// These groves sit outside the buildable diamond on the two wide shoulders of the cliff.
export function groves() {
  const props = []
  for (const [x, y, radius] of [
    [234, 276, 89],
    [335, 199, 78],
    [480, 177, 46],
    [184, 386, 44],
    [394, 446, 54],
    [1007, 164, 48],
    [1130, 218, 71],
    [1298, 272, 87],
    [1368, 374, 63],
    [1197, 437, 45],
  ]) {
    for (let i = 0; i < 9; i++) {
      const seed = x * 11 + i,
        angle = i * 2.4,
        r = radius * Math.sqrt(i / 9)
      const p = ground(x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.54)
      if (Math.abs(p.x - 768) / 1284 + Math.abs(p.y - 451) / 624 < 1.09) continue
      const a = rand(seed),
        k = !i && radius >= 70 ? 'e1' : a > 0.91 ? 'e5' : a > 0.8 ? 'b6' : a > 0.68 ? 'e2' : 'e0'
      const w = k === 'e1' ? 182 : k === 'e5' ? 46 : 60 + rand(seed + 225) * 67
      props.push({ k, ...p, w, h: w })
    }
  }
  return props
}
