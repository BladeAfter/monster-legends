import { skeleton } from './anatomy.ts'
import type { roam } from './motion.ts'

type Walk = ReturnType<typeof roam>
const tau = 2 * Math.PI
const clamp = (v: number) => Math.min(1, Math.max(0, v))
function blend(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}

// Each intersection is shared by every adjacent face. Influences are computed
// only once per form. No silhouette is ever removed from the source texture.
export function bindSkin(id: number, level: number, detail: number) {
  const { head, legs, wing, tail } = skeleton(id, level)
  const [neck, base, eyeX, eyeY, left, top, , chin] = head
  const [fanX, fanY] = wing ?? [0, 0],
    [tailX, tailY] = tail ?? [0, 0]
  const serpent = id === 13 || id === 19
  const vertices = []
  for (let i = 0; i <= detail; i++) {
    const x = (i * 100) / detail
    let k = 0
    while (k < legs.length - 1 && legs[k + 1][3] <= x) k++
    const a = legs[k],
      b = legs[k + 1] ?? a
    const foot = a && b !== a ? clamp((x - a[3]) / (b[3] - a[3])) : 0
    const reach = a ? blend(31, 9, Math.min(Math.abs(x - a[3]), Math.abs(x - b[3]))) : 0
    for (let j = 0; j <= detail; j++) {
      const y = (j * 100) / detail
      const face = blend(left, eyeX - 3, x) * blend(chin, top, y)
      const wingWeight = wing ? blend(fanX + 8, fanX - 26, x) * blend(fanY + 21, fanY - 11, y) : 0
      const tailWeight = tail ? blend(tailX + 6, tailX - 22, x) * blend(id === 18 ? 84 : 91, tailY, y) : 0
      const leg = reach * blend(a?.[2] ?? 70, 94, y)
      const curl = serpent ? blend(44, 84, y) : id === 2 ? blend(65, 16, x) * blend(86, 54, y) : 0
      const tendril = id === 21 ? blend(46, 94, y) : 0
      const claw = id === 18 ? blend(51, 88, y) : 0
      vertices.push({
        x,
        y,
        face,
        wingWeight,
        tailWeight,
        leg,
        foot,
        near: a?.[0] ?? 0,
        far: b?.[0] ?? 0,
        curl,
        tendril,
        claw,
        core: 1 - blend(50, 98, y),
      })
    }
  }
  const xy = new Float32Array(vertices.length * 2)
  const dx = new Float32Array(4),
    dy = new Float32Array(4)
  return { id, detail, xy, vertices, dx, dy, neck, base, eyeX, eyeY, fanX, fanY, tailX, tailY, legs, serpent }
}
export type Skin = ReturnType<typeof bindSkin>

