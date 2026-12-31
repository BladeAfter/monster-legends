import { bindSkin, poseSkin, type Skin } from './skin.ts'
import type { roam } from './motion.ts'

type Pen = CanvasRenderingContext2D
type Walk = ReturnType<typeof roam>
const cache = new WeakMap<HTMLImageElement, Map<number, ReturnType<typeof prepare>>>()

function prepare(art: HTMLImageElement, id: number, level: number, size: number) {
  const aspect = art.naturalHeight / art.naturalWidth
  const w = Math.min(art.naturalWidth, size),
    h = Math.round(w * aspect)
  const sheet = document.createElement('canvas')
  sheet.width = w
  sheet.height = h
  const pen = sheet.getContext('2d', { willReadFrequently: true })!
  pen.drawImage(art, 0, 0, w, h)
  const source = pen.getImageData(0, 0, w, h)
  const detail = w <= 80 ? 12 : w <= 160 ? 20 : 32
  // Allow for toes rolling past the source bounds and raised pinions.
  sheet.width = Math.ceil(1.48 * w)
  sheet.height = Math.ceil(h + 0.66 * w)
  return {
    last: undefined as Walk | undefined,
    aspect,
    sheet,
    pen,
    source,
    frame: pen.createImageData(sheet.width, sheet.height),
    skin: bindSkin(id, level, detail),
    rows: new Uint16Array(detail + 1),
  }
}

// Sample in premultiplied alpha, so a transparent border never leaks
// a dark outline into fur, feathers or translucent fins.
function sample(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  stride: number,
  out: number,
  u: number,
  v: number,
) {
  const x = u | 0,
    y = v | 0
  const a = (y * stride + x) * 4,
    b = a + 4,
    c = a + 4 * stride,
    d = c + 4
  const left = 1 - (u - x),
    top = 1 - (v - y)
  const A = src[a + 3] * left * top,
    B = src[b + 3] * (1 - left) * top,
    C = src[c + 3] * left * (1 - top),
    D = src[d + 3] * (1 - left) * (1 - top)
  const alpha = A + B + C + D
  if (alpha < 0.5) return
  dst[out + 3] = alpha
  for (let k = 0; k < 3; k++)
    dst[out + k] = (A * src[a + k] + B * src[b + k] + C * src[c + k] + D * src[d + k]) / alpha
}

// Invert the shared mesh one scanline at a time. Pixel centres are owned
// by a single interval (left inclusive, right exclusive), so there's no
// independently antialiased join across a neck, belly, wing or knee.
export function rasterize(s: Skin, source: ImageData, frame: ImageData, rows: Uint16Array) {
  const { detail, xy } = s,
    { width: w, height: h, data: src } = source
  const { width, height, data: dst } = frame,
    ox = (width - w) / 2,
    oy = (height - h) / 2
  const step = 2 * (detail + 1)
  dst.fill(0)
  rows.fill(0)
  for (let j = 0; j < height; j++) {
    const y = ((j + 0.5 - oy) * 100) / h
    let x0 = 0,
      v0 = 0
    for (let i = 0; i <= detail; i++) {
      let k = rows[i],
        a = i * step + k * 2
      while (k < detail - 1 && xy[a + 3] < y) {
        k++
        a += 2
      }
      rows[i] = k
      const f = (y - xy[a + 1]) / Math.max(0.05, xy[a + 3] - xy[a + 1])
      let x1 = ox + ((xy[a] + (xy[a + 2] - xy[a]) * Math.max(0, Math.min(f, 1))) * w) / 100
      const v1 = ((k + f) * h) / detail - 0.5
      if (i) {
        // Close poses can bring two control points together. Keep the
        // inverse monotone even on very small, low resolution textures.
        x1 = Math.max(x1, x0 + (0.12 * w) / detail)
        const start = Math.max(0, Math.ceil(x0 - 0.5)),
          end = Math.min(width, Math.ceil(x1 - 0.5))
        if (start < end && Math.max(v0, v1) >= -0.5 && Math.min(v0, v1) < h - 0.5) {
          const du = w / detail / (x1 - x0),
            dv = (v1 - v0) / (x1 - x0)
          let u = ((i - 1) * w) / detail + (start + 0.5 - x0) * du - 0.5,
            v = v0 + (start + 0.5 - x0) * dv
          for (let x = start; x < end; x++, u += du, v += dv) {
            if (v < -0.5 || v >= h - 0.5) continue
            sample(
              src,
              dst,
              w,
              (j * width + x) * 4,
              Math.max(0, Math.min(w - 1.001, u)),
              Math.max(0, Math.min(h - 1.001, v)),
            )
          }
        }
      }
      x0 = x1
      v0 = v1
    }
  }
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
  const h = (100 * art.naturalHeight) / art.naturalWidth
  if (still) {
    g.drawImage(art, -50, -h, 100, h)
    return h
  }
  const transform = g.getTransform()
  const width = Math.hypot(transform.a, transform.b) * 100
  const size = width < 38 ? 48 : width < 68 ? 80 : width < 116 ? 144 : width < 212 ? 256 : 448
  let levels = cache.get(art)
  if (!levels) {
    levels = new Map()
    cache.set(art, levels)
  }
  let m = levels.get(size)
  if (!m) {
    m = prepare(art, id, level, size)
    // Retain at most a thumbnail and a close-up per source.
    if (levels.size >= 2) levels.delete(levels.keys().next().value!)
    levels.set(size, m)
  }
  const { aspect, skin, source, frame, rows, pen, sheet } = m
  if (m.last !== r) {
    poseSkin(skin, r, aspect)
    rasterize(skin, source, frame, rows)
    pen.putImageData(frame, 0, 0)
    m.last = r
  }
  const { xy } = skin
  const w = (100 * sheet.width) / source.width,
    hh = (h * sheet.height) / source.height
  g.save()
  g.imageSmoothingEnabled = true
  g.drawImage(sheet, -w / 2, -(hh + h) / 2, w, hh)
  if (r.blink) {
    const { eyeX, eyeY, detail } = skin
    const col = Math.round((eyeX * detail) / 100),
      row = Math.round((eyeY * detail) / 100)
    const k = (col * (detail + 1) + row) * 2
    g.translate(-50 + xy[k] - (100 * col) / detail, -h + (xy[k + 1] - (100 * row) / detail) * aspect)
    eyelids(g, h)
  }
  g.restore()
  return h
}
