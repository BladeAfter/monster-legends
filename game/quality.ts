export const rates = [15, 20, 24, 30, 40, 45, 60, 90, 120]
export const names = ['Mínima', 'Baixa', 'Média', 'Alta', 'Máxima', 'Personalizado', 'Automático']
export const networks = ['Economia extrema', 'Conexão lenta', 'Equilibrado', 'Conexão rápida', 'Automático']
export const scale = [50, 65, 80, 100, 125],
  limits = [256, 512, 1024, 2048, 4096],
  recommended = [15, 30, 30, 60, 60]
export function profile(n: number) {
  const high = n >= 3,
    med = n >= 2
  return {
    resolution: n,
    textures: n,
    models: med ? 2 : n,
    shadows: med ? n - 1 : 0,
    distance: n,
    particles: n,
    water: n,
    falls: n > 0,
    clouds: n > 0,
    leaves: n > 0,
    creatures: n === 0 ? 1 : med ? 2 : 1,
    play: med,
    reflections: med,
    lighting: high,
    bloom: high,
    aa: med,
    post: high,
    weather: n === 4,
    elements: n > 0,
    battle: med ? 2 : n,
    cinema: med,
    shake: high,
    animations: n > 0,
    decor: n > 0,
    damage: n > 0,
  }
}
export type Graphics = ReturnType<typeof profile>
export const channels = ['Geral', 'Música', 'Criaturas', 'Batalhas', 'Ambiente', 'Interface', 'Nascimento']
export const factory = {
  mode: 6,
  fps: 30,
  data: 4,
  battery: false,
  meter: false,
  adaptive: false,
  custom: profile(2),
  volume: [85, 65, 80, 80, 60, 80, 85],
  sensitivity: 100,
  zoom: 100,
  size: 100,
  contrast: false,
  colors: false,
  noFlash: false,
  simple: false,
  noShake: false,
  noMovie: false,
  lessDust: false,
  labels: true,
}
export type Options = typeof factory
export type Hardware = {
  deviceMemory?: number
  hardwareConcurrency?: number
  connection?: { saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number }
}
export function autoTier(h: Hardware) {
  const mem = h.deviceMemory ?? 4,
    cpu = h.hardwareConcurrency ?? 4
  return mem <= 1 || cpu <= 2 ? 0 : mem <= 2 || cpu <= 3 ? 1 : mem >= 8 && cpu >= 8 ? 3 : 2
}
export function networkMode(h: Hardware, latency = 0, errors = 0) {
  const a = h.connection,
    mb = a?.downlink ?? Infinity,
    rtt = Math.max(latency, a?.rtt || 0)
  return a?.saveData || a?.effectiveType?.includes('2g') || mb <= 0.3 || errors >= 2 || rtt > 950
    ? 0
    : a?.effectiveType === '3g' || rtt >= 450 || mb <= 1.2 || errors > 0
      ? 1
      : mb >= 8 && a?.downlink && rtt < 160
        ? 3
        : 2
}
export function resolve(o: Options, hw: Hardware, penalty = 0, network = networkMode(hw), still = false) {
  const base = o.mode === 6 ? autoTier(hw) : o.mode
  const v = { ...(base === 5 ? o.custom : profile(base)) }
  const auto = o.mode === 6 || o.adaptive
  if (auto) {
    if (penalty >= 1) v.particles = Math.min(1, v.particles)
    if (penalty >= 2) v.shadows = 0
    if (penalty >= 3) v.reflections = false
    if (penalty >= 4) v.distance = 0
    if (penalty >= 5) v.resolution = Math.max(0, v.resolution - 2)
    if (penalty >= 6)
      Object.assign(v, {
        decor: false,
        falls: false,
        leaves: false,
        water: 0,
        lighting: false,
        weather: false,
        post: false,
        bloom: false,
        play: false,
        models: 1,
        particles: 0,
      })
  }
  if (o.battery)
    Object.assign(v, {
      resolution: Math.min(v.resolution, 1),
      particles: 0,
      leaves: false,
      clouds: false,
      falls: false,
      decor: false,
      weather: false,
      water: 0,
      reflections: false,
      bloom: false,
      lighting: false,
      post: false,
      play: false,
      cinema: false,
      shake: false,
      animations: false,
      creatures: Math.min(1, v.creatures),
      models: 0,
      shadows: 0,
    })
  if (o.noShake) v.shake = false
  if (o.lessDust) v.particles = Math.min(1, v.particles)
  if (o.noMovie) v.cinema = false
  if (o.simple) {
    v.models = 0
    v.creatures = Math.min(1, v.creatures)
    v.play = false
  }
  if (still)
    Object.assign(v, {
      animations: false,
      creatures: 0,
      cinema: false,
      shake: false,
      damage: false,
      particles: 0,
      play: false,
      weather: false,
      water: 0,
      falls: false,
      leaves: false,
      clouds: false,
      battle: 0,
      elements: false,
    })
  if (o.noFlash) {
    v.bloom = false
    v.post = false
  }
  const data = o.data === 4 ? network : o.data
  return {
    ...v,
    base,
    auto,
    data,
    delivery: Math.min(v.textures, [0, 1, 3, 4][data]),
    fps: Math.min(o.battery ? 20 : 120, o.fps),
    still,
  }
}
const browser = typeof window !== 'undefined'
const hw = (): Hardware => (browser ? navigator : {})
const key = 'origins.device.performance.v1'
export function parseOptions(raw: string): Options {
  const v = JSON.parse(raw),
    o = structuredClone(factory)
  for (const k of Object.keys(o) as (keyof Options)[])
    if (typeof o[k] === 'boolean' && typeof v?.[k] === 'boolean') Object.assign(o, { [k]: v[k] })
  const num = (x: number, m: number, d: number, min = 0) =>
    Number.isInteger(x) && x >= min && x <= m ? x : d
  o.mode = num(v?.mode, 6, 6)
  o.data = num(v?.data, 4, 4)
  o.fps = rates.includes(v?.fps) ? v.fps : (recommended[o.mode === 6 ? autoTier(hw()) : o.mode] ?? 30)
  o.volume = o.volume.map((d, i) => num(v?.volume?.[i], 100, d))
  for (const k of Object.keys(o.custom) as (keyof Graphics)[]) {
    const ref = o.custom[k],
      x = v?.custom?.[k]
    if (
      typeof ref === 'boolean'
        ? typeof x === 'boolean'
        : Number.isInteger(x) &&
          x >= 0 &&
          x <= (k === 'shadows' ? 3 : ['models', 'battle', 'creatures'].includes(k) ? 2 : 4)
    )
      Object.assign(o.custom, { [k]: x })
  }
  o.size = num(v?.size, 135, 100, 90)
  o.zoom = num(v?.zoom, 180, 100, 40)
  o.sensitivity = num(v?.sensitivity, 180, 100, 40)
  return o
}
function read() {
  if (browser)
    try {
      const raw = localStorage.getItem(key)
      if (new URLSearchParams(location.search).has('leve'))
        return parseOptions(JSON.stringify({ ...(raw ? JSON.parse(raw) : {}), mode: 0, data: 0, fps: 15 }))
      if (raw) return parseOptions(raw)
    } catch {}
  return parseOptions('{}')
}
export let options = read()
export const stats = {
  fps: 0,
  average: 0,
  ms: 0,
  rtt: 0,
  errors: 0,
  frames: 0,
  penalty: 0,
  draws: 0,
  objects: 0,
  particles: 0,
  bytes: 0,
  decoded: 0,
  display: 0,
  scene: '',
  lost: false,
  saved: true,
}
let legacyStill = false,
  net = networkMode(hw()),
  revision = 0
