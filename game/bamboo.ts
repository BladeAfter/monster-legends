import type { roam } from './motion.ts'
import type { Limb } from './anatomy.ts'

type Pen = CanvasRenderingContext2D
type Step = ReturnType<typeof roam>
type Paw = {
  // Source outline, shoulder, sole and the offset into the far stance plane.
  mask: string
  root: [number, number]
  pad: [number, number]
  offset?: [number, number]
  stance?: number
  width: number
}
type Pose = {
  w: number
  h: number
  body: string
  legs: [Paw, Paw, Paw, Paw]
  eyes: number[][]
  undercoat?: { outline: string; fur: [number, number, number, number] }
}

// These coordinates belong to the standing illustrations, never the seated
// portraits. Keep the entire face, ears, neck and chest on one continuous skin.
// Legs are ordered hind near/far, front near/far. In the three-quarter view
// the far haunch is hidden. Its foot uses the matching hind cuff in perspective.
const cub: Paw = {
  mask: 'M28 180 Q92 158 104 217 Q110 236 101 247 L104 278 H26 Z',
  root: [71, 188],
  pad: [70, 273],
  stance: -21,
  width: 65,
}
const cubArm: Paw = {
  mask: 'M119 165 Q171 169 187 186 Q201 194 187 239 L198 281 H115 Q107 203 119 165Z',
  root: [155, 179],
  pad: [157, 277],
  stance: 9,
  width: 73,
}
const young: Paw = {
  mask: 'M0 204 L96 206 L96 260 Q87 291 96 314 V330 H0Z',
  root: [59, 212],
  pad: [51, 321],
  width: 76,
}
const adult: Paw = {
  mask: 'M28 217 L70 220 Q77 270 98 312 L98 383 H0 V257 L20 253Z',
  root: [50, 233],
  pad: [51, 376],
  width: 86,
}
const bambooPoses: Pose[] = [
  {
    w: 287,
    h: 278,
    body: 'M0 0H287V156L249 161 Q237 193 219 215 Q202 231 186 237 Q141 246 97 230 Q62 223 42 204 L0 201Z',
    legs: [
      cub,
      { ...cub, offset: [47, -9], stance: -5 },
      cubArm,
      { ...cubArm, offset: [62, -9], stance: 21 },
    ],
    eyes: [
      [191, 106, 23, 21],
      [253, 91, 13, 19],
    ],
  },
  {
    w: 331,
    h: 330,
    body: 'M0 0H331V169 L299 177 Q294 234 238 262 Q212 271 174 260 Q137 255 102 261 Q62 265 29 233 L0 221Z',
    legs: [
      young,
      { ...young, offset: [81, -12] },
      {
        mask: 'M154 189L233 189L244 247L229 258L251 330H157L161 314L144 276L145 229Z',
        root: [192, 200],
        pad: [202, 329],
        width: 85,
      },
      {
        mask: 'M296 191H331V330H252L239 265 Q282 235 296 191Z',
        root: [287, 201],
        pad: [296, 321],
        width: 71,
      },
    ],
    undercoat: { outline: 'M258 191Q297 191 299 258L262 292Q221 267 228 241Z', fur: [163, 222, 49, 36] },
    eyes: [
      [250, 66, 18, 16],
      [286, 63, 9, 12],
    ],
  },
  {
    w: 374,
    h: 383,
    body: 'M0 0H374V213L356 209L337 201 Q337 245 322 264 L336 307 L320 306 L320 328L299 331L290 346L269 337L260 319L237 345L228 325 Q170 302 121 291 Q62 283 28 254 L0 254Z',
    legs: [
      adult,
      { ...adult, offset: [72, -14], stance: 15 },
      {
        mask: 'M99 185 L187 181 Q208 215 200 290 Q197 322 224 355 V383H107L118 335L91 281L71 253Z',
        root: [149, 205],
        pad: [162, 382],
        stance: 16,
        width: 95,
      },
      {
        mask: 'M336 188H374V383H270L283 345 L317 320 L316 273Z',
        root: [345, 213],
        pad: [324, 369],
        width: 86,
      },
    ],
    undercoat: { outline: 'M307 209L343 231L347 312L311 347Q285 298 307 209Z', fur: [40, 230, 30, 53] },
    eyes: [
      [282, 62, 16, 14],
      [316, 59, 8, 10],
    ],
  },
]
export function bambooLegs(age: number): Limb[] {
  const { legs, w, h } = bambooPoses[age]
  return legs.map(({ root, pad, width, stance = 0, offset = [0, 0] }, index) => {
    const x = ((pad[0] + offset[0] + stance) * 100) / w
    const radius = (width * 50) / w
    return [
      index,
      ((root[0] + offset[0]) * 100) / w,
      ((root[1] + offset[1]) * 100) / h,
      x,
      ((pad[1] + offset[1]) * 100) / h,
      Math.max(0, x - radius),
      Math.min(100, x + radius),
      2 * radius,
    ]
  })
}

