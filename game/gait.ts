import { stage } from './lore.ts'
import { skeleton, type Part, type Limb } from './anatomy.ts'
import type { roam } from './motion.ts'
type Pen = CanvasRenderingContext2D
type Walk = ReturnType<typeof roam>
type Layer = { sheet: HTMLCanvasElement; x: number; y: number; w: number; h: number }
type Cut = { pivot: Part; layer: Layer }
const cache = new WeakMap<HTMLImageElement, ReturnType<typeof assemble>>()
const scale = 2.4

// Bake small, closely cropped limb textures once per form. A joint retains a
// short collar on both sides of the pivot so bending never cuts the joint apart.
function surface(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w * scale)
  el.height = Math.ceil(h * scale)
  return el
}
function pen(s: HTMLCanvasElement) {
  const g = s.getContext('2d')!
  g.setTransform(scale, 0, 0, scale, 0, 0)
  return g
}
function extract(base: Layer, points: number[], overlap: number, remove = true) {
  let x = base.w + base.x,
    y = base.h + base.y,
    r = base.x,
    b = base.y
  for (let j = 0; j < points.length; j += 2) {
    x = Math.min(x, points[j])
    y = Math.min(y, points[j + 1])
    r = Math.max(r, points[j])
    b = Math.max(b, points[j + 1])
  }
  x = Math.max(base.x, Math.floor(x - 1))
  y = Math.max(base.y, Math.floor(y - 1))
  const w = Math.max(1, Math.min(base.w + base.x, Math.ceil(r + 1)) - x)
  const h = Math.max(1, Math.min(base.h + base.y, Math.ceil(b + 1)) - y)
  const sheet = surface(w, h),
    c = pen(sheet)
  const path = (g: Pen) => {
    g.beginPath()
    for (let j = 0; j < points.length; j += 2) g.lineTo(points[j], points[j + 1])
    g.closePath()
  }
  c.translate(-x, -y)
  c.save()
  path(c)
  c.clip()
  paint(c, base)
  c.restore()
  if (remove) {
    const bg = pen(base.sheet)
    bg.save()
    bg.translate(-base.x, -base.y)
    bg.globalCompositeOperation = 'destination-out'
    path(bg)
    bg.fill()
    bg.restore()
    if (overlap) {
      // Keep only the joint edge on the parent. Do not double the outer contour.
      const pad = surface(w, h),
        p = pen(pad)
      p.translate(-x, -y)
      path(p)
      p.lineWidth = 2 * overlap
      p.stroke()
      p.globalCompositeOperation = 'source-in'
      p.drawImage(sheet, x, y, w, h)
      bg.save()
      bg.translate(-base.x, -base.y)
      bg.drawImage(pad, x, y, w, h)
      bg.restore()
    }
  }
  return { sheet, x, y, w, h }
}
function paint(g: Pen, a: Layer) {
  g.drawImage(a.sheet, a.x, a.y, a.w, a.h)
}
// A tiny disconnected tip from a neighbouring toe would otherwise travel
// with the wrong bone. Retain only the connected limb when slicing a cuff.
function keepConnected({ sheet }: Layer) {
  const c = sheet.getContext('2d')!,
    w = sheet.width,
    h = sheet.height
  const pixels = c.getImageData(0, 0, w, h)
  const data = pixels.data,
    labels = new Int32Array(w * h),
    q = new Int32Array(w * h)
  let best = 0,
    largest = 0,
    group = 0
  for (let start = 0; start < w * h; start++) {
    if (labels[start] || data[start * 4 + 3] < 16) continue
    q[0] = start
    labels[start] = ++group
    let n = 1
    for (let i = 0; i < n; i++) {
      const p = q[i]
      for (const j of [p - 1, p + 1, p - w, p + w]) {
        if (j >= 0 && j < w * h && !labels[j] && data[j * 4 + 3] >= 16) {
          labels[j] = group
          q[n++] = j
        }
      }
    }
    if (n > largest) {
      best = group
      largest = n
    }
  }
  if (group < 2) return
  for (let i = 0; i < labels.length; i++) if (labels[i] !== best) data[i * 4 + 3] = 0
  c.putImageData(pixels, 0, 0)
}
function assemble(art: HTMLImageElement, id: number, level: number) {
  const profile = skeleton(id, level)
  const height = (100 * art.naturalHeight) / art.naturalWidth,
    sy = height / 100
  const torso = { sheet: surface(100, height), x: 0, y: 0, w: 100, h: height }
  pen(torso.sheet).drawImage(art, 0, 0, 100, height)
  const slice = (data: Part | undefined): Cut | undefined => {
    if (!data) return
    const pivot = data.map((v, i) => (i % 2 ? v * sy : v)) as Part
    const points = pivot.slice(2).map((v, i) => {
      if (v === 0) return -10
      if (v === (i % 2 ? height : 100)) return v + 10
      return v
    })
    const layer = extract(torso, points, 3.6)
    if (data === profile.tail || data === profile.wing) keepConnected(layer)
    return { pivot, layer }
  }
  const head = slice(profile.head)!,
    wing = slice(profile.wing),
    tail = slice(profile.tail)
  function limb(data: Limb) {
    const [index, x, hy, toe, sole, left, right, diameter] = data
    const y = hy * sy,
      end = sole * sy
    const radius = (diameter ?? right - left) * 0.48
    const line = y + (end - y) * 0.64
    const kx = x + (toe - x) * 0.69
    const a = left === 0 ? -8 : left + 0.7,
      b = right === 100 ? 108 : right - 0.7
    const cap = Math.min(radius * 0.62, 5.5)
    const part = extract(
      torso,
      [
        a,
        end + 0.8,
        a,
        end - 5,
        x - radius,
        y,
        x - radius * 0.68,
        y - cap,
        x + radius * 0.58,
        y - cap,
        x + radius,
        y,
        b,
        end - 5,
        b,
        end + 0.8,
      ],
      0,
      false,
    )
    keepConnected(part)
    const foot = extract(part, [-5, line - 3.6, 105, line - 3.6, 105, height + 8, -5, height + 8], 0, false)
    pen(part.sheet).clearRect(0, line + 3.6 - part.y, 110, 150)
    return { index, x, y, end, toe, line, kx, part, foot }
  }
  const legs = profile.legs.map(limb)
  // In some side views the far hind paw is mostly occluded. Mirror the
  // near leg into the far stance plane instead of animating a partial toe.
  const copyHind = !legs.some((s) => s.index === 1) || [0, 1, 5, 7, 8, 11].includes(id)
  if (copyHind) {
    const j = legs.findIndex((s) => s.index === 1)
    if (j >= 0) legs.splice(j, 1)
  }
  const hind = copyHind ? legs.find((s) => s.index === 0) : undefined
  const farOffset = id === 0 && stage(level) === 2 ? 31 : id === 5 && stage(level) !== 0 ? 21 : 13
  // Remove all the original feet (including transparent fringes between toes)
  // and follow the belly between the front and rear shoulder sockets.
  const belly = [
    [79, 77, 82],
    [83, 77, 76],
    [87, 76, 75],
    [80, 77, 76],
    [92, 76, 76],
    [83, 76, 77],
    [89, 72, 72],
    [86, 72, 71],
    [84, 79, 79],
    [91, 76, 75],
    [85, 78, 76],
    [86, 81, 78],
  ][id][stage(level)]
  const body = pen(torso.sheet)
  body.globalCompositeOperation = 'destination-out'
  body.beginPath()
  body.moveTo(-1, sy * (belly - 8))
  body.quadraticCurveTo(50, sy * (belly + 8), 101, sy * (belly - 8))
  body.lineTo(102, height + 1)
  body.lineTo(-1, height + 1)
  body.closePath()
  body.fill()
  keepConnected(torso)
  return { torso, head, wing, tail, legs, hind, farOffset, height }
}

