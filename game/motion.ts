import { stage, sprite } from './lore.ts'
export const isDragon = (id: number) => id === 9 || id === 23
// The gait is phase-locked to the ground path. Takeoff and touchdown are
// eased separately so a wing beat never pushes the feet through the floor.
export const flightKey = (id: number, l: number, _phase: number) => sprite(id, l)
export const poseKey = flightKey
export const residentArt = (id: number, level: number) =>
  id === 0 ? 'pose0-' + stage(level) * 3 : sprite(id, level)
const ease = (x: number) => x * x * (3 - 2 * x)
export function travel(id: number, l: number, t: number) {
  const phase = (t + 12) % 12
  const wing = (phase * (id === 1 ? 1.82 : 1.48)) % 1
  const a = Math.min(1, phase / 3.5),
    q = Math.max(0, Math.min(1, (phase - 4.3) / 5.5))
  const flight = phase >= 4.3 && phase < 9.8
  const walking = phase < 3.5
  const stride = (a * 5) % 1
  const height = flight ? Math.sin(Math.PI * q) * (0.51 + 0.05 * Math.sin(wing * 6.283 - 1.45)) : 0
  const r = walking ? -1 + 2 * a : 1 - 2 * ease(q)
  const down = phase >= 10 && phase < 10.27 ? Math.sin((phase - 10) * 11.63) : 0
  return {
    r,
    wing,
    height,
    flight,
    walking,
    down,
    face: phase >= 3.98 && phase < 11.82 ? -1 : 1,
    depth: 0.036 * Math.sin((phase / 12) * 6.283),
    stride,
    key: flight ? flightKey(id, l, wing) : poseKey(id, l, walking ? stride : 0.29),
  }
}

export const winged = (id: number) => [6, 7, 9, 10, 16, 23].includes(id)
// Metres in this gait model are expressed in body lengths. Pace varies with
// species, age and stride. No airborne frames belong to a walking cycle.
const pace = [
  0.91, 1.08, 0.96, 0.78, 1.36, 0.86, 1.15, 1.21, 0.7, 1.14, 1.24, 1.01, 0.71, 0.92, 0.72, 1.25, 1.2, 1.17,
  1.12, 0.85, 1.04, 0.88, 1.03, 0.96,
]
const stepLength = [
  0.249, 0.36, 0.33, 0.3, 0.36, 0.32, 0.39, 0.4, 0.26, 0.26, 0.36, 0.3, 0.27, 0.32, 0.26, 0.41, 0.33, 0.39,
  0.29, 0.35, 0.3, 0.34, 0.32, 0.4,
]
const pickup = [
  0.062, 0.055, 0.052, 0.043, 0.07, 0.058, 0.071, 0.064, 0.039, 0.047, 0.061, 0.062, 0.046, 0.05, 0.045,
  0.071, 0.05, 0.069, 0.04, 0.05, 0.061, 0.05, 0.05, 0.062,
]
const smooth = (t: number) => ease(Math.min(1, Math.max(0, t)))
const tau = Math.PI * 2
const wrap = (t: number) => t - Math.floor(t)
const range = (t: number, a: number, b: number, edge = 0.25) =>
  smooth((t - a) / edge) * smooth((b - t) / edge)
export const companionWidth = (n: number, level: number) =>
  Math.min(42.8 * [0.72, 0.93, 1.16][stage(level)], n * 40 * 0.25)

// Integrate a trapezoidal velocity profile. Feet advance with distance, even
// through a frame drop, a change of pace or a change to the habitat size.
function advance(x: number) {
  const a = 0.16
  if (x < 0) return 0
  if (x > 1) return 1
  if (x < a) return (x * x) / (2 * a * (1 - a))
  if (x > 1 - a) return 1 - (1 - x) ** 2 / (2 * a * (1 - a))
  return (x - a / 2) / (1 - a)
}

export function pawCycle(phase: number, stride: number, lift: number, weight: number) {
  const p = wrap(phase),
    support = 0.56
  // Contact has unit negative velocity in body space. The other 44% of
  // the cycle is a swing with the same tangents at toe-off and heel strike.
  const swing = Math.max(0, (p - support) / (1 - support))
  const height = Math.sin(Math.PI * swing) ** 2
  const x = (support / 2 - p + ease(swing)) * stride * weight
  return {
    x,
    lift: lift * height * weight,
    tilt: -Math.sin(swing * tau) * 0.19 * weight,
    planted: p <= support,
  }
}

