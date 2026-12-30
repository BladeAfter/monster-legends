import { quality, options } from './quality'
import { particles } from './clock'
import { colors } from './lore'
import type { Pos } from './island'
export const impactAt = 0.53
const unit = (a: number) => Math.min(1, Math.max(0, a))
const wave = (a: number) => Math.sin(Math.PI * unit(a))
const noise = (i: number) => Math.abs(Math.sin(i * 417.094) * 9801.7) % 1

// 4 × 7 atlas. First three rows are the elemental bursts, followed by four
// poses each of a comet, a slash, a summoning seal and a dissipating shockwave.
export function spell(
  g: CanvasRenderingContext2D,
  atlas: HTMLImageElement | undefined,
  e: number,
  skill: number,
  start: Pos,
  end: Pos,
  size: number,
  u: number,
) {
  if (!quality.battle || !quality.elements || u <= 0 || u >= 1) return
  const color = colors[e],
    ultimate = skill === 2,
    melee = skill === 0,
    passive = skill === 3
  const power = size * (ultimate ? 1.26 : melee ? 0.78 : 1)
  const charge = unit(u / 0.32),
    travel = unit((u - 0.205) / (impactAt - 0.205)),
    hit = unit((u - impactAt) / (1 - impactAt))
  if (quality.battle === 1 || options.noFlash) {
    const f = travel
    g.save()
    g.fillStyle = color
    g.beginPath()
    g.arc(start.x + f * (end.x - start.x), start.y + f * (end.y - start.y), size * 0.067, 0, Math.PI * 2)
    g.fill()
    g.restore()
    return
  }
  const direction = Math.sign(end.x - start.x) || 1
  const pose = (index: number, x: number, y: number, r: number, alpha = 1, angle = 0, add = false) => {
    if (!atlas?.complete || !atlas.naturalWidth || alpha <= 0 || r <= 0) return
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.globalAlpha = unit(alpha)
    g.globalCompositeOperation = add ? 'lighter' : 'source-over'
    g.drawImage(
      atlas,
      ((index % 4) * atlas.naturalWidth) / 4,
      (Math.floor(index / 4) * atlas.naturalHeight) / 7,
      atlas.naturalWidth / 4,
      atlas.naturalHeight / 7,
      -r * 0.5,
      -r * 0.5,
      r,
      r,
    )
    g.restore()
  }
  const light = (p: Pos, r: number, alpha: number) => {
    if (!quality.bloom || r <= 0) return
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.26, color)
    grad.addColorStop(1, color + '00')
    g.fillStyle = grad
    g.globalAlpha = unit(alpha)
    g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r)
  }
  const arc = (f: number) => ({
    x: start.x + (end.x - start.x) * f,
    y:
      start.y +
      (end.y - start.y) * f -
      Math.sin(f * Math.PI) * power * (e === 4 ? 0 : ultimate ? 0.68 : 0.27),
  })
  const head = arc(travel)
  g.save()
  g.globalCompositeOperation = 'lighter'
  if (!melee) {
    pose(
      20 + Math.min(3, Math.floor(charge * 4)),
      start.x,
      start.y + size * 0.17,
      power * 1.34,
      wave(u / 0.62),
    )
    if (ultimate) pose(23, end.x, end.y + size * 0.15, power * 1.55, wave((u - 0.12) / 0.85))
  }
  light(start, power * (0.46 + charge * 0.41), wave(u / 0.45) * 0.65)
  if (!melee && u < 0.34)
    pose(e, start.x, start.y, power * charge * 0.68, wave(u / 0.34), -0.46 + 0.8 * charge)
  if (travel > 0 && hit < 0.22 && !passive) {
    const alpha = 1 - hit / 0.22
    // Braided trails follow a curved path in screen space. Electricity forks at each segment.
    for (let j = 0; j < (ultimate ? 5 : 3); j++) {
      g.lineCap = 'round'
      for (let i = 0; i < 17; i++) {
        const v = unit(travel - i * 0.026),
          p = arc(v),
          q = arc(unit(v - 0.026))
        const offset = (v: number) =>
          power *
          wave(v) *
          (e === 4
            ? 0.34 * (noise(Math.floor(v * 39) + j + Math.floor(u * 28)) - 0.5)
            : 0.077 * Math.sin(10 * v + 2.1 * j + u * 16))
        g.globalAlpha = alpha * (1 - i / 17) * 0.88
        g.strokeStyle = j === 0 ? '#fffdd2' : color
        g.lineWidth = (j === 0 ? 0.029 : 0.058) * power * (1 - i / 17)
        g.beginPath()
        g.moveTo(p.x, p.y + offset(v))
        g.lineTo(q.x, q.y + offset(unit(v - 0.026)))
        g.stroke()
      }
    }
    const tail = arc(Math.max(0, travel - 0.06)),
      angle = Math.atan2(head.y - tail.y, head.x - tail.x)
    light(head, power * 0.46, alpha)
    if ([1, 6].includes(e))
      pose(
        12 + (Math.floor(u * 21) % 4),
        head.x - Math.cos(angle) * power * 0.43,
        head.y - Math.sin(angle) * power * 0.43,
        power * 1.25,
        alpha,
        angle,
      )
    else if (!melee) pose(e, head.x, head.y, power * 0.58, alpha, angle + u * 8)
  }
  if (hit > 0 || passive) {
    const t = passive ? u : hit,
      r = power * (0.34 + 1.27 * (1 - (1 - t) ** 4)),
      fade = unit((1 - t) * 1.85)
    light(end, r * 0.89, fade * 0.54)
    if (!melee) pose(e, end.x, end.y, r, fade, [7, 8, 10].includes(e) ? t * 2.6 : 0)
    if (!passive && t < 0.64)
      pose(24 + Math.floor(t / 0.16), end.x, end.y, r * (melee ? 1.18 : 0.87), fade * 0.86, u, true)
    if (melee || ultimate)
      pose(16 + Math.min(3, Math.floor(t * 5)), end.x, end.y, power * 1.68, fade, direction > 0 ? 0 : -1.55)
    if (ultimate) pose(16 + Math.min(3, Math.floor(t * 5)), end.x, end.y, power * 1.98, fade, 1.55)
    g.lineCap = 'round'
    for (let i = 0, n = particles(ultimate ? 54 : 26); i < n; i++) {
      const a = i * 2.39996 + t * 0.23,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const reach = power * (0.31 + noise(i + e) * 0.85) * (1 - (1 - t) ** 3)
      const x = end.x + dx * reach,
        y = end.y + dy * reach + t * t * size * 0.45
      g.globalAlpha = fade * (0.4 + 0.59 * noise(i))
      g.strokeStyle = i % 3 === 0 ? '#fffbea' : color
      g.lineWidth = Math.max(0.65, power * 0.028 * noise(i) * fade)
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x - dx * power * 0.132 * fade, y - dy * power * 0.132 * fade)
      g.stroke()
    }
  }
  g.restore()
}
