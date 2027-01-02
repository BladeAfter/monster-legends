import { tr, locale } from './i18n'
import { quality, options, version } from './quality'
import { later, cancel, particles, countObject } from './clock'
import { phase, type Plot } from './architect'
import { sector, sectors } from './island'
import { crops, secs } from './lore'
import { residentArt, residentSlot, roam } from './motion'
import { resident } from './pasture'
import {
  grid,
  key,
  type Island,
  type Pos,
  type Piece,
  type Building,
  inside,
  project,
  inverse,
  cells,
  center,
  size,
  tileArt,
  reject,
  pending,
} from './island'
import { img, fit, shadow, rand, glow } from './care'
import { DX, DY } from './island'
import { ready } from './care'
import { additions, anchor, markerVisible, mid, widthOf, wideZoom } from './landscape'
import { island, scenery, groves, fly, gild, type Reward } from './painting'
export type Draft = { original?: Piece; piece: Piece; id?: string; returnTo?: string }
export type Hit = {
  id?: string
  collect?: boolean
  plot?: number
  zone?: number
  zoom?: number
  pet?: string
  pan?: boolean
  pos?: Pos
}
type Data = {
  s: Island
  arch?: { plans: Plot[]; paths: Piece[]; zone?: number; error: number }
  guideId?: string
  draft?: Draft
  focus?: string
  still: boolean
  clean: boolean
  off: boolean
  clock: number
  hit: (h: Hit) => void
  move: (p: Pos) => void
}
const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export class Scene {
  d: Data
  dispose: () => void
  w = 1
  h = 1
  x = 768
  y = 451
  z = 1
  target?: Pos & { z: number }
  reveal?: { id?: string; zone?: number; when: number }
  design(all = false) {
    const z = Math.min(this.w / (all ? 2770 : 1500), Math.max(0.14, (this.h - 245) / (all ? 1370 : 840)))
    this.focus({ x: 768, y: 451 + (all ? 27 : 65) / z }, Math.max(z, this.wide()))
  }
  private rewards: Reward[] = []
  reward(b: Building, amount: number, target: HTMLElement) {
    if (amount <= 0) return
    const pos = center(b)
    pos.y -= widthOf(b) * (b.kind === 3 ? 0.68 : 0.3)
    this.rewards.push({ pos, when: performance.now(), target, amount, food: b.kind === 3 })
  }
  wide() {
    return wideZoom(this.w, this.h)
  }
  normal() {
    const village = this.d.s.buildings.filter((b) => b.kind < 3).length >= 5
    return Math.max(
      this.wide(),
      Math.min(
        this.w / (village && this.w > 760 ? 1430 : 680),
        this.h / (village && this.w > 760 ? 875 : 565),
        1.9,
      ),
    )
  }
  private intro = 0
  focus(p: Pos = { x: 768, y: 451 }, z = this.normal()) {
    this.intro = 0
    this.target = { ...p, z }
  }
  overview() {
    this.focus(mid, this.wide())
  }
  frame(b: Building, bottom: number, top: number) {
    const p = center(b),
      w = widthOf(b),
      available = Math.max(76, this.h - bottom - top)
    const z = Math.max(
      this.wide(),
      Math.min(
        3.35,
        (this.w * 0.68) / w,
        (available * 0.72) / (w * (b.kind < 3 ? 0.78 : b.kind === 9 ? 2.55 : 1.23)),
      ),
    )
    const y = top + available * 0.5 + (b.kind < 3 ? 0.045 : b.kind === 9 ? 0.6 : 0.24) * z * w
    this.focus({ x: p.x, y: p.y + (this.h * 0.5 - y) / z }, z)
  }
  zoom(f: number, pt = { x: this.w / 2, y: this.h / 2 }) {
    this.target = undefined
    this.intro = 0
    const a = this.world(pt)
    this.z = clamp(this.z * Math.pow(f, options.zoom / 100), this.wide(), Math.max(this.normal() * 4, 5.6))
    const b = this.world(pt)
    this.x += a.x - b.x
    this.y += a.y - b.y
    this.bound()
  }
  bound() {
    // At overview the entire perimeter is visible. Increase travel with zoom.
    const freedom = clamp((this.z / this.wide() - 1) / 1.42, 0, 1)
    const dy = 451 + (mid.y - 451) * (1 - freedom)
    this.x = clamp(this.x, 768 - 1630 * freedom, 768 + 1630 * freedom)
    const range = freedom * (910 - 0.000126 * (this.x - 768) ** 2)
    this.y = clamp(this.y, dy - range, dy + range)
  }
  world(p: Pos) {
    return { x: this.x + (p.x - this.w / 2) / this.z, y: this.y + (p.y - this.h / 2) / this.z }
  }
  screen(p: Pos) {
    return { x: this.w / 2 + (p.x - this.x) * this.z, y: this.h / 2 + (p.y - this.y) * this.z }
  }
  constructor(el: HTMLCanvasElement, d: Data) {
    this.d = d
    this.w = el.clientWidth
    this.h = el.clientHeight
    this.z = this.wide()
    this.y = mid.y
    this.intro = performance.now()
    if (d.still || !quality.cinema) {
      this.intro = 0
      this.z = this.normal()
      this.y = 451
    }
    const g = el.getContext('2d', { alpha: false })!
    let frame = 0,
      last = 0
    let coins: { pos: Pos; id: string }[] = [],
      pets: { pos: Pos; id: string; r: number }[] = []
    // Interaction follows the visible roof or canopy as well as the grid footprint.
    // Read one source pixel only on a tap, never from the main canvas on each frame.
    const picks: { id: string; image: HTMLImageElement; x: number; y: number; w: number; h: number }[] = []
    const probe = document.createElement('canvas')
    probe.width = probe.height = 1
    const pixel = probe.getContext('2d', { willReadFrequently: true })!
    let mask = grid(d.s),
      prev = d.s,
      objects: Building[] = [],
      decor: { k: string; x: number; y: number; w: number; h: number }[] = [],
      rocks: Pos[] = []
    let revision = -1
    const groups = new Map<string, Island['animals']>()
    const routes = new Map<string, { time: number; fixed: boolean; path: ReturnType<typeof roam> }>()
    const bins = new Map<number, typeof decor>()
    const queue: { y: number; paint: () => void }[] = []
    const fingers = new Map<number, Pos>()
    let moved = false,
      drag = false,
      first = { x: 0, y: 0 },
      offset = { x: 0, y: 0 }
    const pt = (ev: MouseEvent) => {
      const b = el.getBoundingClientRect()
      return { x: ev.clientX - b.left, y: ev.clientY - b.top }
    }
    const coords = (p: Pos) => {
      const a = this.world(p)
      return inverse(a.x, a.y)
    }
    let pinch = 0
    const seals = [project(18, -5), project(45, 18), project(21, 45), project(-5, 21)]
    const down = (ev: PointerEvent) => {
      el.setPointerCapture(ev.pointerId)
      first = pt(ev)
      fingers.set(ev.pointerId, first)
      moved = fingers.size > 1
      this.target = undefined
      this.intro = 0
      drag = false
      if (this.d.draft && !moved) {
        const b = this.d.draft.piece,
          o = coords(first),
          v = this.screen(center(b)),
          r = Math.max(38, 22 * size[b.kind] * this.z)
        drag = Math.abs(first.x - v.x) < r && first.y > v.y - r && first.y < v.y + r * 0.57
        offset = { x: o.x - b.x, y: o.y - b.y }
      }
    }
    const move = (ev: PointerEvent) => {
      const a = fingers.get(ev.pointerId)
      if (!a) return
      const b = pt(ev),
        old = [...fingers.values()]
      fingers.set(ev.pointerId, b)
      if (fingers.size >= 2) {
        const [p, q] = [...fingers.values()]
        this.x -= (b.x - a.x) / ((2 * this.z * options.sensitivity) / 100)
        this.y -= (b.y - a.y) / ((2 * this.z * options.sensitivity) / 100)
        pinch += dist(p, q) - dist(old[0], old[1])
        this.zoom(dist(p, q) / Math.max(1, dist(old[0], old[1])), {
          x: (p.x + q.x) / 2,
          y: (p.y + q.y) / 2,
        })
        return
      }
      if (dist(first, b) > 5) moved = true
      if (!moved) return
      if (drag && this.d.draft) {
        const t = coords(b)
        this.d.move({ x: Math.round(t.x - offset.x), y: Math.round(t.y - offset.y) })
      } else {
        this.x -= (((b.x - a.x) / this.z) * options.sensitivity) / 100
        this.y -= (((b.y - a.y) / this.z) * options.sensitivity) / 100
        this.bound()
      }
    }
    const up = (ev: PointerEvent) => {
      fingers.delete(ev.pointerId)
      const { draft, hit } = this.d
      if (moved && !fingers.size && Math.abs(pinch) > 4) {
        hit({ zoom: pinch })
        pinch = 0
        return
      }
      if (moved) {
        if (!draft && !fingers.size) hit({ pan: true })
        return
      }
      const a = pt(ev),
        v = coords(a),
        x = Math.floor(v.x),
        y = Math.floor(v.y)
      if (draft) {
        const n = size[draft.piece.kind] / 2
        this.d.move({ x: Math.round(v.x - n), y: Math.round(v.y - n) })
        return
      }
      const arch = this.d.arch
      if (arch?.zone !== undefined) {
        const mark = seals.findIndex((p, i) => !this.d.s.unlocked.includes(i) && dist(a, this.screen(p)) < 34)
        const k = mark < 0 && inside(x) && inside(y) ? sector(x, y) : mark
        if (k >= 0 && !this.d.s.unlocked.includes(k)) hit({ zone: k })
        return
      }
      for (const c of coins) if (dist(c.pos, a) < 25) return hit({ id: c.id, collect: true })
      const pet = pets.filter((c) => dist(c.pos, a) < c.r).sort((u, v) => dist(u.pos, a) - dist(v.pos, a))[0]
      if (pet && !arch) return hit({ pet: pet.id })
      const point = this.world(a)
      for (let i = picks.length - 1; i >= 0; i--) {
        const c = picks[i],
          u = (point.x - c.x) / c.w,
          v = (point.y - c.y) / c.h
        if (u < 0 || v < 0 || u >= 1 || v >= 1) continue
        pixel.clearRect(0, 0, 1, 1)
        pixel.drawImage(
          c.image,
          Math.floor(u * c.image.naturalWidth),
          Math.floor(v * c.image.naturalHeight),
          1,
          1,
          0,
          0,
          1,
          1,
        )
        if (pixel.getImageData(0, 0, 1, 1).data[3] > 82) return hit({ id: c.id })
      }
      if (arch) {
        const plot = arch.plans.findIndex(
          (t) => x >= t.x && x < t.x + size[t.kind] && y >= t.y && y < t.y + size[t.kind],
        )
        if (plot >= 0) return hit({ plot })
      }
      hit(inside(x) && inside(y) ? { id: mask[key(x, y)].owner, pos: { x, y } } : {})
    }
    const wheel = (ev: WheelEvent) => {
      ev.preventDefault()
      this.d.hit({ zoom: -ev.deltaY })
      this.zoom(Math.exp(-ev.deltaY * 0.0013), pt(ev))
    }
    el.onpointerdown = down
    el.onpointermove = move
    el.onpointerup = up
    el.onpointercancel = (e) => {
      fingers.delete(e.pointerId)
      moved = true
    }
    el.onwheel = wheel
    const draw = (k: string, x: number, y: number, w: number, _h = w, ay = 0.5, selected = false) => {
      const a = img(k)
      if (!ready(a)) return false
      countObject()
      const h = (w * a.naturalHeight) / a.naturalWidth
      if (selected) gild(g, a, x - w / 2, y - h * ay, w, h, this.z)
      g.drawImage(a, x - w / 2, y - h * ay, w, h)
      return true
    }
    function tile(a: Pos, fill: string, stroke: string) {
      const p = project(a.x, a.y)
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(p.x + 21.4, p.y + 10.4)
      g.lineTo(p.x, p.y + 20.8)
      g.lineTo(p.x - 21.4, p.y + 10.4)
      g.closePath()
      g.fillStyle = fill
      g.fill()
      g.strokeStyle = stroke
      g.lineWidth = 0.8
      g.stroke()
    }
    const render = (time: number) => {
      frame = later(render, 'Ilha', () => !this.d.off)
      const m = this.d,
        { s, draft } = m
      if (m.off || document.hidden) return
      const dt = time - last
      last = time
      const { w, h } = fit(el, g),
        t = m.still ? 0 : time * 0.001
      if (w !== this.w || h !== this.h) {
        const overview = this.z <= this.wide() * 1.01
        this.w = w
        this.h = h
        this.z = overview ? this.wide() : Math.max(this.z, this.wide())
      }
      if (this.intro) {
        const a = clamp((time - this.intro - 850) / 1350, 0, 1),
          f = a * a * (3 - 2 * a)
        this.z = this.wide() + (this.normal() - this.wide()) * f
        this.y = mid.y + (451 - mid.y) * f
        if (a === 1) this.intro = 0
      }
      if (this.target) {
        const a = this.target,
          f = m.still ? 1 : 1 - Math.exp(-dt / 94)
        this.x += (a.x - this.x) * f
        this.y += (a.y - this.y) * f
        this.z += (a.z - this.z) * f
        if ((Math.abs(a.z - this.z) < 0.001 && dist(a, this) < 0.7) || f === 1) {
          this.x = a.x
          this.y = a.y
          this.z = a.z
          this.target = undefined
        }
      }
      this.bound()
      if (prev !== s || revision !== version()) {
        revision = version()
        routes.clear()
        groups.clear()
        bins.clear()
        for (const a of s.animals)
          if (a.home && s.trip?.id !== a.id) {
            const group = groups.get(a.home) ?? []
            group.push(a)
            groups.set(a.home, group)
          }
        mask = grid(s)
        objects = [...s.buildings].sort((a, b) => center(a).y - center(b).y)
        prev = s
        decor = []
        rocks = []
        for (const c of mask) {
          const p = project(c.x + 0.5, c.y + 0.5)
          if (c.state === 2) rocks.push(p)
          if (!quality.decor) continue
          const i = key(c.x, c.y),
            r = rand(i + 7),
            locked = c.state === 3
          if ((!c.state && r < 0.049) || (locked && r < 0.111)) {
            const tree = locked && r > 0.052
            const ww = tree ? 46 + rand(i) * 31 : 14 + rand(i) * 14
            decor.push({
              k: tree ? (r > 0.1 ? 'e2' : r > 0.088 ? 'b6' : 'e0') : r < 0.004 ? 'e3' : 'e6',
              ...p,
              w: ww,
              h: ww * (tree ? 1.08 : 0.72),
            })
          }
        }
        if (quality.decor) decor.push(...groves())
        decor.sort((a, b) => a.y - b.y)
        for (const a of decor) {
          const k = Math.floor(a.x / 320) + 100 * Math.floor(a.y / 320)
          const row = bins.get(k) ?? []
          row.push(a)
          bins.set(k, row)
        }
      }
      const z = this.z
      scenery(g, w, h, this, t)
      g.save()
      g.translate(w / 2 - this.x * z, h / 2 - this.y * z)
      g.scale(z, z)
      island(g, t)
      const visible = (p: Pos, r = 200) =>
        Math.abs(p.x - this.x) < w / (2 * z) + r && Math.abs(p.y - this.y) < h / (2 * z) + r
      // All terrain is painted first. The depth queue below is sorted by
      // the projected contact point, including airborne companions.
      queue.length = 0
      const halfW = w / (2 * z) + 140,
        halfH = h / (2 * z) + 140
      if (quality.decor)
        for (let j = Math.floor((this.y - halfH) / 320); j <= Math.floor((this.y + halfH) / 320); j++)
          for (let i = Math.floor((this.x - halfW) / 320); i <= Math.floor((this.x + halfW) / 320); i++)
            for (const a of bins.get(i + j * 100) ?? [])
              if (
                visible(a, a.w + quality.distance * 8) &&
                a.w * z > 12 - quality.distance * 3 &&
                (!draft || a.w > 70)
              ) {
                if (a.w < 36) {
                  draw(a.k, a.x, a.y, a.w, a.h, 0.78)
                  continue
                }
                queue.push({
                  y: a.y,
                  paint: () => {
                    shadow(g, a.x + 3, a.y, a.w * 0.45)
                    draw(a.k, a.x + (quality.leaves ? 0.72 * Math.sin(t + a.y) : 0), a.y, a.w, a.h, 0.89)
                  },
                })
              }
      for (const p of rocks)
        if (visible(p)) queue.push({ y: p.y, paint: () => draw('b7', p.x, p.y, 42, 42, 0.77) })
      if (draft)
        for (const c of mask)
          if (visible(project(c.x, c.y), 42))
            tile(
              c,
              !c.state || c.owner === draft.id ? '#255b4226' : c.state === 1 ? '#39294477' : '#9e293888',
              '#ffffda9a',
            )
      const anim = this.reveal
      const age = anim ? (time - anim.when) / 1080 : 2
      if (age >= 1 || m.still) this.reveal = undefined
      const arch = m.arch
      if ((arch && !draft) || anim?.zone !== undefined) {
        const poly = (x: number, y: number, w: number, h: number, fill: string, stroke: string) => {
          g.beginPath()
          for (const [a, b] of [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
          ]) {
            const p = project(a, b)
            g.lineTo(p.x, p.y)
          }
          g.closePath()
          g.fillStyle = fill
          g.fill()
          g.lineWidth = 1.4 / z
          g.strokeStyle = stroke
          g.stroke()
        }
        if (arch) poly(0, 0, 40, 40, '#9cff7718', '#deffc4a0')
        ;[
          [-10, -10, 60, 10],
          [40, 0, 10, 50],
          [-10, 40, 50, 10],
          [-10, 0, 10, 40],
        ].forEach(([x, y, w, h], i) => {
          const active = arch?.zone === i,
            opening = anim?.zone === i
          if (!arch && !opening) return
          g.save()
          if (opening) g.globalAlpha = 1 - clamp(age, 0, 1)
          poly(
            x,
            y,
            w,
            h,
            active ? '#8ffcca84' : opening ? '#fffbbc' : s.unlocked.includes(i) ? '#41ff9212' : '#5a498573',
            active ? '#fff9af' : '#ddfcff70',
          )
          g.restore()
        })
        for (const t of arch?.paths || []) tile(t, '#ffe2a981', '#ffffff15')
        for (const q of arch?.plans || []) {
          const p = center(q),
            v = widthOf(q),
            color = q.pinned ? '#ffd742' : '#61fbff'
          if (!visible(p, 260)) continue
          g.save()
          g.shadowBlur = quality.bloom ? 10 : 0
          g.shadowColor = color
          poly(q.x, q.y, size[q.kind], size[q.kind], color + '4c', color + 'dc')
          g.globalAlpha = 0.54 + 0.065 * Math.sin(t * 2 + p.x)
          draw(tileArt(q), p.x, p.y, v, v, anchor(q))
          g.restore()
        }
      }
      coins.length = 0
      pets.length = 0
      picks.length = 0
      const paint = (b: Piece, real?: Building) => {
        const p = center(b),
          kind = b.kind,
          n = size[kind]
        if (!visible(p, widthOf(b) * 1.15 + 20)) return
        const ww = widthOf(b),
          asset = img(tileArt(b)),
          selected = !!real && (m.focus === real.id || m.guideId === real.id)
        if (!ready(asset)) return
        const hh = (ww * asset.naturalHeight) / asset.naturalWidth
        const place = (depth: number, fn: () => void) => (real ? queue.push({ y: depth, paint: fn }) : fn())
        if (real && real.id === anim?.id && age < 1 && !m.still) {
          place(p.y, () => {
            g.save()
            shadow(g, p.x, p.y, ww * 0.51)
            for (let i = 0, max = particles(24); i < max; i++) {
              const a = i * 2.4
              glow(
                g,
                p.x + ww * Math.cos(a) * age * 0.65,
                p.y + ww * Math.sin(a) * age * 0.24 - ww * 0.21 * age,
                ww * 0.15 * (1 - age),
                i % 3 ? '#eec785dd' : '#fffc83ee',
              )
            }
            g.beginPath()
            g.rect(p.x - ww, p.y + hh * (1 - anchor(b)) - hh * clamp((age - 0.12) * 1.4, 0, 1), 2 * ww, hh)
            g.clip()
            draw(tileArt(b), p.x, p.y, ww, hh, anchor(b))
            g.restore()
          })
          return
        }
        if (selected) {
          g.save()
          g.translate(p.x, p.y)
          g.scale(1, 0.52)
          glow(g, 0, 0, ww * (0.76 + Math.sin(t * 3) * 0.03), '#fff480fe')
          g.restore()
        }
        const mark = (painted: boolean) => {
          if (real && painted && !draft && !m.clean)
            picks.push({
              id: real.id,
              image: asset,
              x: p.x - ww / 2,
              y: p.y - hh * anchor(b),
              w: ww,
              h: hh,
            })
          if (
            !real ||
            m.clean ||
            arch ||
            draft ||
            m.focus ||
            z < this.wide() * 1.12 ||
            !pending(real, Date.now() + m.clock)
          )
            return
          const base = this.screen(p)
          if (!markerVisible(painted, base, w, h, ww * z)) return
          const pos = {
            x: base.x,
            y:
              base.y -
              hh * z * (kind === 3 ? 0.69 : 0.45) -
              Math.min(17, 14 * z + 5) +
              1.5 * Math.sin(2 * t + p.x),
          }
          if (pos.y > 16 && !coins.some((c) => dist(c.pos, pos) < 33)) coins.push({ id: real.id, pos })
        }
        const detail = () => {
          if (!real) return
          for (const a of additions(real)) {
            const x = p.x + ww * a.x,
              y = p.y + ww * a.y
            place(y, () => {
              shadow(g, x + 2, y, a.w * ww * 0.52)
              const image = img(a.k)
              if (draw(a.k, x, y, a.w * ww, 0, 0.9) && !draft && !m.clean) {
                const h = (ww * a.w * image.naturalHeight) / image.naturalWidth
                picks.push({ id: real.id, image, x: x - (ww * a.w) / 2, y: y - h * 0.9, w: a.w * ww, h })
              }
            })
          }
        }
        if (kind === 10) {
          // Rounded earth tracks follow the roads players actually lay.
          g.save()
          g.lineCap = 'round'
          g.strokeStyle = '#bb884a99'
          g.lineWidth = 15
          for (const [u, v] of [
            [0, 1],
            [1, 0],
            [-1, 0],
            [0, -1],
          ]) {
            const a = b.x + u,
              d = b.y + v
            if (!inside(a) || !inside(d) || !paths.has(key(a, d))) continue
            g.beginPath()
            g.moveTo(p.x, p.y)
            g.lineTo(p.x + (u - v) * DX * 0.52, p.y + (u + v) * DY * 0.52)
            g.stroke()
          }
          g.fillStyle = '#c79c64'
          g.beginPath()
          g.ellipse(p.x, p.y, 11, 6, 0.08, 0, 7)
          g.fill()
          g.globalAlpha *= 0.62
          draw('e7', p.x, p.y, 33, 13, 0.5, selected)
          g.restore()
          return
        }
        if (kind < 3) {
          g.save()
          g.translate(p.x + ww * 0.027, p.y + ww * 0.049)
          g.scale(1, 0.42)
          shadow(g, 0, 0, ww * 0.56)
          g.restore()
          const drawn = draw(tileArt(b), p.x, p.y, ww, hh, anchor(b), selected)
          mark(drawn)
          if (!drawn) return
          if (kind > 0)
            place(p.y - ww * 0.1, () =>
              draw(
                'spire' + b.element,
                p.x - ww * 0.25,
                p.y - ww * 0.035,
                ww * (kind === 2 ? 0.25 : 0.18),
                ww,
                0.9,
              ),
            )
          if (kind === 2)
            place(p.y - ww * 0.04, () => draw('e8', p.x + ww * 0.32, p.y + ww * 0.02, ww * 0.08, ww, 0.86))
          detail()
          const lake = b.element === 2 || b.element === 5
          if (lake && quality.reflections) {
            g.save()
            g.strokeStyle = '#fffbd489'
            g.lineWidth = 1.2
            for (let j = 0; j < 4; j++) {
              const x = p.x + (j * 0.035 - 0.08) * ww + Math.sin(t * 1.2 + j) * ww * 0.015,
                y = p.y + (0.031 + j * 0.011) * ww
              g.beginPath()
              g.moveTo(x, y)
              g.lineTo(x + ww * 0.07, y)
              g.stroke()
            }
            g.restore()
          }
          if (
            !m.still &&
            quality.elements &&
            (lake ? quality.water : quality.particles && quality.bloom && [1, 7].includes(b.element!))
          ) {
            g.save()
            for (let i = 0, max = lake ? quality.water * 2 : particles(5); i < max; i++) {
              const v = (t * (b.element === 2 ? 0.95 : 0.43) + i * 0.31) % 1
              const x = p.x + ww * (-0.224 + rand(i + 4) * 0.25),
                y = p.y - ww * 0.027
              if (b.element === 2 || b.element === 5) {
                g.strokeStyle = 'rgba(240,255,255,' + 0.58 * (1 - v) + ')'
                g.lineWidth = 0.95
                g.beginPath()
                g.ellipse(x + ww * 0.15, y + ww * 0.062, v * ww * 0.061, v * ww * 0.017, 0, 0, 7)
                g.stroke()
              } else if (b.element === 1) glow(g, x, y - v * ww * 0.14, ww * 0.018 * (1 - v), '#ffbc52d6')
              else glow(g, x + v * ww * 0.32, y + Math.sin(t + i) * ww * 0.035, ww * 0.1, '#b5a6e532')
            }
            g.restore()
          }
        } else {
          place(p.y, () => {
            shadow(g, p.x + ww * 0.052, p.y + 3, ww * 0.62)
            const drawn = draw(tileArt(b), p.x, p.y, ww, hh, anchor(b), selected)
            mark(drawn)
            if (!drawn) return
            if (real?.kind === 3 && real.crop !== undefined) {
              const i = real.crop,
                now = Date.now() + m.clock,
                n = phase(real, now)
              for (let a = -1; a <= 1; a++)
                draw(
                  'crop' + i + '-' + n,
                  p.x + a * 21,
                  p.y + 19 - 5 * Math.abs(a) + 0.64 * Math.sin(t * 3 + i + a),
                  13 + 4 * n,
                  25,
                  0.95,
                )
              if (n < 4 && z > 0.62 && !arch && !draft && !m.clean) {
                g.save()
                g.font = 'bold ' + 13 / z + 'px Trebuchet MS'
                g.lineWidth = 3 / z
                g.textAlign = 'center'
                g.strokeStyle = '#412217'
                g.fillStyle = '#fff7ba'
                const txt = secs(real.since + crops[i].seconds * 1000 - now)
                g.strokeText(txt, p.x, p.y - ww * 0.72)
                g.fillText(txt, p.x, p.y - ww * 0.72)
                g.restore()
              }
            }
          })
          detail()
        }
        if (!real) return
        if (kind < 3) {
          if (!visible(p, ww * 0.65)) return
          const group = groups.get(real.id) ?? []
          const fixed = m.still || !quality.creatures
          const far = ww * z < 180 - quality.distance * 27
          const count = Math.min(3, group.length)
          const seed = rand(p.x + p.y) * 19
          for (let i = 0; i < count; i++) {
            const { index, opacity } = residentSlot(group.length, i, fixed ? 0 : t)
            const a = group[index]
            if (!fixed && group.length > 3 && t % 24 >= 22) {
              const next = residentSlot(group.length, i, t + 2).index
              if (index !== next) img(residentArt(group[next].species, group[next].level))
            }
            if (!opacity) continue
            let last = routes.get(a.id)
            if (
              !last ||
              last.fixed !== fixed ||
              (!fixed && time - last.time >= (far || quality.creatures === 1 ? 60 : 0))
            ) {
              last = {
                time,
                fixed,
                path: roam(a.species, a.level, n, i, count, t, seed, fixed, quality.play && !far),
              }
              routes.set(a.id, last)
            }
            const path = last.path
            if (!visible({ x: p.x + path.x, y: p.y + path.y }, path.sz * 1.6)) continue
            place(p.y + path.y, () => {
              const alpha = g.globalAlpha
              if (opacity < 1) g.globalAlpha *= opacity
              const pos = resident(g, a, p, path, fixed)
              if (opacity < 1) g.globalAlpha = alpha
              if (pos && opacity >= 0.5)
                pets.push({ pos: this.screen(pos), r: Math.max(14, path.sz * 0.47 * z), id: a.id })
            })
          }
        }
      }
      const paths = new Set(
        objects.filter((b) => b.kind === 10 && b.id !== draft?.id).map((b) => key(b.x, b.y)),
      )
      g.globalAlpha = draft ? 0.69 : 1
      for (const b of objects) if (b.kind === 10 && (!draft?.id || b.id !== draft.id)) paint(b, b)
      for (const b of objects) if (b.kind !== 10 && (!draft?.id || b.id !== draft.id)) paint(b, b)
      queue.sort((a, b) => a.y - b.y)
      for (const q of queue) q.paint()
      g.globalAlpha = 1
      if (draft) {
        const err = arch?.error ?? reject(s, draft.piece, draft.id)
        for (const c of cells(draft.piece))
          tile(
            c,
            options.colors ? (err ? '#fd8212da' : '#2373efca') : err ? '#ff334ca8' : '#18f7689e',
            err ? '#ffbadd' : '#caffdb',
          )
        g.save()
        g.globalAlpha = 0.77
        g.shadowColor = err ? '#fc193e' : '#64ff78'
        g.shadowBlur = quality.bloom ? 13 : 0
        paint(draft.piece)
        g.restore()
      }
      g.restore()
      if (quality.post) {
        g.save()
        g.globalCompositeOperation = 'soft-light'
        g.fillStyle = '#ffdfaa38'
        g.fillRect(0, 0, w, h)
        g.restore()
      }
      if (quality.weather && quality.particles) {
        g.save()
        g.strokeStyle = '#edfffdbc'
        g.lineWidth = 1.1
        g.beginPath()
        for (let i = 0, n = particles(56); i < n; i++) {
          const x = ((rand(i + 40) + t * 0.045) % 1) * w,
            y = ((rand(i + 92) + t * 0.31) % 1) * h
          g.moveTo(x, y)
          g.lineTo(x + 1.5, y + 6)
        }
        g.stroke()
        g.restore()
      }
      if (quality.lighting && !m.clean && !draft) {
        const night = Math.max(0, -Math.cos((Date.now() + m.clock) / 180000))
        g.fillStyle = 'rgba(17,21,93,' + night * 0.23 + ')'
        g.fillRect(0, 0, w, h)
      }
      if (arch?.zone !== undefined)
        seals.forEach((p, i) => {
          if (s.unlocked.includes(i)) return
          const { x, y } = this.screen(p)
          draw(arch.zone === i ? 'act14' : 'j2', x, y, 42)
          g.fillStyle = '#fff7cd'
          g.strokeStyle = '#351940'
          g.textAlign = 'center'
          g.font = 'bold 14px Trebuchet MS'
          g.lineWidth = 4
          g.strokeText(tr(sectors[i]), x, y + 30)
          g.fillText(tr(sectors[i]), x, y + 30)
        })
      const target = m.guideId && s.buildings.find((b) => b.id === m.guideId)
      if (target && !draft && !m.clean) {
        const badge = coins.find((c) => c.id === target.id)?.pos
        const p = badge || this.screen(center(target))
        g.save()
        g.translate(p.x, p.y - (badge ? 38 : 54) + 4 * Math.sin(t * 4))
        g.rotate(Math.PI / 2)
        draw('act15', 0, 0, 33)
        g.restore()
      }
      for (const c of coins) {
        const r = clamp(z * 17, 11, 23)
        g.fillStyle = '#422515df'
        g.strokeStyle = '#ffdc78'
        g.lineWidth = 2.1
        g.beginPath()
        g.moveTo(c.pos.x - 6, c.pos.y + r - 2)
        g.lineTo(c.pos.x, c.pos.y + r + 5)
        g.lineTo(c.pos.x + 6, c.pos.y + r - 2)
        g.stroke()
        g.fill()
        g.beginPath()
        g.arc(c.pos.x, c.pos.y, r, 0, 7)
        g.fill()
        g.stroke()
        draw(s.buildings.find((b) => b.id === c.id)?.kind === 3 ? 'u1' : 'u0', c.pos.x, c.pos.y, r * 1.64)
      }
      this.rewards = this.rewards.filter((r) => {
        const age = time - r.when
        if (age > 1520) return false
        if (age >= 0) fly(g, r, this.screen(r.pos), age, m.still)
        return true
      })
      for (let i = 0, max = particles(14); i < max; i++) {
        g.fillStyle = 'rgba(255,255,166,' + Math.max(0, Math.sin(t + i)) + ')'
        g.beginPath()
        g.arc(rand(i + 3) * w + Math.sin(t + i) * 9, rand(i + 8) * h, 1 + rand(i) * 0.86, 0, 7)
        g.fill()
      }
    }
    frame = later(render, 'Ilha', () => !this.d.off)
    this.dispose = () => {
      cancel(frame)
      el.onwheel = el.onpointerup = el.onpointermove = el.onpointerdown = el.onpointercancel = null
    }
  }
}