// The three visible positions are independent. A fourth or fifth resident
// takes one position at a time; the two neighbours keep their routes.
export function residentSlot(total: number, slot: number, seconds: number) {
  if (total <= 3) return { index: slot, opacity: 1 }
  const turn = Math.floor(seconds / 24)
  const advance = Math.floor((turn + 2 - slot) / 3)
  const index = (slot + 3 * advance) % total
  const elapsed = seconds - turn * 24
  if (turn > 0 && (turn - 1) % 3 === slot) return { index, opacity: smooth(elapsed / 0.4) }
  if (turn % 3 === slot) return { index, opacity: smooth((24 - elapsed) / 0.4) }
  return { index, opacity: 1 }
}

function soloRoute(id: number, local: number, seed: number, len: number, still: boolean, extras: boolean) {
  const time = local % 24
  const stops = [0, 5.4, 11.55, 16.7, 24]
  const leg = time < stops[1] ? 0 : time < stops[2] ? 1 : time < stops[3] ? 2 : 3
  const duration = [4.16, 4.48, 3.7, 4.32][leg]
  const p = (time - stops[leg]) / duration
  const flip = wrap(seed * 0.71) > 0.5 ? -1 : 1
  const sign = (leg % 2 === 0 ? 1 : -1) * flip
  const anchors = [-1, 0.94, -0.58, 0.67, -1]
  const z = id === 0 ? [0.066, 0.056, 0.103, 0.034, 0.066] : [0.02, 0.045, 0.104, -0.019, 0.02]
  const span = id === 0 ? 0.218 : 0.24
  const curves = id === 0 ? [0.022, -0.016, 0.021, 0.026] : [0.044, -0.046, -0.027, 0.048]
  const pause = stops[leg + 1] - time
  return {
    x0: flip * anchors[leg] * span * len,
    y0: z[leg] * len,
    dx: flip * (anchors[leg + 1] - anchors[leg]) * span * len,
    dy: (z[leg + 1] - z[leg]) * len,
    bend: curves[leg] * len,
    p,
    turning: still ? 0 : range(pause, 0, 0.5, 0.25),
    face: still ? 1 : pause < 0.25 ? -sign : sign,
    sleep: still ? 0 : range(time, 21.2, 23.4, 0.54),
    play: extras && !still ? range(time, 9.9, 11.26, 0.34) : 0,
    sniff: still ? 0 : range(time, 4.09, 5.13, 0.43),
    social: 0,
    flightLeg: leg === 1,
  }
}

// Waypoints are in habitat widths. Two residents approach one another;
// in a trio the centre resident greets the left and right in turn.
// All legs end in a stationary interval for looking, playing or turning.
const pair = [
  [-0.127, 0.069],
  [-0.234, 0.041],
  [-0.139, 0.047],
  [-0.216, 0.064],
]
const flank = [
  [-0.203, 0.034],
  [-0.255, 0.049],
  [-0.226, 0.025],
  [-0.255, 0.049],
]
const middle = [
  [0.014, 0.118],
  [-0.036, 0.096],
  [-0.014, 0.118],
  [0.036, 0.096],
]
function sharedRoute(
  id: number,
  i: number,
  count: number,
  t: number,
  seed: number,
  len: number,
  still: boolean,
  extras: boolean,
) {
  const centre = count === 3 && i === 1
  const right = i === count - 1
  const waypoints = count === 2 ? pair : centre ? middle : flank
  const period = 5.5
  const clock = still ? 0 : (t + seed) % (period * 4)
  const leg = Math.floor(clock / period)
  const elapsed = clock - leg * period
  const k = (leg + (right && count === 3 ? 2 : 0)) % 4
  const [sx, sy] = waypoints[k],
    [ex, ey] = waypoints[(k + 1) % 4]
  const mirror = right ? -1 : 1
  const dx = (ex - sx) * mirror * len
  const dy = (ey - sy) * len
  // On the outward pass the flank steps back first. On the return the
  // middle moves first. Even residents of different speeds keep clearance.
  const inward = leg % 2 === 1
  const delay = count === 2 ? (i === leg % 2 ? 0 : 0.62) : centre === inward ? 0 : 1.6
  const duration = (count === 2 ? 2.66 : 1.74) / Math.max(0.87, Math.min(pace[id], 1.18))
  const p = (elapsed - delay) / duration
  const turn = !centre || !inward
  const face = Math.sign(dx)
  const greeting = inward && (count === 2 || centre || k === 3)
  return {
    x0: sx * mirror * len,
    y0: sy * len,
    dx,
    dy,
    p,
    bend: (count === 2 ? (right ? 0.019 : -0.014) : centre ? 0.009 : 0.007) * len,
    turning: !still && turn ? range(elapsed, 4.94, period, 0.28) : 0,
    face: still ? mirror : turn && elapsed > period - 0.28 ? -face : face,
    social: !still && extras && greeting ? range(elapsed, 3.75, 4.95, 0.29) : 0,
    sleep: !still && !inward && (i + leg / 2) % 2 === 0 ? range(elapsed, 3.78, 4.94, 0.36) : 0,
    sniff: !still && !greeting && inward ? range(elapsed, 3.75, 4.94, 0.35) : 0,
    play: !still && extras && !inward && (i + leg / 2) % 2 === 1 ? range(elapsed, 3.78, 4.94, 0.32) : 0,
    flightLeg: leg === 1,
  }
}