export const quality = resolve(options, hw(), 0, net)
const events = new Set<() => void>()
export const version = () => revision
export function watch(fn: () => void) {
  events.add(fn)
  return () => {
    events.delete(fn)
  }
}
function emit() {
  Object.assign(quality, resolve(options, hw(), stats.penalty, net, legacyStill))
  revision++
  for (const f of events) f()
}
export function accountMotion(still: boolean) {
  if (legacyStill !== still) {
    legacyStill = still
    emit()
  }
}
export function configure(patch: Partial<Options>) {
  options = parseOptions(JSON.stringify({ ...options, ...patch }))
  if (patch.mode !== undefined || patch.adaptive !== undefined) {
    stats.penalty = 0
    resetWindow()
  }
  try {
    localStorage.setItem(key, JSON.stringify(options))
    stats.saved = true
  } catch {
    stats.saved = false
  }
  emit()
}
export function setProfile(mode: number) {
  configure({
    mode,
    custom: profile(quality.base === 5 ? 2 : quality.base),
    fps: recommended[mode === 6 ? autoTier(hw()) : mode] ?? options.fps,
    adaptive: false,
    ...(mode === 5 ? { custom: options.mode === 5 ? options.custom : profile(quality.base) } : {}),
  })
}
export function tune(p: Partial<Graphics>) {
  configure({ mode: 5, custom: { ...(options.mode === 5 ? options.custom : profile(quality.base)), ...p } })
}
export function networkSample(ms: number, ok: boolean) {
  if (ok) stats.rtt = ms
  stats.errors = ok ? Math.max(0, stats.errors - 1) : stats.errors + 1
  stats.lost = !ok
  const next = networkMode(hw(), stats.rtt, stats.errors)
  if (next !== net && options.data === 4) {
    net = next
    emit()
  } else net = next
}
export function surfaceRatio(w: number, h: number, dpr: number) {
  // Pixel count is capped even on mobile devices reporting DPR 3 or 4.
  const cap = (hw().deviceMemory ?? 4) <= 2 ? 1150000 : quality.resolution === 4 ? 4500000 : 2600000
  return Math.min((Math.min(2, dpr) * scale[quality.resolution]) / 100, Math.sqrt(cap / Math.max(1, w * h)))
}
export function due(time: number, next: number, fps: number) {
  const step = 1000 / fps
  return time + 0.45 < next ? 0 : (!next || time - next > step * 2 ? time : next) + step
}
let since = 0,
  samples = 0,
  sum = 0,
  last = 0,
  drops = 0,
  good = 0,
  hold = 0,
  seconds = 0