const cache = new WeakMap<HTMLImageElement, ReturnType<typeof bake>>()
function bake(art: HTMLImageElement, pose: Pose) {
  const { w, h, legs, body } = pose
  function layer(mask: string, paw?: Paw, far = false) {
    const sheet = document.createElement('canvas')
    const top = paw ? paw.root[1] - 8 : 0
    const left = paw ? Math.max(0, Math.min(paw.root[0], paw.pad[0]) - paw.width) : 0
    sheet.width = paw ? Math.min(w - left, 2 * paw.width) : w
    sheet.height = h - top
    const p = sheet.getContext('2d')!
    p.translate(-left, -top)
    if (paw === legs[3] && pose.undercoat) {
      // Reconstruct the concealed side of the far shoulder. Its exposed
      // triangle grows as the foot swings forward, underneath the chest.
      const {
        outline,
        fur: [x, y, fw, fh],
      } = pose.undercoat
      p.save()
      p.clip(new Path2D(outline))
      p.drawImage(
        art,
        (x * art.naturalWidth) / w,
        (y * art.naturalHeight) / h,
        (fw * art.naturalWidth) / w,
        (fh * art.naturalHeight) / h,
        left,
        top,
        sheet.width,
        sheet.height,
      )
      p.restore()
    }
    p.save()
    p.clip(new Path2D(mask))
    p.drawImage(art, 0, 0, w, h)
    p.restore()
    if (paw) {
      // Feather the socket into the coat. The sole never shares pixels with
      // a neighbouring foot, even at the extremes of the stride.
      if (far) {
        p.globalCompositeOperation = 'source-atop'
        p.fillStyle = paw === legs[1] ? '#100b1990' : '#180f2438'
        p.fillRect(0, 0, w, h)
      }
      p.globalCompositeOperation = 'destination-in'
      const fade = p.createLinearGradient(0, 0, 0, paw.width * 0.45)
      fade.addColorStop(0, 'transparent')
      fade.addColorStop(1, 'black')
      p.resetTransform()
      p.fillStyle = fade
      p.fillRect(0, 0, w, h)
    }
    return { sheet, left, top }
  }
  return { body: layer(body), feet: legs.map((p, i) => layer(p.mask, p, !!(i % 2))) }
}

const portraitEyes = [
  [
    [108, 80, 16, 15],
    [157, 77, 8, 14],
  ],
  [
    [170, 54, 12, 11],
    [205, 43, 6, 6],
  ],
  [[215, 36, 6, 4]],
]
function blink(g: Pen, eyes: number[][]) {
  for (const [x, y, rx, ry] of eyes) {
    g.save()
    g.translate(x, y)
    g.scale(rx, ry)
    const lid = g.createRadialGradient(0, 0, 0.5, 0, 0, 1.38)
    lid.addColorStop(0, '#48383a')
    lid.addColorStop(0.54, '#34282b')
    lid.addColorStop(1, '#402f3400')
    g.fillStyle = lid
    g.fillRect(-1.4, -1.4, 2.8, 2.8)
    g.beginPath()
    g.moveTo(-0.9, 0.09)
    g.quadraticCurveTo(0, -0.54, 0.87, 0.08)
    g.strokeStyle = '#1a1014'
    g.lineCap = 'round'
    g.lineWidth = 0.16
    g.stroke()
    g.restore()
  }
}

