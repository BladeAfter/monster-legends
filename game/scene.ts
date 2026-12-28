import { roam } from './motion'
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
export type Draft = { piece: Piece; id?: string; plan?: boolean; returnTo?: string }
export type Hit = { id?: string; collect?: boolean; pet?: string; pan?: boolean; pos?: Pos }
type Data = {
  s: Island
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
    this.z = clamp(this.z * f, this.wide(), Math.max(this.normal() * 4, 5.6))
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
    if (d.still) {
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
        this.x -= (b.x - a.x) / (2 * this.z)
        this.y -= (b.y - a.y) / (2 * this.z)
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
        this.x -= (b.x - a.x) / this.z
        this.y -= (b.y - a.y) / this.z
        this.bound()
      }
    }
    const up = (ev: PointerEvent) => {
      fingers.delete(ev.pointerId)
      const { draft, hit } = this.d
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
      for (const c of coins) if (dist(c.pos, a) < 25) return hit({ id: c.id, collect: true })
      const pet = pets
        .filter((c) => dist(c.pos, a) < c.r)
        .sort((u, v) => dist(u.pos, a) - dist(v.pos, a))[0]
      if (pet) return hit({ pet: pet.id })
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
      hit(inside(x) && inside(y) ? { id: mask[key(x, y)].owner, pos: { x, y } } : {})
    }
    const wheel = (ev: WheelEvent) => {
      ev.preventDefault()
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
      frame = requestAnimationFrame(render)
      const m = this.d,
        { s, draft } = m
      if (m.off || document.hidden || time - last < 31) return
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
      if (prev !== s || !decor.length) {
        mask = grid(s)
        objects = [...s.buildings].sort((a, b) => center(a).y - center(b).y)
        prev = s
        decor = []
        rocks = []
        for (const c of mask) {
          const p = project(c.x + 0.5, c.y + 0.5)
          if (c.state === 2) rocks.push(p)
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
        decor.push(...groves())
        decor.sort((a, b) => a.y - b.y)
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
      const queue: { y: number; paint: () => void }[] = []
      for (const a of decor)
        if (visible(a, 130) && (!draft || a.w > 70)) {
          if (a.w < 36) {
            draw(a.k, a.x, a.y, a.w, a.h, 0.78)
            continue
          }
          queue.push({
            y: a.y,
            paint: () => {
              shadow(g, a.x + 3, a.y, a.w * 0.45)
              draw(a.k, a.x + 0.72 * Math.sin(t + a.y), a.y, a.w, a.h, 0.89)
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
      coins = []
      pets = []
      picks.length = 0
      const paint = (b: Piece, real?: Building) => {
        const p = center(b),
          kind = b.kind,
          n = size[kind]
        if (!visible(p, 260)) return
        const ww = widthOf(b),
          asset = img(tileArt(b)),
          selected = !!real && m.focus === real.id
        if (!ready(asset)) return
        const hh = (ww * asset.naturalHeight) / asset.naturalWidth
        const place = (depth: number, fn: () => void) => (real ? queue.push({ y: depth, paint: fn }) : fn())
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
          glow(g, 0, 0, ww * 0.56, '#202510cd')
          g.restore()
          const drawn = draw(tileArt(b), p.x, p.y, ww, hh, anchor(b), selected)
          mark(drawn)
          if (!drawn) return
          detail()
          if (!m.still && [1, 2, 5, 7].includes(b.element!)) {
            g.save()
            for (let i = 0; i < 5; i++) {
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
            if (real?.kind === 3 && real.crop !== undefined && !pending(real, Date.now() + m.clock))
              draw('u1', p.x, p.y - 22, 29)
          })
          detail()
        }
        if (!real) return
        if (kind < 3) {
          const group = s.animals.filter((a) => a.home === real.id && s.trip?.id !== a.id)
          const residents =
            group.length > 3
              ? Array.from({ length: 3 }, (_, i) => group[(Math.floor(t / 24) + i) % group.length])
              : group
          residents.forEach((a, i) => {
            const path = roam(a.species, a.level, n, i, residents.length, t, rand(p.x + p.y) * 19, m.still)
            place(p.y + path.y, () => {
              const pos = resident(g, a, p, path, m.still)
              if (pos) pets.push({ pos: this.screen(pos), r: Math.max(14, path.sz * 0.47 * z), id: a.id })
            })
          })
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
        g.globalAlpha = 0.64
        paint(draft.piece)
        g.globalAlpha = 1
        const err = reject(s, draft.piece, draft.id)
        for (const c of cells(draft.piece))
          tile(c, err ? '#ff334ca8' : '#18f7689e', err ? '#ffbadd' : '#caffdb')
      }
      g.restore()
      if (!m.clean && !draft) {
        const night = Math.max(0, -Math.cos((Date.now() + m.clock) / 180000))
        g.fillStyle = 'rgba(17,21,93,' + night * 0.23 + ')'
        g.fillRect(0, 0, w, h)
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
      for (let i = 0; i < 14; i++) {
        g.fillStyle = 'rgba(255,255,166,' + Math.max(0, Math.sin(t + i)) + ')'
        g.beginPath()
        g.arc(rand(i + 3) * w + Math.sin(t + i) * 9, rand(i + 8) * h, 1 + rand(i) * 0.86, 0, 7)
        g.fill()
      }
    }
    frame = requestAnimationFrame(render)
    this.dispose = () => {
      cancelAnimationFrame(frame)
      el.onwheel = el.onpointerup = el.onpointermove = el.onpointerdown = el.onpointercancel = null
    }
  }
}
