import { spell } from './spells'
import { landmarks } from './anatomy'
import { portrait } from './bamboo'
import { drawSkeleton } from './gait'
import { roam, isDragon, winged, flightKey, poseKey } from './motion'
import { rig } from './rig'
import { stage, sprite, colors, elements } from './lore'
import type { Pos } from './island'
import { img, ready, url } from './media'
export { img, ready, prepare } from './media'
import { audioVolume, quality, options, surfaceRatio, curtain, watch } from './quality'
import { later, cancel, particles, meter } from './clock'
export const prefs = { fx: true, music: true, hd: true, particles: true, still: false }
let audio: AudioContext | undefined
const clips = new Map<string, Promise<AudioBuffer>>()
const sources = new Set<AudioBufferSourceNode>()
function silence() {
  for (const source of sources) source.stop()
  sources.clear()
}
if (typeof document !== 'undefined') {
  const sync = () => {
    if (curtain()) {
      silence()
      void audio?.suspend().catch(() => {})
    }
  }
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('origins:visibility', sync)
  watch(silence)
}
export function sound(k = '', rate = 1) {
  if (!window.AudioContext || !prefs.fx || curtain()) return
  const channel = k === 'strike' ? 3 : ['bite', 'growl', 'coo'].includes(k) ? 2 : 5
  if (!k || !audioVolume(channel) || quality.data === 0) return
  const ctx = (audio ??= new AudioContext())
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  const started = performance.now()
  if (!clips.has(k))
    clips.set(
      k,
      fetch(url(k + '.mp3'))
        .then((r) => r.arrayBuffer())
        .then((v) => ctx.decodeAudioData(v)),
    )
  clips
    .get(k)!
    .then((buffer) => {
      if (!audioVolume(channel) || curtain() || !prefs.fx || performance.now() - started > 1100) return
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = buffer
      source.playbackRate.value = rate
      gain.gain.value = 0.4 * audioVolume(channel)
      source.connect(gain).connect(ctx.destination)
      sources.add(source)
      source.onended = () => sources.delete(source)
      source.start()
    })
    .catch(() => clips.delete(k))
}
export const rand = (i: number) => Math.abs(Math.sin(i * 375.7) * 981.3) % 1
const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function fit(el: HTMLCanvasElement, g: CanvasRenderingContext2D) {
  const w = el.clientWidth,
    h = el.clientHeight,
    r = surfaceRatio(w, h, devicePixelRatio)
  if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) {
    el.width = Math.round(w * r)
    el.height = Math.round(h * r)
  }
  meter(g)
  g.setTransform(r, 0, 0, r, 0, 0)
  g.imageSmoothingEnabled = quality.aa
  g.imageSmoothingQuality = quality.models > 1 ? 'high' : 'low'
  return { w, h }
}
export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  if (!r || !quality.bloom) return
  const b = g.createRadialGradient(x, y, 0, x, y, r)
  b.addColorStop(0, c)
  b.addColorStop(1, c.slice(0, 7) + '00')
  g.fillStyle = b
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
export function shadow(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (!quality.shadows) return
  g.save()
  g.translate(x, y)
  g.scale(1, 0.16)
  if (quality.shadows === 1 || !quality.bloom) {
    g.beginPath()
    g.ellipse(0, 0, r * 0.8, r, 0, 0, 7)
    g.fillStyle = '#1c122868'
    g.fill()
    g.restore()
    return
  }
  if (quality.shadows === 3) glow(g, r * 0.15, 0, r * 1.22, '#160c25a6')
  glow(g, 0, 0, r, '#161223ef')
  glow(g, r * 0.14, 0, r * 0.72, '#0e100ce3')
  g.restore()
}
export class CareWorld {
  when = 0
  mode = ''
  skill = 0
  level: number
  next: number
  drag?: Pos
  from?: Pos
  mouth = { x: 0, y: 0 }
  mute = false
  dispose: () => void
  constructor(el: HTMLCanvasElement, id: number, level: number, env: number) {
    this.level = this.next = level
    this.species = id
    const g = el.getContext('2d', { alpha: false })!,
      bg = img('world' + env),
      food = img('u1'),
      col = colors[env],
      tint = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16) / 255)
    const model =
      quality.models === 2 && quality.creatures === 2
        ? rig(Math.min(850, Math.floor(innerHeight * devicePixelRatio)))
        : undefined
    const pose = (l: number, j: number) => img(sprite(id, l))
    pose(level, 0)
    pose(level, 1)
    pose(level, 2)
    let frame = 0,
      prev = 0
    const start = performance.now()
    const render = (ms: number) => {
      frame = later(render, 'Cuidados')
      const { w, h } = fit(el, g)
      if (!w || !h) return
      const t = prefs.still || !quality.creatures ? 3 : (ms - start) / 1000,
        dt = prefs.still ? 5 : (ms - this.when) / 1000,
        feed = this.mode === 'feed' && dt < 1.23
      const ev =
        quality.cinema && this.mode === 'feed' && stage(this.level) !== stage(this.next)
          ? Math.max(0, dt - 0.93)
          : 0
      const skill = this.mode === 'skill' && dt < 1.5,
        touch = this.mode === 'touch' && dt < 1.25
      const energy = ev > 0 ? Math.sin(Math.PI * clamp(ev / 3)) : skill ? Math.sin((dt / 1.5) * Math.PI) : 0
      if (prev > dt) prev = 0
      if (feed && dt > 0.45 && prev <= 0.45 && !this.mute) sound('bite', 1 + 0.015 * id)
      if (ev > 1.43 && prev <= 2.36 && !this.mute) {
        sound('magic')
        sound(id === 0 ? 'coo' : 'growl', 0.77)
      }
      prev = dt
      const lv = (!quality.cinema && this.mode === 'feed') || ev >= 1.43 ? this.next : this.level,
        j = stage(lv)
      const x = w * 0.5,
        y = h * 0.65
      const k =
        Math.max(w / (bg.naturalWidth || 1), h / (bg.naturalHeight || 1)) *
        (1.05 + 0.035 * Math.cos(Math.min(t * 2.4, Math.PI)) + 0.1 * energy)
      g.fillStyle = '#281e24'
      g.fillRect(0, 0, w, h)
      if (bg.naturalWidth)
        g.drawImage(
          bg,
          (w - bg.naturalWidth * k) * 0.5 + Math.sin(t * 0.45) * w * 0.006,
          (h - bg.naturalHeight * k) * 0.6,
          bg.naturalWidth * k,
          bg.naturalHeight * k,
        )
      if (ev) {
        g.fillStyle = 'rgba(7,4,18,' + energy * 0.72 + ')'
        g.fillRect(0, 0, w, h)
      }
      glow(g, x, y - h * 0.2, h * 0.46, col + (energy > 0.34 ? 'cb' : '42'))
      if (quality.lighting && (env === 0 || env === 6)) {
        g.fillStyle = '#fffad315'
        for (let i = 0; i < 4; i++) {
          const u = w * (0.18 + i * 0.09 + Math.sin(t * 0.45) * 0.04)
          g.beginPath()
          g.moveTo(u, 0)
          g.lineTo(u + w * 0.023, 0)
          g.lineTo(u + w * 0.54, h * 0.8)
          g.lineTo(u + w * 0.44, h * 0.8)
          g.fill()
        }
      }
      if (quality.elements && env === 1) {
        glow(g, w * 0.86, h * 0.2, h * 0.22, '#ff6c0040')
        glow(g, w * 0.2, h * 0.55, h * 0.24, '#ff8d003d')
        for (let i = 0, max = particles(17); i < max; i++) {
          const u = (t * 0.8 + rand(i)) % 1
          g.fillStyle = 'rgba(255,188,54,' + Math.pow(Math.max(0, Math.cos(t * 1.5)), 6) * (1 - u) + ')'
          g.fillRect(w * (0.87 + Math.sin(i) * u * 0.15), h * (0.215 - u * (1 - u) * 0.53), 2, 3)
        }
      }
      if (quality.elements && [5, 2, 9].includes(env))
        for (let i = 0; i < 4; i++) {
          g.save()
          g.translate((((0.1 * t + 0.45 * i) % 1.6) - 0.24) * w, h * (0.54 + 0.08 * i))
          g.scale(1, 0.14)
          glow(g, 0, 0, w * 0.64, '#d5faff77')
          g.restore()
        }
      const motes = (front: boolean) => {
        g.save()
        for (let i = 0, max = particles(front ? 14 : 45); i < max; i++) {
          const a = i + (front ? 164 : 31),
            u = (rand(a + 91) + t * (0.03 + rand(a) * 0.1) * (env === 1 ? 1.7 : 1)) % 1
          const px = rand(a + 31) * w + Math.sin(t + a) * w * 0.06,
            py = h * ([1, 2, 10, 8].includes(env) ? 1 - u : u),
            r = 0.85 + rand(a + 8) * 2
          g.globalAlpha = Math.sin(u * Math.PI) * 0.88
          g.fillStyle =
            env === 1
              ? i % 3
                ? '#ffb637'
                : '#fff7ad'
              : env === 0
                ? i % 4
                  ? '#c1ff73'
                  : '#ffb139'
                : i % 3
                  ? col
                  : 'white'
          g.beginPath()
          if (env === 0 && i % 4 === 0) {
            for (const q of [-1, 1]) {
              g.moveTo(px, py)
              g.ellipse(px + r * q * 1.32, py, r * (0.4 + Math.abs(Math.sin(11 * t))), r * 2, q * 0.68, 0, 7)
            }
          } else
            g.ellipse(
              px,
              py,
              r * (env === 0 ? 2 : 1),
              r * (env === 1 ? 2 : env === 0 ? 0.55 : 1),
              env === 1 ? Math.sin(t + a) * 0.29 : t + a,
              0,
              7,
            )
          g.fill()
        }
        g.restore()
      }
      if (quality.particles && quality.elements) motes(false)
      const blink = t % 4.6 > 4.42 || t % 12.6 > 11.7
      const index = feed
        ? dt < 0.26
          ? 0
          : dt < 0.64
            ? 1
            : 2
        : skill || (ev > 1.43 && ev < 2.25)
          ? 1
          : touch || blink
            ? 2
            : 0
      const base = pose(lv, 0)
      const dr = winged(id)
      const period = prefs.still || !quality.creatures ? 5 : (t + 5.2) % 10.4
      const flying = dr && !feed && !ev && !this.drag && (touch || skill || period < 2.25)
      const flyTime = touch ? dt / 1.25 : skill ? dt / 1.5 : period / 2.25
      const lift = flying ? Math.sin(Math.PI * flyTime) : 0
      const cycle = flyTime * 3.25
      const walking =
        id !== 0 && period > 7.1 && period < 9.45 && !feed && !ev && !this.drag && !touch && !skill
      const step = (period - 7.1) / 2.35
      const pic = flying
        ? img(flightKey(id, lv, cycle))
        : walking
          ? img(poseKey(id, lv, step * 3))
          : pose(lv, index)
      if (base.complete && base.naturalWidth) {
        const ratio = base.naturalWidth / base.naturalHeight
        const H = Math.max(1, Math.min(h * (0.465 + 0.024 * j), (w * 0.95) / ratio)) * (1 + 0.085 * energy)
        const W = Math.min(H * ratio, w * 0.89) * (1 + 0.02 * energy)
        const bite = feed ? Math.sin(Math.PI * clamp(dt / 0.73)) : 0
        const cx =
            x +
            W * 0.026 * bite +
            W * 0.045 * (1 - clamp(t * 1.8)) +
            (walking ? 0.026 * W * Math.sin(6.283 * step) : 0),
          cy =
            y -
            (flying
              ? lift * h * (0.062 + 0.008 * Math.sin(cycle * 6.283))
              : walking
                ? 0.008 * h * Math.abs(Math.sin(step * 6 * Math.PI))
                : touch
                  ? Math.abs(Math.sin(dt * 6)) * Math.max(0, 1 - dt) * h * 0.09
                  : 0)
        this.mouth = {
          x: cx + W * (id === 0 ? 0.27 : 0.37),
          y: cy - H * (id === 1 ? [0.45, 0.64, 0.73][j] : id === 0 ? [0.44, 0.6, 0.65][j] : 0.53),
        }
        g.save()
        g.globalAlpha = 1 - 0.48 * lift
        shadow(g, x, y - 2, W * (0.51 - 0.12 * lift))
        g.restore()
        if (flying)
          for (let i = 0, max = particles(17); i < max; i++) {
            const q = (t * 1.35 + i * 0.14) % 1
            glow(g, cx + W * (rand(i) - 0.5), y - q * H * 0.39, 5 + q * 7, col + '93')
          }
        const look = this.drag
          ? Math.max(-1, Math.min(1, ((this.drag.x - cx) / W) * 3))
          : feed
            ? 1
            : Math.sin(t * 2)
        const nod =
            0.072 * lift * Math.sin(cycle * 6.28) +
            0.14 * bite +
            (touch ? 0.15 * Math.sin(dt * 10) : skill ? -0.11 : blink ? 0.054 : 0) +
            0.039 * look,
          eye = [landmarks[id][0][2 * j] / 100, landmarks[id][0][2 * j + 1] / 100]
        const art = pic.complete && pic.naturalWidth ? pic : base
        const mesh =
          walking || flying ? null : model?.draw(art, t, nod, eye, look, winged(id), tint, id === 0)
        g.save()
        g.globalAlpha = clamp(t * 4)
        g.translate(cx, cy)
        if (flying) g.rotate(0.032 * Math.sin(cycle * 6.283) * lift)
        if (id === 0 && !mesh && !prefs.still && quality.creatures) {
          portrait(g, art, id, j, W, H, t, blink || index === 2, nod)
        } else if (mesh) g.drawImage(mesh, -W / 0.86 / 2, -H * (1 + 0.07 / 0.86), W / 0.86, H / 0.86)
        else if (prefs.still || !quality.creatures || !quality.models) g.drawImage(art, -W / 2, -H, W, H)
        else {
          const gait = roam(id, lv, 6, 0, 1, walking ? step * 3 : t, id)
          gait.jump = gait.sleep = gait.turning = gait.social = 0
          gait.play = touch || skill ? 1 : 0
          gait.sniff = bite
          gait.lift = lift
          gait.wing = cycle
          if (!walking) {
            gait.walk = 0
            gait.paws.forEach((p) => (p.x = p.slope = p.lift = 0))
          }
          g.scale(W / 100, (H * ratio) / 100)
          drawSkeleton(
            g,
            art,
            id,
            lv,
            gait,
            (ctx, hh) => {
              ctx.beginPath()
              ctx.arc(eye[0] * 100, eye[1] * hh, 3, 0.35, 2.8)
              ctx.strokeStyle = '#371928'
              ctx.lineWidth = 2
              ctx.stroke()
            },
            false,
          )
        }
        g.restore()
        if (this.drag || (feed && dt < 0.6)) {
          const q = clamp(dt / 0.6),
            r = 0.22 * W * (this.drag ? 1 : 1 - q ** 5)
          const fx = this.drag?.x ?? (this.from?.x ?? x) * (1 - q) + this.mouth.x * q,
            fy =
              this.drag?.y ??
              (this.from?.y ?? h * 0.78) * (1 - q) + this.mouth.y * q - Math.sin(q * Math.PI) * h * 0.14
          glow(g, fx, fy, r, '#ffd9709a')
          if (food.naturalWidth) g.drawImage(food, fx - r / 2, fy - r / 2, r, r)
        }
        if (skill && quality.elements && quality.battle) {
          const dest =
            this.skill === 2
              ? { x: cx, y: y - H * 0.4 }
              : {
                  x: this.mouth.x > w * 0.5 ? w * 0.8 : w * 0.2,
                  y: Math.max(h * 0.21, this.mouth.y - H * 0.31),
                }
          spell(
            g,
            quality.battle === 2 ? img('casts') : undefined,
            elements[id][0],
            this.skill === 3 ? 2 : this.skill === 2 ? 3 : this.skill,
            this.mouth,
            dest,
            Math.min(w * 0.34, h * 0.23),
            dt / 1.5,
          )
        }
        if ((!skill && energy > 0.005) || touch || (feed && dt > 0.5)) {
          g.save()
          const speed = ev ? ev / 3 : feed ? (dt - 0.5) / 0.75 : dt / 1.5
          g.globalCompositeOperation = 'lighter'
          for (let i = 0, max = particles(energy ? 61 : 27); i < max; i++) {
            const u = (speed * 1.29 + rand(i) * 0.5) % 1,
              a = i * 2.4 + speed * 6
            const px = x + Math.sin(a) * W * (0.2 + 0.49 * u),
              py = y - u * h * 0.59
            g.globalAlpha = Math.sin(u * Math.PI)
            glow(g, px, py, 15 * (0.45 + rand(i + 40)), col + 'd9')
            if (ev && i % 5 === 0) {
              g.save()
              g.globalCompositeOperation = 'source-over'
              g.translate(px, py)
              g.rotate(a)
              g.fillStyle = env === 1 ? '#552927' : col
              g.strokeStyle = col
              g.beginPath()
              g.moveTo(-7, -3)
              g.lineTo(4, -6)
              g.lineTo(7, 3)
              g.lineTo(-4, 5)
              g.closePath()
              g.fill()
              g.stroke()
              g.restore()
            }
          }
          g.globalAlpha = energy * 0.55
          g.strokeStyle = col
          for (let i = 0; i < 3; i++) {
            g.lineWidth = i + 2
            g.beginPath()
            g.ellipse(
              x,
              y - h * (0.02 + i * 0.11 * energy),
              W * (0.32 + i * 0.1) * energy,
              h * 0.05 * energy,
              0.24 * Math.sin(t * 2 + i),
              t * 6 + i,
              t * 6 + i + 5,
            )
            g.stroke()
          }
          g.restore()
        }
      }
      if (quality.particles && quality.elements) motes(true)
      if (ev && !options.noFlash) {
        g.fillStyle = 'rgba(255,250,222,' + Math.exp(-(((ev - 1.43) * 7) ** 2)) + ')'
        g.fillRect(0, 0, w, h)
      }
    }
    frame = later(render, 'Cuidados')
    this.dispose = () => {
      cancel(frame)
      model?.dispose()
    }
  }
  react(mode: string, k = 0) {
    this.when = performance.now()
    this.mode = mode
    this.skill = k
    if (mode === 'feed') this.next = k
    else if (!this.mute)
      sound(
        mode === 'skill' ? (k === 2 ? 'magic' : 'strike') : this.id === 0 ? 'coo' : 'growl',
        1 + this.id * 0.025,
      )
  }
  get id() {
    return this.species
  }
  species = 0
}