function rotate(g: Pen, x: number, y: number, a: number) {
  g.translate(x, y)
  g.rotate(a)
  g.translate(-x, -y)
}
type Segment = ReturnType<typeof assemble>['legs'][number]
// Solve backwards from the sole to the wrist, then place the upper link
// between wrist and shoulder. Foot contact is independent of shoulder roll.
function leg(g: Pen, seg: Segment, r: Walk, sink: number, sway: number, h: number, farCopy = false) {
  const { index, x, y, toe, end, line, kx, part, foot } = seg
  const paw = r.paws[farCopy ? 1 : index]
  const fore = index >= 2
  const reach = index === 2 && !farCopy ? r.play * Math.sin(r.local * 8) ** 2 : 0
  const dx = 100 * paw.x + reach * 5 + (fore ? -5 : 4) * r.lift
  const dy = 100 * paw.slope - Math.min((end - y) * 0.31, 100 * paw.lift) - reach * 6 - 4 * r.lift
  const rootY = y + sink * (1 - y / h),
    ax = x + sway * (1 - y / h)
  const tx = toe + dx,
    ty = end + dy
  const angle = paw.tilt + (fore ? -1 : 1) * 0.22 * r.lift - 0.45 * reach
  const mx = tx + (kx - toe) * Math.cos(angle) - (line - end) * Math.sin(angle)
  const my = ty + (kx - toe) * Math.sin(angle) + (line - end) * Math.cos(angle)
  function bone(
    texture: Layer,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    X0: number,
    Y0: number,
    X1: number,
    Y1: number,
  ) {
    const len = Math.hypot(x1 - x0, y1 - y0)
    const target = Math.hypot(X1 - X0, Y1 - Y0)
    g.save()
    g.translate(X0, Y0)
    g.rotate(Math.atan2(Y1 - Y0, X1 - X0))
    g.scale(target / len, 1)
    g.rotate(-Math.atan2(y1 - y0, x1 - x0))
    g.translate(-x0, -y0)
    paint(g, texture)
    g.restore()
  }
  bone(part, x, y, kx, line, ax, rootY, mx, my)
  bone(foot, kx, line, toe, end, mx, my, tx, ty)
}
export function drawSkeleton(
  g: Pen,
  art: HTMLImageElement,
  id: number,
  level: number,
  r: Walk,
  eyelids: (c: Pen, height: number) => void,
  still: boolean,
) {
  let model = cache.get(art)
  if (!model) {
    model = assemble(art, id, level)
    cache.set(art, model)
  }
  const { torso, head, tail, legs, wing, height: h } = model
  const t = r.local
  const stride = Math.sin(r.beat * Math.PI * 4)
  const pace = r.walk
  const sink = still
    ? 0
    : 1.2 * Math.sin(t * 2.7) + r.sleep * 10 + r.sniff * 3 + pace * (1.15 - stride * 0.96)
  const sway = still ? 0 : 1.65 * Math.sin(r.beat * Math.PI * 2) * pace + 2.5 * r.sniff
  const kneel = r.sleep * 0.18 + r.sniff * 0.25
  const nod = still
    ? 0
    : kneel +
      0.057 * Math.sin(t * 2.18) +
      pace * 0.054 * Math.cos(r.beat * Math.PI * 4) +
      r.play * 0.16 * Math.cos(t * 8) -
      r.turning * 0.12 -
      r.social * (0.09 + 0.085 * Math.cos(t * 6))
  const wag = still
    ? 0
    : (0.13 + 0.055 * pace + 0.1 * r.play + 0.085 * r.social) *
      Math.sin(t * (id === 8 ? 1.5 : 3.4) + Math.sin(r.beat * Math.PI * 2) * 0.26 * pace) *
      (1 - r.sleep)
  const feather = still
    ? 0
    : 0.073 * Math.cos(t * 3.18) +
      r.play * 0.15 * Math.cos(t * 10) +
      r.lift * (0.51 * Math.sin(r.wing * 2 * Math.PI) - 0.19)
  const part = (p: Cut, a: number) => {
    g.save()
    rotate(g, p.pivot[0], p.pivot[1], a)
    paint(g, p.layer)
    g.restore()
  }
  const body = () => {
    g.translate(sway, sink)
    g.transform(1, 0, -sway / h, 1 - sink / h, 0, 0)
  }
  g.save()
  g.translate(-50, -h)
  if (tail) {
    g.save()
    body()
    part(tail, wag)
    g.restore()
  }
  for (const s of legs) if (s.index % 2) leg(g, s, r, sink, sway, h)
  if (model.hind) {
    g.save()
    g.translate(model.farOffset, -2.4)
    leg(g, model.hind, r, sink, sway, h, true)
    g.restore()
  }
  g.save()
  body()
  paint(g, torso)
  g.restore()
  for (const s of legs) if (!(s.index % 2)) leg(g, s, r, sink, sway, h)
  g.save()
  body()
  if (wing) part(wing, feather)
  rotate(g, head.pivot[0], head.pivot[1], nod)
  paint(g, head.layer)
  if (r.blink) eyelids(g, h)
  g.restore()
  g.restore()
  return h
}
