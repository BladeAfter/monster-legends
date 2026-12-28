import { glow, img, shadow, ready } from './care'
import { roam } from './motion'
import { drawSkeleton } from './gait'
import { colors, elements, sprite, stage } from './lore'
import type { Pet, Pos } from './island'

type Walk = ReturnType<typeof roam>
// Visible eyes in each rest pose, relative to the head bone.
const eyes = [
  [
    [60, 38, 81, 33, 7],
    [72, 22, 0, 0, 4],
    [69, 15, 0, 0, 2.6],
  ],
  [
    [68, 42, 92, 38, 7],
    [85, 29, 0, 0, 3.5],
    [87, 25, 0, 0, 2.2],
  ],
  [
    [68, 38, 90, 29, 7],
    [86, 24, 0, 0, 3],
    [83, 21, 0, 0, 2.5],
  ],
  [
    [70, 34, 0, 0, 7],
    [79, 38, 0, 0, 4],
    [78, 45, 0, 0, 3],
  ],
  [
    [66, 55, 85, 51, 6],
    [82, 43, 0, 0, 3],
    [83, 30, 0, 0, 2],
  ],
  [
    [55, 42, 79, 36, 8],
    [85, 25, 0, 0, 3.6],
    [86, 27, 0, 0, 2.6],
  ],
  [
    [57, 40, 81, 32, 7],
    [79, 35, 0, 0, 3.1],
    [77, 22, 0, 0, 2.5],
  ],
  [
    [63, 43, 87, 37, 7],
    [84, 29, 0, 0, 2.6],
    [82, 16, 0, 0, 2.5],
  ],
  [
    [66, 34, 91, 30, 8],
    [80, 24, 0, 0, 4.1],
    [84, 33, 0, 0, 2.7],
  ],
  [
    [63, 39, 89, 36, 8],
    [85, 23, 0, 0, 3.4],
    [69, 28, 0, 0, 2.5],
  ],
  [
    [69, 31, 91, 24, 8],
    [84, 17, 0, 0, 3.6],
    [78, 22, 0, 0, 2.5],
  ],
  [
    [55, 43, 76, 42, 6],
    [79, 30, 94, 31, 4],
    [77, 24, 0, 0, 2.7],
  ],
]
const fur = [
  '#302529',
  '#fa6435',
  '#79c6e0',
  '#af9481',
  '#fcd185',
  '#465184',
  '#ffae46',
  '#614080',
  '#599486',
  '#9562f0',
  '#f4ead9',
  '#672a27',
]
function closeEyes(g: CanvasRenderingContext2D, id: number, age: number, h: number) {
  const [u, v, uu, vv, r] = eyes[id][age]
  for (const [x, y, rad] of [
    [u, v, r],
    [uu, vv, r * 0.72],
  ]) {
    if (!x) continue
    const py = (y * h) / 100
    g.fillStyle = fur[id]
    g.beginPath()
    g.ellipse(x, py, rad * 1.1, rad * 1.13, 0, 0, 7)
    g.fill()
    g.strokeStyle = id === 0 || id === 7 ? '#dfc8b6' : '#301726'
    g.lineWidth = rad * 0.27
    g.beginPath()
    g.arc(x, py - rad * 0.38, rad, 0.38, 2.7)
    g.stroke()
  }
}
// Registration landmarks in the flight cels (eye position in the
// 236 by 170 reference grid). Anchor to the same eye in the resting pose
// rather than to the bounding box, which expands on a downstroke.
const flights = [
  [
    [174, 71],
    [175, 73],
    [174, 79],
    [174, 62],
  ],
  [
    [201, 54],
    [200, 53],
    [201, 58],
    [199, 44],
  ],
  [
    [207, 38],
    [207, 38],
    [208, 55],
    [208, 37],
  ],
  [
    [173, 62],
    [175, 62],
    [175, 81],
    [167, 57],
  ],
  [
    [203, 41],
    [204, 42],
    [204, 62],
    [187, 40],
  ],
  [
    [210, 40],
    [208, 39],
    [208, 58],
    [201, 37],
  ],
  [
    [147, 68],
    [140, 56],
    [160, 46],
    [144, 68],
  ],
  [
    [206, 71],
    [174, 38],
    [203, 34],
    [203, 67],
  ],
  [
    [185, 51],
    [182, 32],
    [188, 29],
    [182, 51],
  ],
]
export function resident(g: CanvasRenderingContext2D, a: Pet, origin: Pos, r: Walk, still: boolean) {
  const id = a.species,
    age = stage(a.level),
    t = r.local,
    x = origin.x + r.x,
    ground = origin.y + r.y,
    y = ground - r.jump
  const w = r.sz,
    base = img(sprite(id, a.level))
  if (!ready(base)) return
  const flying = r.lift > 0.25 && id !== 10
  const h = (w * base.naturalHeight) / base.naturalWidth
  const color = colors[elements[id][0]]
  g.save()
  g.globalAlpha *= 1 - (0.7 * r.jump) / w
  shadow(g, x + w * 0.04, ground, w * (0.5 - (0.22 * r.jump) / w))
  g.restore()
  g.save()
  g.translate(x, y)
  g.scale(r.face * (1 - r.turning * 0.18), 1)
  // Decode the full flight sequence ahead of takeoff, keeping the rig
  // active if any frame is still in transit.
  const hasWings = id === 1 || id === 2 || id === 9
  const airborne =
    hasWings &&
    !still &&
    [0, 1, 2, 3].map((j) => img((id === 9 ? 'walk' : 'fly') + id + '-' + (age * 4 + j))).every(ready)
  if (still) {
    g.drawImage(base, -0.5 * w, -h, w, h)
  } else if (flying && airborne) {
    const key = r.pose
    const pic = img(key)
    const [fx, fy] = flights[(id === 1 ? 0 : id === 2 ? 3 : 6) + age][Number(key.split('-')[1]) % 4]
    const [ex, ey] = eyes[id][age]
    const width = w * (id === 9 ? 1.06 : 1)
    const height = (width * pic.naturalHeight) / pic.naturalWidth
    const eyeY = h * (ey / 100 - 1)
    g.drawImage(pic, w * (ex / 100 - 0.5) - (width * fx) / 236, eyeY - (height * fy) / 170, width, height)
  } else {
    g.save()
    g.scale(w / 100, w / 100)
    drawSkeleton(g, base, id, a.level, r, (p, hh) => closeEyes(p, id, age, hh), still)
    g.restore()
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
