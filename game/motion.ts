import { stage, sprite } from './lore.ts'
export const isDragon = (id: number) => id === 1 || id === 2
// The gait is phase-locked to the ground path. Takeoff and touchdown are
// eased separately so a wing beat never pushes the feet through the floor.
export function flightKey(id: number, l: number, phase: number) {
  if (!isDragon(id)) return poseKey(id, l, phase)
  const row = stage(l) * 4
  return 'fly' + id + '-' + (row + [0, 1, 2, 2, 1, 0, 3, 3, 0][Math.floor(phase * 9) % 9])
}
export function poseKey(id: number, l: number, step: number) {
  return 'walk' + id + '-' + (stage(l) * 4 + (Math.floor(step * 4) % 4))
}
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

export const winged = (id: number) => isDragon(id) || id === 9 || id === 10
// A separate pace, pause, leap and cadence for each species.
const pace = [0.94, 1.02, 0.94, 0.78, 1.45, 0.85, 1.14, 1.27, 0.62, 1.08, 1.23, 1.05]
const leap = [0.16, 0.09, 0.09, 0.06, 0.23, 0.1, 0.21, 0.19, 0.035, 0.12, 0.16, 0.14]
const smooth = (t: number) => ease(Math.min(1, Math.max(0, t)))
const range = (t: number, a: number, b: number, edge = 0.25) =>
  smooth((t - a) / edge) * smooth((b - t) / edge)
export const companionWidth = (n: number, level: number) =>
  Math.min(42.8 * [0.72, 0.93, 1.16][stage(level)], n * 40 * 0.25)
// Offsets are relative to the projected width of the walkable patch.
// Separate lanes prevent crossing feet or flying through another resident.
export function roam(
  id: number,
  level: number,
  n: number,
  i: number,
  count: number,
  clock: number,
  seed: number,
  still = false,
) {
  const t = still ? 0 : clock,
    age = stage(level),
    len = n * 40,
    sz = companionWidth(n, level)
  const local = t * pace[id] + ((seed + id * 1.738 + i * 6.31) % 20)
  const cycle = local % 24,
    u = cycle % 12
  const going = u < 3.5,
    back = u >= 4.3 && u < 9.8
  const f = travel(id, level, local)
  const flight = !still && winged(id) && (back || (id === 9 && going))
  const active = !still && (going || back)
  const stride = (going ? (u / 3.5) * (count === 1 ? 5 : 3) : ((u - 4.3) / 5.5) * (count === 1 ? 7 : 5)) % 1
  const wing = (local * (id === 2 ? 1.48 : 1.82)) % 1
  const social = count > 1 && !still ? range((t + seed) % 16, 9, 11.5, 0.52) : 0
  const sleep = still ? 0 : range(cycle, 21.9, 23.84, 0.35) * (1 - social)
  const play = still ? 0 : range(cycle, 9.95, 11.84, 0.3)
  const lift = flight
    ? back
      ? f.height
      : 0.5 * Math.sin((u / 3.5) * Math.PI)
    : active
      ? leap[id] * Math.max(0, -Math.sin(stride * 6.283))
      : 0
  const lane = i - (count - 1) / 2
  const side = lane < 0 ? 1 : lane > 0 ? -1 : Math.floor(t * 1.8) % 2 ? 1 : -1
  const face = still ? 1 : social > 0.45 ? side : f.face
  const r = still ? 0 : f.r
  const pos = count === 1 ? 0.205 * r : count === 2 ? lane * 0.346 + 0.07 * r : lane * 0.226 + 0.035 * r
  const dx = pos * (1 - social) + lane * (count === 2 ? 0.295 : 0.221) * social
  // The complete projected footprint, including feet, fits the rhombus.
  const x = dx * len
  const depth = still ? 0 : Math.sin((local * Math.PI) / 6) * Math.sin(local * 0.19)
  const edge = 10.4 * (n - (Math.abs(x) + sz * 0.5) / 21.4)
  const y = Math.min(
    0.88 * edge,
    len * (count === 3 && i !== 1 ? 0.011 + depth * 0.018 : 0.056 + depth * 0.046),
  )
  const jump = sz * (lift * (1 - social) + social * 0.16 * Math.abs(Math.sin(t * 7 + i)))
  const blink = !still && (sleep > 0.45 || (local % 2.91 > 2.77 && !active))
  const pose =
    active && social < 0.55
      ? flight
        ? flightKey(id, level, wing)
        : poseKey(id, level, stride)
      : id < 2 && blink
        ? 'pose' + id + '-' + (age * 3 + 2)
        : sprite(id, level)
  return {
    x,
    y,
    sz,
    face,
    jump,
    flight,
    active: active && social < 0.55,
    pose,
    sleep,
    play,
    blink,
    social,
    local,
    wing,
  }
}