export function poseSkin(s: Skin, r: Walk, aspect: number) {
  const { id, vertices, xy, dx, dy, neck, base, tailX, tailY, fanX, fanY, legs } = s
  const t = r.local,
    pace = r.walk,
    stride = r.beat * tau
  const bob = Math.sin(2 * stride)
  const play = r.play * Math.sin(t * 8)
  const bend = s.serpent ? 0.35 : 1
  const sink =
    (1.05 * Math.sin(t * (2.1 + (id % 5) * 0.19)) + r.sleep * 7 + r.sniff * 2 + pace * (1.08 - 0.85 * bob)) *
    bend
  const sway = 1.28 * Math.sin(stride) * pace + 2.4 * r.sniff + play * 1.1
  const nod = Math.min(
    0.235,
    r.sleep * 0.118 +
      r.sniff * 0.17 +
      Math.sin(t * 2.25) * 0.036 +
      pace * 0.035 * Math.cos(2 * stride) -
      r.turning * 0.08 -
      r.social * (0.075 + 0.062 * Math.cos(t * 6)) -
      play * 0.085,
  )
  const sn = Math.sin(nod),
    cn = Math.cos(nod) - 1
  const wave = t * (id === 13 ? 3.9 : id === 19 ? 3.2 : 4.6)
  const flick =
    (0.095 + 0.056 * pace + 0.11 * r.play + 0.06 * r.social) *
    Math.sin(t * (2.4 + (id % 4) * 0.45) + 0.2 * Math.sin(stride)) *
    (1 - r.sleep)
  const flap =
    (0.074 * Math.cos(t * 3.1) + play * 0.115 + r.lift * (0.37 * Math.sin(tau * r.wing) - 0.07)) *
    (1 - r.sleep)
  const sf = Math.sin(flap),
    cf = Math.cos(flap) - 1
  const reach = play * play
  for (const [index] of legs) {
    const p = r.paws[index],
      fore = index > 1
    dx[index] = p.x * 100 + (index === 2 ? reach * 3 : 0) + (fore ? -3 : 3) * r.lift
    dy[index] =
      Math.max(-7.3, ((p.slope - p.lift) * 100) / aspect) - (index === 2 ? reach * 5 : 0) - 4 * r.lift
  }
  // Reserve room for overlapping toes in a three-quarter view. Give way
  // with the airborne paw first, keeping the supporting foot planted.
  for (let k = 1; k < legs.length; k++) {
    const [a, , , x] = legs[k - 1],
      [b, , , y] = legs[k]
    const overlap = dx[a] - dx[b] - (y - x) * 0.44
    if (overlap <= 0) continue
    const weight = r.paws[a].planted === r.paws[b].planted ? 0.5 : r.paws[a].planted ? 0 : 1
    dx[a] -= overlap * weight
    dx[b] += overlap * (1 - weight)
  }
  let n = 0
  for (const v of vertices) {
    const { x, y, face, core, wingWeight, tailWeight, leg } = v
    let u = sway * core,
      w = sink * core
    if (face) {
      u += face * ((x - neck) * cn - (y - base) * sn * aspect)
      w += face * (((x - neck) * sn) / aspect + (y - base) * cn)
    }
    if (wingWeight) {
      // Motion grows from the shoulder to the tips of the pinions.
      u += wingWeight * ((x - fanX) * cf - (y - fanY) * sf * aspect * 0.58)
      w += wingWeight * (((x - fanX) * sf) / aspect + (y - fanY) * cf)
    }
    if (tailWeight) {
      u -= tailWeight * (y - tailY) * flick * aspect
      w += (tailWeight * (x - tailX) * flick) / aspect
    }
    if (v.curl) {
      const phase = wave + x * 0.083 + y * 0.052
      const amount = (0.35 + pace * 0.65) * (1 - r.sleep)
      u += amount * v.curl * Math.sin(phase) * 4.1
      w += amount * v.curl * Math.cos(phase) * (s.serpent ? 1.5 : 4.2)
    }
    if (v.tendril) {
      u += v.tendril * 4.1 * Math.sin(wave + 0.15 * x + 0.035 * y)
      w += v.tendril * 3 * Math.cos(wave + 0.15 * x)
    }
    if (v.claw) {
      const grip = blend(32, 64, x)
      u +=
        v.claw *
        (grip * (play * 4 + 1.6 * Math.sin(t * 3.3)) +
          (1 - grip) * pace * 3 * Math.sin(2 * stride + x * 0.24))
      w -=
        v.claw *
        (grip * (reach * 5 + r.social * 3) + (1 - grip) * pace * 3 * Math.sin(stride + x * 0.14) ** 2)
    }
    if (leg) {
      const { near: a, far: b, foot: f } = v
      const knee = 4 * leg * (1 - leg)
      const flex = r.paws[a].tilt * (1 - f) + r.paws[b].tilt * f
      u = u * (1 - leg) + leg * (dx[a] * (1 - f) + dx[b] * f) + knee * flex * 5
      w = w * (1 - leg) + leg * (dy[a] * (1 - f) + dy[b] * f)
    }
    xy[n++] = Math.max(-22, Math.min(122, x + u))
    xy[n++] = Math.max(-31 / aspect, Math.min(100 + 31 / aspect, y + w))
  }
  // Prevent a folded wing or two passing toes from reversing the texture.
  // Project from the pivot side first, then reserve the opposite margin.
  const strideXY = 2 * (s.detail + 1),
    gap = 24 / s.detail
  for (let i = 0; i <= s.detail; i++) {
    for (let j = s.detail - 1; j >= 0; j--) {
      const x = 2 * i + j * strideXY,
        y = i * strideXY + 2 * j + 1
      xy[x] = Math.min(xy[x], xy[x + strideXY] - gap)
      xy[y] = Math.min(xy[y], xy[y + 2] - gap)
    }
    xy[2 * i] = Math.max(-22, xy[2 * i])
    xy[i * strideXY + 1] = Math.max(-31 / aspect, xy[i * strideXY + 1])
    for (let j = 1; j <= s.detail; j++) {
      const x = 2 * i + j * strideXY,
        y = i * strideXY + 2 * j + 1
      xy[x] = Math.max(xy[x], xy[x - strideXY] + gap)
      xy[y] = Math.max(xy[y], xy[y - 2] + gap)
    }
  }
  return xy
}