export function roam(
  id: number,
  level: number,
  n: number,
  i: number,
  count: number,
  clock: number,
  seed: number,
  still = false,
  extras = true,
) {
  const t = still ? 0 : clock,
    age = stage(level),
    sz = companionWidth(n, level),
    len = n * 40
  // Keep at least six samples per full paw cycle at 15 FPS on the longest
  // crossing. Slow the cub's travel as well as the feet so contact stays fixed.
  const soloBamboo = id === 0 && count === 1
  const tempo = pace[id] * (age === 0 ? (soloBamboo ? 0.86 : 1.07) : 1)
  const local = still ? 0 : t * tempo + wrap(seed * 0.371 + id * 0.292 + i * 0.371) * 24
  const { x0, y0, dx, dy, bend, p, turning, face, sleep, play, sniff, social, flightLeg } =
    count === 1
      ? soloRoute(id, local, seed, len, still, extras)
      : sharedRoute(id, i, count, t, seed, len, still, extras)
  const u = advance(p)
  const x = still && count === 1 ? 0 : x0 + dx * u
  const edge = 10.4 * (n - (Math.abs(x) + sz * 0.5) / 21.4) * 0.9
  const deep = still && count === 1 ? 0 : y0 + dy * u + 4 * u * (1 - u) * bend
  const y = Math.max(-edge, Math.min(edge, deep))
  const flight = !still && winged(id) && flightLeg && p > 0 && p < 1
  const lift = flight ? range(p, 0, 1, 0.27) * (1 - social) : 0
  const wing = wrap(local * (id === 2 ? 1.38 : id === 9 ? 1.64 : 1.78))
  const jump = sz * lift * ((id === 9 ? 0.69 : 0.55) - 0.035 * Math.cos(tau * wing))
  const walk = still ? 0 : range(p, 0, 1, 0.115) * (1 - lift)
  const stride = soloBamboo ? 0.304 : stepLength[id] * (age === 0 ? 0.84 : 1) * (id === 0 ? 1 : 0.8)
  const distance = Math.hypot(dx, dy)
  const phase = (distance * u) / (stride * sz)
  const beat = wrap(phase)
  const blink = !still && (sleep > 0.5 || wrap(local / 3.43 + seed) < 0.046)
  // The rear limbs trail the opposite front limbs. Short-legged hatchlings
  // pick their feet up sooner, and the tortoise takes a slower four-beat walk.
  const lag = id === 0 || id === 8 ? 0.25 : id === 4 || id === 7 ? 0.47 : 0.36
  // Sample the actual curved track at the planted toe. A linear tangent
  // makes paws slide vertically on the bends, especially on short routes.
  const paws = [lag, lag + 0.5, 0, 0.5].map((shift) => {
    const paw = pawCycle(phase + shift, stride, pickup[id], walk)
    const du = (paw.x * sz) / distance
    const slope = (dy * du + 4 * bend * du * (1 - 2 * u - du)) / sz
    return { ...paw, slope, x: (paw.x * Math.abs(dx)) / distance }
  })
  const pose = residentArt(id, level)
  return {
    x,
    y,
    sz,
    face,
    jump,
    flight,
    active: walk > 0 || flight,
    pose,
    sleep,
    play,
    blink,
    social,
    local,
    wing,
    walk,
    beat,
    paws,
    lift,
    sniff,
    turning,
  }
}

// A display stand or arena slot has no ground travel. Keep the living pose
// and gestures, but don't cycle through a habitat route on the spot.
export function anchor(r: ReturnType<typeof roam>) {
  r.x = r.y = r.jump = r.walk = r.turning = r.sleep = r.lift = 0
  r.face = 1
  r.active = r.flight = false
  r.paws.forEach((p) => {
    p.x = p.lift = p.slope = p.tilt = 0
    p.planted = true
  })
  return r
}
