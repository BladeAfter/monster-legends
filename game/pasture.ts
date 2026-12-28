import { glow, img, shadow, ready } from './care'
import { roam } from './motion'
import { colors, elements, sprite, stage } from './lore'
import type { Pet, Pos } from './island'

type Walk = ReturnType<typeof roam>
// Near eye, far eye if visible, and eyelid radius in the resting artwork.
const lids: number[][][] = [
  [],
  [],
  [
    [0.68, 0.36, 0.89, 0.25, 0.08],
    [0.86, 0.27, 0, 0, 0.034],
    [0.83, 0.22, 0, 0, 0.032],
  ],
  [
    [0.69, 0.34, 0, 0, 0.076],
    [0.8, 0.37, 0, 0, 0.045],
    [0.84, 0.49, 0, 0, 0.035],
  ],
  [
    [0.65, 0.54, 0.84, 0.47, 0.071],
    [0.83, 0.45, 0, 0, 0.04],
    [0.82, 0.33, 0, 0, 0.034],
  ],
  [
    [0.63, 0.4, 0.87, 0.34, 0.074],
    [0.83, 0.24, 0, 0, 0.04],
    [0.85, 0.23, 0, 0, 0.032],
  ],
  [
    [0.6, 0.35, 0.85, 0.27, 0.085],
    [0.79, 0.36, 0, 0, 0.041],
    [0.84, 0.22, 0, 0, 0.036],
  ],
  [
    [0.63, 0.45, 0.88, 0.39, 0.079],
    [0.84, 0.36, 0, 0, 0.038],
    [0.83, 0.31, 0, 0, 0.04],
  ],
  [
    [0.68, 0.35, 0.93, 0.3, 0.083],
    [0.85, 0.23, 0, 0, 0.04],
    [0.84, 0.43, 0, 0, 0.036],
  ],
  [
    [0.62, 0.4, 0.87, 0.36, 0.075],
    [0.87, 0.22, 0, 0, 0.035],
    [0.76, 0.3, 0, 0, 0.03],
  ],
  [
    [0.73, 0.33, 0.95, 0.32, 0.072],
    [0.87, 0.2, 0, 0, 0.034],
    [0.82, 0.38, 0, 0, 0.031],
  ],
  [
    [0.65, 0.41, 0.89, 0.37, 0.075],
    [0.82, 0.29, 0, 0, 0.042],
    [0.81, 0.29, 0, 0, 0.036],
  ],
]
const fur = [
  '',
  '',
  '#89ddf0',
  '#af9481',
  '#fcd185',
  '#dbedff',
  '#ffae46',
  '#614080',
  '#599486',
  '#9562f0',
  '#f4ead9',
  '#ffc198',
]
export function resident(g: CanvasRenderingContext2D, a: Pet, origin: Pos, r: Walk, still: boolean) {
  const id = a.species,
    t = r.local,
    x = origin.x + r.x,
    ground = origin.y + r.y,
    y = ground - r.jump
  const w = r.sz,
    base = img(sprite(id, a.level)),
    art = img(r.pose)
  const pic = ready(art) ? art : base
  if (!ready(pic)) return undefined
  const ratio = pic.naturalHeight / pic.naturalWidth
  const h = w * ratio * (1 - r.sleep * 0.27)
  const color = colors[elements[id][0]]
  g.save()
  g.globalAlpha *= 1 - (0.7 * r.jump) / w
  shadow(g, x + w * 0.04, ground, w * (0.53 - (0.28 * r.jump) / w))
  g.restore()
  g.save()
  g.translate(x, y)
  g.scale(r.face, 1)
  const sway = still
    ? 0
    : r.active
      ? r.flight
        ? 0.042 * Math.sin(r.wing * 6.283)
        : 0
      : 0.02 * Math.cos(t * 4) + r.play * 0.066 * Math.sin(t * 6) + r.social * 0.07 * Math.cos(t * 8)
  g.rotate(sway)
  if (!r.active && !still) g.scale(1, 1 + 0.021 * Math.sin(t * 3.5))
  if (pic.naturalWidth) g.drawImage(pic, -w / 2, -h, w, h)
  if (r.blink && !r.active && id >= 2) {
    const [u, v, uu, vv, rad] = lids[id][stage(a.level)]
    for (const [sx, sy, radius] of [
      [u, v, rad],
      [uu, vv, rad * 0.61],
    ]) {
      if (!sx) continue
      const px = (sx - 0.5) * w,
        py = (sy - 1) * h,
        R = radius * w
      g.fillStyle = fur[id]
      g.beginPath()
      g.ellipse(px, py, R * 1.08, R, 0, 0, 7)
      g.fill()
      g.strokeStyle = '#311f29'
      g.lineWidth = R * 0.33
      g.beginPath()
      g.arc(px, py - R * 0.4, R, 0.38, 2.7)
      g.stroke()
    }
  }
  if (!still && (r.flight || r.play || r.social)) {
    const power = r.flight ? 0.73 : Math.max(r.play, r.social)
    g.globalAlpha *= power
    for (let i = 0; i < 6; i++) {
      const u = (t * 1.53 + i / 6) % 1,
        px = w * (r.flight ? -0.27 - u * 0.45 : 0.29 + u * 0.37),
        py = -h * (0.42 + Math.sin(i * 7 + t) * 0.16 + u * 0.4)
      if (id === 2 || id === 5 || id === 8) {
        g.beginPath()
        g.arc(px, py, w * (0.019 + u * 0.046), 0, 7)
        g.lineWidth = w * 0.013
        g.strokeStyle = color
        g.stroke()
      } else if (id === 0 || id === 10) {
        g.beginPath()
        g.ellipse(px, py, w * 0.058, w * 0.021, t * 3 + i, 0, 7)
        g.fillStyle = color
        g.fill()
      } else {
        glow(g, px, py, w * 0.109 * (1 - u), color + 'ee')
        g.fillStyle = color
        g.fillRect(px, py, w * 0.034, w * 0.034)
      }
    }
  }
  g.restore()
  return { x, y: y - h * 0.47 }
}
