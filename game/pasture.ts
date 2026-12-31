import { quality } from './quality'
import { particles, countObject } from './clock'
import { glow, img, shadow, ready } from './care'
import { roam } from './motion'
import { drawSkeleton } from './gait'
import { drawBamboo } from './bamboo'
import { colors, elements, sprite, stage } from './lore'
import type { Pet, Pos } from './island'

type Walk = ReturnType<typeof roam>
import { landmarks } from './anatomy'
function closeEyes(g: CanvasRenderingContext2D, id: number, age: number, h: number) {
  const u = landmarks[id][0][2 * age],
    v = (landmarks[id][0][2 * age + 1] * h) / 100
  g.strokeStyle = '#332025'
  g.lineWidth = age ? 2 : 3
  g.beginPath()
  g.arc(u, v - 1, age ? 3 : 5, 0.35, 2.8)
  g.stroke()
}
export function resident(g: CanvasRenderingContext2D, a: Pet, origin: Pos, r: Walk, still: boolean) {
  const id = a.species,
    age = stage(a.level),
    t = r.local,
    x = origin.x + r.x,
    ground = origin.y + r.y,
    y = ground - r.jump
  const w = r.sz,
    pose = img(r.pose)
  // Never try to fit the standing rig to a portrait during a slow download.
  const base = ready(pose) ? pose : img(sprite(id, a.level))
  if (!ready(base)) return

  const h = (w * base.naturalHeight) / base.naturalWidth
  const color = colors[elements[id][0]]
  g.save()
  g.globalAlpha *= 1 - (0.7 * r.jump) / w
  shadow(g, x + w * 0.04, ground, w * (0.5 - (0.22 * r.jump) / w))
  g.restore()
  g.save()
  g.translate(x, y)
  g.scale(r.face * (1 - r.turning * 0.18), 1)
  countObject()
  if (
    still ||
    !quality.creatures ||
    base !== pose ||
    (id !== 0 && (quality.models === 0 || quality.creatures === 1))
  )
    g.drawImage(base, -w / 2, -h, w, h)
  else {
    g.save()
    g.scale(w / 100, w / 100)
    if (id === 0) drawBamboo(g, base, age, r, !!quality.shadows)
    else drawSkeleton(g, base, id, a.level, r, (p, hh) => closeEyes(p, id, age, hh), still)
    g.restore()
  }
  if (!still && quality.play && quality.elements && quality.particles && (r.flight || r.play || r.social)) {
    const power = r.flight ? 0.73 : Math.max(r.play, r.social)
    g.globalAlpha *= power
    for (let i = 0, count = particles(6); i < count; i++) {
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
