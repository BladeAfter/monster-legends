import { quality, options } from './quality'
import { later, cancel, particles } from './clock'
import { img, glow, fit, ready, rand, shadow } from './care'
import { colors, elements, sprite, egg, tier } from './lore'
import { flightKey, poseKey, winged } from './motion'
type G = CanvasRenderingContext2D
type Point = { x: number; y: number; r: number }
export type Birth = { nest: number; i: number; id: string; start: number; skip: boolean }
export type Stage = {
  level: number
  slots: { locked: boolean; i?: number; p: number }[]
  birth?: Birth
  flight?: { x: number; y: number; start: number; n: number }
  still: boolean
}
const pi = Math.PI * 2,
  sat = (n: number) => Math.min(1, Math.max(0, n)),
  ease = (n: number) => sat(n) ** 2 * (3 - 2 * sat(n)),
  mix = (a: number, b: number, t: number) => a + (b - a) * t
export const duration = (i: number) => 2850 + tier[i] * 260
function places(w: number, h: number) {
  const table =
    w < h * 0.96
      ? [
          [0.5, 0.416, 0.55, 0.27],
          [0.205, 0.613, 0.374, 0.196],
          [0.795, 0.613, 0.374, 0.196],
          [0.5, 0.76, 0.36, 0.174],
        ]
      : h <= 520
        ? [
            [0.5, 0.36, 0.26, 0.29],
            [0.2, 0.52, 0.23, 0.26],
            [0.8, 0.52, 0.23, 0.26],
            [0.5, 0.67, 0.2, 0.21],
          ]
        : [
            [0.5, 0.462, 0.31, 0.36],
            [0.21, 0.63, 0.232, 0.303],
            [0.79, 0.63, 0.232, 0.303],
            [0.5, 0.75, 0.204, 0.247],
          ]
  return table.map(([x, y, a, b]) => ({ x: w * x, y: h * y, r: Math.min(w * a, h * b) }))
}
function stamp(g: G, key: string, x: number, y: number, w: number) {
  const a = img(key)
  if (!ready(a)) return
  const h = (w * a.naturalHeight) / a.naturalWidth
  g.drawImage(a, x - w / 2, y - h / 2, w, h)
}
function star(g: G, n: number, size: number, k: number) {
  g.beginPath()
  for (let j = 0; j < 2 * n; j++) {
    const a = (Math.PI * j) / n,
      b = size * (j % 2 ? k : 1)
    g.lineTo(Math.cos(a) * b, Math.sin(a) * b)
  }
  g.closePath()
  g.fill()
}
function aura(g: G, e: number, x: number, y: number, r: number, t: number, v: number, N: number) {
  g.save()
  g.translate(x, y)
  const c = colors[e]
  g.strokeStyle = c
  g.fillStyle = c
  g.lineWidth = Math.max(1, 0.008 * r)
  g.lineCap = 'round'
  if ([0, 9, 10, 11].includes(e))
    for (let k = 0; k < 3; k++) {
      const a = t * (1 + k * 0.17) + k * 2
      g.globalAlpha = 0.48 * v
      g.beginPath()
      g.ellipse(
        0,
        r * (0.27 - k * 0.2),
        r * (0.63 - k * 0.056),
        r * 0.135,
        e === 10 ? 0.45 : e === 9 ? -0.32 : 0,
        a,
        a + 2.85,
      )
      g.stroke()
    }
  for (let j = 0, limit = particles(N); j < limit; j++) {
    const seed = rand(j + 11),
      u = (t * (0.38 + seed * 0.43) + rand(j + 73)) % 1,
      a = t * (1 + seed) + pi * seed,
      m = Math.sin(Math.PI * u),
      dx = (j % 2 ? -1 : 1) * (0.32 + seed * 0.34) + Math.cos(a) * 0.067,
      b = Math.max(0.45, r * (0.012 + 0.022 * seed) * m)
    g.save()
    g.translate((e === 11 || e === 9 ? Math.sin(2 * a) * 0.63 : dx) * r, (0.48 - u * 1.25) * r)
    g.rotate(a)
    g.globalAlpha = sat(m * v)
    switch (e) {
      case 0:
        g.fillStyle = j % 4 ? '#85ee4a' : '#ff96c4'
        if (j % 4) {
          g.beginPath()
          g.ellipse(0, 0, b * 1.6, b * 0.62, 0, 0, pi)
          g.fill()
        } else star(g, 5, b * 1.5, 0.56)
        break
      case 1:
        g.rotate(-a)
        glow(g, 0, 0, b * 2.6, '#ff5115d1')
        g.fillStyle = '#ffdc6b'
        g.beginPath()
        g.moveTo(0, -b * 3.1)
        g.quadraticCurveTo(b * 1.7, b, 0, b)
        g.quadraticCurveTo(-b * 1.6, b, 0, -b * 3.1)
        g.fill()
        break
      case 2:
        g.beginPath()
        g.arc(0, 0, b * 1.4, 0, pi)
        g.stroke()
        g.fillStyle = '#fff'
        g.fillRect(-b * 0.5, -b, b * 0.6, b * 0.6)
        break
      case 3:
        g.fillStyle = j % 3 ? '#a15232' : c
        star(g, 5, b * 1.3, 0.87)
        g.stroke()
        break
      case 4:
        if (Math.sin(t * 21 + j) > 0) {
          g.shadowColor = '#ffe30d'
          g.shadowBlur = 6
          g.strokeStyle = '#fffce6'
          g.beginPath()
          g.moveTo(0, -b * 4)
          g.lineTo(-b, 0)
          g.lineTo(b, -b)
          g.lineTo(0, 4 * b)
          g.stroke()
        }
        break
      case 5:
        glow(g, 0, 0, b * 4, '#e3fcff80')
        for (let k = 0; k < 3; k++) {
          g.rotate(Math.PI / 3)
          g.fillRect(-0.6, -b * 1.6, 1.2, b * 3.2)
        }
        break
      case 6:
        g.rotate(-a + dx * 0.35)
        glow(g, 0, 0, b * 2, c)
        g.fillRect(-0.65, -b * 4, 1.3, b * 8)
        break
      case 7:
        glow(g, 0, 0, b * 4, '#341055c8')
        g.beginPath()
        g.arc(0, 0, b * 1.56, 0, 4.2)
        g.stroke()
        break
      case 8:
        g.scale(0.6, 1.3)
        star(g, 4, b * 1.7, 0.7)
        g.fillStyle = '#fff'
        g.fillRect(-0.6, -b, 1.2, b * 2)
        break
      case 9:
        glow(g, 0, 0, b * 2, c)
        break
      case 10:
        glow(g, 0, 0, b * 2, c + 'ae')
        g.fillStyle = '#fffac5'
        star(g, 4, b * 1.06, 0.26)
        break
      case 11:
        g.beginPath()
        g.arc(0, 0, b * 2, 0.2, 4)
        g.stroke()
    }
    g.restore()
  }
  g.restore()
}
function shell(g: G, i: number, x: number, y: number, r: number, t: number, p: number, extra = 0) {
  const a = img(egg(i)),
    e = elements[i][0],
    c = colors[e]
  if (!ready(a)) return
  const k = p >= 1 ? 1.2 : p >= 0.75 ? 0.82 : p >= 0.5 ? 0.65 : 0.32,
    bob = p >= 0.75 ? 0.084 : p >= 0.25 ? 0.035 : 0.008,
    pulse = 0.5 + 0.5 * Math.sin(t * (p >= 0.5 ? 6 : 2))
  const h = r * (1 + pulse * 0.03),
    w = (h * a.naturalWidth) / a.naturalHeight
  glow(
    g,
    x,
    y,
    r * (0.89 + extra * 0.42),
    c +
      Math.round((0.42 + pulse * 0.27) * k * 250)
        .toString(16)
        .padStart(2, '0'),
  )
  g.save()
  g.translate(x, y + r * 0.4)
  g.rotate(Math.sin(t * (p >= 0.75 ? 16 : 5)) * bob * (0.3 + pulse * 0.7) + extra * Math.sin(43 * t) * 0.09)
  g.translate(0, -r * 0.4)
  const tilt = Math.sin(t * 1.7) * 0.038
  if (!quality.animations) g.drawImage(a, -w / 2, -h / 2, w, h)
  else
    for (let row = 0; row < 18; row++) {
      const u = row / 18
      g.drawImage(
        a,
        0,
        a.naturalHeight * u,
        a.naturalWidth,
        a.naturalHeight / 18,
        w * (-0.5 + tilt * Math.sin(Math.PI * u)),
        h * (u - 0.5),
        w,
        h / 18 + 0.55,
      )
    }
  g.globalCompositeOperation = 'screen'
  glow(g, -w * 0.12 + Math.cos(t * 2) * r * 0.086, -r * 0.225, r * 0.225, '#fffce77e')
  if (p >= 0.75) {
    g.shadowBlur = quality.bloom ? 7 : 0
    g.shadowColor = c
    g.lineJoin = 'round'
    for (let j = 0; j < 6; j++) {
      g.rotate(pi / 6)
      g.beginPath()
      g.moveTo(0, 0)
      for (let q = 1; q <= 6; q++) {
        const l = Math.min(q, 6 * sat(((p - 0.75) * 2.55 + extra) * (1 + rand(j + 72))))
        g.lineTo(r * l * 0.053, r * l * 0.018 * (rand(10 * j + q) * 2 - 1))
        if (l < q) break
      }
      g.strokeStyle = c
      g.lineWidth = r * 0.032
      g.stroke()
      g.strokeStyle = '#fffde5'
      g.lineWidth = r * 0.012
      g.stroke()
    }
  }
  g.restore()
  if (quality.elements && quality.particles)
    aura(g, e, x, y, r, t, k + extra, Math.floor(9 + k * 14 + extra * 16))
}
function movie(g: G, b: Birth, q: Point, w: number, h: number, t: number, ms: number) {
  const { i } = b,
    e = elements[i][0],
    c = colors[e],
    u = b.skip ? 1 : sat((ms - b.start) / duration(i)),
    k = ease(u / 0.41),
    post = (u - 0.61) / 0.39
  const x = mix(q.x, h <= 520 && w > h ? w * 0.27 : w / 2, k),
    y = mix(q.y, h * (w < h ? 0.515 : 0.59), k),
    r = mix(q.r, Math.min(w * 0.85, h * 0.62), k),
    ey = y - r * 0.224
  g.save()
  g.fillStyle = 'rgba(26,9,45,' + 0.69 * k + ')'
  g.fillRect(0, 0, w, h)
  glow(g, x, ey, r * 1.12, c + '8b')
  shadow(g, x, y + r * 0.18, r * 0.58)
  stamp(g, 'cradle', x, y, r)
  if (post < 0) {
    shell(g, i, x, ey, r * 0.566, t, 1, u * 1.61)
    for (let j = 0; j < 2 + tier[i]; j++) {
      const a = j * 1.4 + t * 3
      g.strokeStyle = j % 2 ? c : '#fff4c9'
      g.lineWidth = 2.5
      g.beginPath()
      g.ellipse(x, ey, r * (0.7 - u * 0.6), r * 0.14, j * 0.83, a, a + 4.1)
      g.stroke()
    }
  } else {
    const phase = (t * 1.44) % 1,
      n = winged(i) ? flightKey(i, 1, phase) : poseKey(i, 1, phase),
      key = ready(img(n)) ? n : sprite(i, 1),
      a = img(key)
    const bounce = Math.abs(Math.sin(post * Math.PI * 1.9)) * (1 - post),
      size = ease(post * 2.25) * r * 0.64
    if (ready(a)) {
      const width = size * Math.min(1, a.naturalWidth / a.naturalHeight)
      g.save()
      g.translate(
        x,
        y -
          ((width * a.naturalHeight) / a.naturalWidth) * 0.47 -
          r * 0.16 * bounce +
          Math.sin(t * 5) * r * 0.007,
      )
      g.rotate(Math.sin(t * 3) * 0.024)
      stamp(g, key, 0, 0, width)
      g.restore()
    }
    aura(g, e, x, ey, r * 0.73, t, 1, 18 + tier[i] * 8)
    const asset = img(egg(i))
    for (let j = 0, count = post < 1 ? particles(24 + tier[i] * 13) : 0; j < count; j++) {
      const angle = j * 2.4,
        speed = rand(j + 30) * 1.2 + 0.54,
        f = sat(post * 1.38 * (0.7 + speed * 0.34)),
        d = r * speed * f,
        z = r * (0.043 + rand(j + 5) * 0.083)
      g.save()
      g.translate(x + d * Math.cos(angle), ey + d * Math.sin(angle) + r * f * (2 * f - 0.93))
      g.rotate(j + f * 13)
      g.globalAlpha = 1 - f * f
      if (j < 16 && ready(asset)) {
        g.beginPath()
        g.moveTo(-z, -z * 0.7)
        g.lineTo(-z * 0.15, -z * 0.45)
        g.lineTo(z, -z)
        g.lineTo(z * 0.24, z)
        g.closePath()
        g.clip()
        g.drawImage(
          asset,
          asset.naturalWidth * (0.17 + rand(j) * 0.5),
          asset.naturalHeight * 0.38,
          asset.naturalWidth * 0.21,
          asset.naturalHeight * 0.25,
          -z,
          -z,
          z * 2,
          z * 2,
        )
      } else {
        g.fillStyle = j % 2 ? 'white' : c
        star(g, 4, r * 0.026, 0.27)
      }
      g.restore()
    }
    if (quality.cinema && quality.elements && tier[i] >= 2) {
      g.save()
      g.translate(x, ey)
      g.globalCompositeOperation = 'screen'
      g.rotate(t * 0.28)
      g.fillStyle = c + '26'
      for (let j = 0; j < 16; j++) {
        g.rotate(pi / 16)
        g.beginPath()
        g.moveTo(r * 0.32, 0)
        g.lineTo(r * 1.55, -r * 0.12)
        g.lineTo(r * 1.55, r * 0.12)
        g.fill()
      }
      g.restore()
    }
  }
  if (!options.noFlash && Math.abs(u - 0.61) < 0.11)
    glow(g, x, ey, r * 1.4 * (1 - Math.abs(u - 0.61) / 0.11), '#fffeeaff')
  g.restore()
}
export function drawHall(canvas: HTMLCanvasElement, state: () => Stage) {
  const g = canvas.getContext('2d')!
  let frame = 0,
    last = 0
  function draw(ms: number) {
    frame = later(draw, 'Incubadora')
    const m = state()

    last = ms
    const { w, h } = fit(canvas, g),
      t = m.still || !quality.animations ? 0 : ms / 1000,
      points = places(w, h)
    if (!w || !h) return
    g.clearRect(0, 0, w, h)
    if (m.birth) {
      movie(g, m.birth, points[m.birth.nest], w, h, t, ms)
      return
    }
    for (let k = 0, count = particles(42); !m.still && k < count; k++) {
      const f = (rand(k + 8) + t * (0.023 + 0.026 * rand(k + 11))) % 1
      glow(g, w * rand(k + 57) + Math.sin(k + t) * 14, (1 - f) * h, 2 + rand(k + 2) * 4, '#ffffbbda')
    }
    const buttons = canvas.parentElement!.querySelectorAll<HTMLElement>('.hPoint')
    let transfer: (() => void) | undefined
    m.slots.forEach(({ locked, i, p }, n) => {
      const { x, y, r } = points[n],
        button = buttons[n]
      if (button && button.dataset.box !== w + '-' + h) {
        button.dataset.box = w + '-' + h
        button.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--nest:' + r + 'px'
      }
      g.save()
      shadow(g, x, y + r * 0.17, r * 0.61)
      if (locked) g.filter = 'saturate(45%) brightness(74%)'
      if (!locked && m.level > 1)
        for (const d of [-1, 1])
          stamp(
            g,
            'spire' + [0, 0, 2, 5, 10][m.level],
            x + d * r * 0.35,
            y - r * 0.124,
            r * (0.14 + 0.032 * m.level),
          )
      stamp(g, 'cradle', x, y, r)
      g.filter = 'none'
      if (i === undefined) {
        glow(g, x, y - r * 0.09, r * 0.34, locked ? '#844fffc9' : '#fff2a8fd')
        stamp(g, locked ? 'seal-0' : 'seal-1', x, y - r * 0.098, r * (locked ? 0.468 : 0.368))
      } else {
        const a = m.flight?.n === n ? m.flight : undefined,
          f = a ? ease((ms - a.start) / 770) : 1
        shadow(g, x, y + r * 0.013, r * 0.27)
        const paint = () =>
          shell(
            g,
            i,
            mix(a?.x ?? x, x, f),
            mix(a?.y ?? y, y - r * 0.235, f) - Math.sin(Math.PI * f) * h * 0.18,
            r * 0.57,
            t,
            p,
          )
        if (f < 1) transfer = paint
        else {
          paint()
          g.beginPath()
          g.rect(x - r * 0.5, y + r * 0.041, r, r * 0.21)
          g.clip()
          stamp(g, 'cradle', x, y, r)
        }
      }
      g.restore()
    })
    transfer?.()
  }
  frame = later(draw, 'Incubadora')
  return () => cancel(frame)
}