// The profile and Codex show the original, intact portrait. Keep its floor
// fixed while breathing and following the player, including on Canvas-only devices.
export function portrait(
  g: Pen,
  art: HTMLImageElement,
  id: number,
  age: number,
  w: number,
  h: number,
  t: number,
  closed: boolean,
  lean = 0,
) {
  g.save()
  g.transform(1, 0, Math.sin(t * 1.8) * 0.014 - lean * 0.2, 1 + 0.012 * Math.sin(2.7 * t) - lean * 0.25, 0, 0)
  g.drawImage(art, -w / 2, -h, w, h)
  if (id === 0 && closed) {
    g.translate(-w / 2, -h)
    g.scale(w / [207, 232, 375][age], h / [223, 239, 297][age])
    blink(g, portraitEyes[age])
  }
  g.restore()
}

export function drawBamboo(g: Pen, art: HTMLImageElement, age: number, r: Step, shadows: boolean) {
  const pose = bambooPoses[age]
  const { w, h, legs } = pose
  let model = cache.get(art)
  if (!model) {
    model = bake(art, pose)
    cache.set(art, model)
  }
  const stride = r.beat * 2 * Math.PI
  const breath = Math.sin(r.local * 2.7)
  const sink =
    h * (0.008 * breath + r.walk * (0.013 - 0.012 * Math.sin(2 * stride)) + 0.078 * r.sleep + 0.026 * r.sniff)
  const sway = w * (0.008 * r.walk * Math.sin(stride) + 0.012 * Math.sin(r.local * 1.8) + r.sniff * 0.025)
  const pitch =
    0.018 * r.walk * Math.cos(stride * 2) +
    0.052 * r.sniff +
    0.046 * r.sleep -
    0.035 * r.social -
    0.054 * r.play * Math.sin(8 * r.local)
  const baseY = h * 0.68
  g.save()
  g.scale(100 / w, 100 / w)
  g.translate(-w / 2, -h)
  function limb(index: number) {
    const { sheet, left, top } = model!.feet[index]
    const {
      stance = 0,
      root: [x, y],
      pad: [px, py],
      offset: [ox, oy] = [0, 0],
      width,
    } = legs[index]
    const p = r.paws[index]
    const reach = index === 2 ? r.play * Math.sin(8 * r.local) ** 2 : 0
    const lift = Math.min(0.24 * (py - y), w * (p.lift + reach * 0.06))
    const targetX = px + ox + stance + w * (p.x + reach * 0.052)
    const ground = py + oy + w * p.slope
    const targetY = ground - lift
    if (shadows && lift < width * 0.23) {
      g.save()
      g.globalAlpha *= 0.34 * (1 - lift / (width * 0.23))
      g.fillStyle = '#1b1122'
      g.beginPath()
      g.ellipse(targetX, ground - 2, width * 0.46, width * 0.078, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    // Solve from the planted toe back to its socket. Preserve paw width
    // and rotate the pad about the point of contact, not the ankle.
    const weight = 1 - (y + oy) / h
    const rx = x + ox + sway * weight - w / 2
    const ry = y + oy + sink * weight - baseY
    const ax = w / 2 + rx * Math.cos(pitch) - ry * Math.sin(pitch)
    const ay = baseY + rx * Math.sin(pitch) + ry * Math.cos(pitch)
    const roll = p.tilt * 0.46 - reach * 0.21
    const depth = index === 1 ? 0.8 : ox ? 0.92 : 1
    const sx = depth * Math.cos(roll)
    const sy = depth * Math.sin(roll)
    g.save()
    g.transform(
      sx,
      sy,
      (targetX - ax - sx * (px - x)) / (py - y),
      (targetY - ay - sy * (px - x)) / (py - y),
      targetX,
      targetY,
    )
    g.drawImage(sheet, left - px, top - py)
    g.restore()
  }
  limb(1)
  limb(3)
  g.save()
  g.translate(w / 2, baseY)
  g.rotate(pitch)
  g.translate(-w / 2, -baseY)
  g.transform(1, 0, -sway / h, 1 - sink / h, sway, sink)
  g.drawImage(model.body.sheet, 0, 0)
  if (r.blink) blink(g, pose.eyes)
  g.restore()
  limb(0)
  limb(2)
  g.restore()
}