function resetWindow() {
  since = samples = sum = last = drops = good = hold = seconds = stats.frames = stats.fps = stats.average = 0
}
export function adaptation(p: number, weak: number, strong: number) {
  return weak >= 3 ? Math.min(6, p + 1) : strong >= 8 ? Math.max(0, p - 1) : p
}
export function measured(ms: number, cpu: number, scene: string) {
  if (scene !== stats.scene || ms - last > 700) {
    resetWindow()
    stats.scene = scene
  }
  if (last) {
    seconds += ms - last
    stats.frames++
  }
  last = ms
  if (!since) {
    since = ms
    return
  }
  samples++
  sum += cpu
  if (ms - since < 1500) return
  stats.fps = (samples * 1000) / (ms - since)
  stats.ms = sum / samples
  stats.average = (stats.frames * 1000) / seconds
  if (quality.auto && !options.battery && scene !== 'Prévia') {
    const bad = stats.fps < quality.fps * 0.79 || stats.ms > 910 / quality.fps
    drops = bad ? drops + 1 : 0
    good = !bad && stats.fps > quality.fps * 0.93 && stats.ms < 550 / quality.fps ? good + 1 : 0
    const p = adaptation(stats.penalty, drops, good)
    if (ms > hold && p !== stats.penalty) {
      stats.penalty = p
      drops = good = 0
      hold = ms + 6500
      emit()
    }
  }
  samples = sum = 0
  since = ms
}
export function probeScreen() {
  let n = 0,
    last = 0,
    start = 0
  function step(ms: number) {
    if (document.hidden) return
    if (start === 0) start = ms
    if (last) n++
    last = ms
    if (ms - start > 900) {
      stats.display = Math.round((n * 1000) / (ms - start))
      return
    }
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
export function curtain() {
  return typeof document !== 'undefined' && (document.hidden || suspended)
}
let suspended = false
export function setSuspended(v: boolean) {
  suspended = v
  if (browser) {
    document.documentElement.toggleAttribute('data-asleep', v)
    window.dispatchEvent(new Event('origins:visibility'))
  }
}
export const dust = (n: number) => Math.ceil(n * [0, 0.14, 0.43, 0.75, 1][quality.particles])
export const audioVolume = (i: number) => (options.volume[0] * options.volume[i]) / 10000
