import { media } from './mediaIndex.ts'
import { quality, options, stats, watch } from './quality.ts'
const bucket = 'mythic-art-v1'
const local = new Set<string>()
export const variant = (k: string, n: number) => {
  const meta = media[k]
  if (!meta) return '/art/' + k + '.webp'
  const suffix = k.endsWith('.mp3') ? '' : (meta[n + 2] ? '.q' + n : '') + '.webp'
  return '/art/' + k + suffix + '?v=' + meta[0]
}
export function url(k: string) {
  if (quality.textures > quality.delivery) {
    for (let n = quality.textures; n > quality.delivery; n--) {
      const path = variant(k, n)
      if (local.has(path)) return path
    }
  }
  return variant(k, quality.delivery)
}
export const background = (k: string) => 'url("' + url(k) + '")'
export function skin() {
  return Object.fromEntries(
    [
      'panel',
      'map',
      'world9',
      'dawn',
      'dawn-tall',
      'bazaar',
      'coliseu',
      'feature',
      'archipelago',
      'voyages',
      'hall',
      'astrolabe',
    ].map((k) => ['--art-' + k, k === 'feature' && quality.data === 0 ? 'none' : background(k)]),
  )
}
export const canCache = () =>
  typeof caches !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator
export async function startMedia() {
  if (!canCache()) return
  try {
    const existing = await navigator.serviceWorker.getRegistration('/')
    if (existing?.active && !existing.active.scriptURL.endsWith('/mythic-cache.js')) return
    await navigator.serviceWorker.register('/mythic-cache.js', { scope: '/' })
    await cacheReport()
  } catch {}
}
export const offlineMusic = () => local.has(variant('dawn.mp3', 0))
export async function cacheReport() {
  const c = await caches.open(bucket),
    rows = await c.keys()
  local.clear()
  let bytes = 0,
    hd = 0
  for (const row of rows) {
    const { pathname, search } = new URL(row.url),
      k = pathname.slice(5).replace(/(\.q\d)?\.webp$/, '')
    const meta = media[k]
    if (!meta || search !== '?v=' + meta[0]) {
      await c.delete(row)
      continue
    }
    const q = Number(pathname.match(/\.q(\d)\.webp$/)?.[1] ?? -1)
    const size = Number(meta[q < 0 ? 1 : q + 2]) || 0
    if (!k.endsWith('.mp3') && ((q < 0 && meta[3]) || q >= 2)) hd += size
    bytes += size
    local.add(pathname + search)
  }
  return { bytes, hd, files: local.size }
}
export async function purge(hd = false) {
  navigator.serviceWorker?.controller?.postMessage('invalidate')
  const c = await caches.open(bucket)
  for (const r of await c.keys()) {
    const { pathname } = new URL(r.url),
      k = pathname.slice(5).replace(/(\.q\d)?\.webp$/, '')
    if (
      !hd ||
      (pathname.endsWith('.webp') &&
        (/\.q[234]\.webp$/.test(pathname) || (!pathname.includes('.q') && media[k]?.[3])))
    )
      await c.delete(r)
  }
  return cacheReport()
}
export function bundle(audio: boolean) {
  const keys = audio
    ? ['dawn.mp3']
    : Object.keys(media).filter((k) =>
        /^(isle|sky|land\d+|spire\d+|m[01]-[0-3]|pose0-[036]|b\d+|astrolabe)$/.test(k),
      )
  const entries = keys.map((k) => variant(k, 4)).filter((p) => !local.has(p))
  return {
    entries,
    bytes: entries.reduce(
      (n, p) =>
        n +
        Number(
          media[
            p
              .slice(5)
              .split('?')[0]
              .replace(/\.webp$/, '')
          ]?.[1] || 0,
        ),
      0,
    ),
  }
}
export async function download(entries: string[], signal: AbortSignal, report: (n: number) => void) {
  const c = await caches.open(bucket)
  let done = 0
  for (const p of entries) {
    signal.throwIfAborted()
    if (!(await c.match(p))) {
      const r = await fetch(p, { signal })
      if (!r.ok || r.redirected || !/^(image\/webp|audio\/)/.test(r.headers.get('content-type') || ''))
        throw Error('Arquivo indisponível.')
      await c.put(p, r)
    }
    local.add(p)
    report(++done)
  }
}
export function observeTraffic() {
  if (!('PerformanceObserver' in window)) return () => {}
  const ob = new PerformanceObserver((entries) => {
    for (const e of entries.getEntries() as PerformanceResourceTiming[])
      if (Number.isFinite(e.transferSize)) stats.bytes += e.transferSize
  })
  try {
    ob.observe({ type: 'resource', buffered: true })
  } catch {}
  return () => ob.disconnect()
}
type Entry = { image: HTMLImageElement; when: number; bytes: number }
const cache = new Map<string, Entry>()
const remove = (k: string) => {
  const e = cache.get(k)
  if (e) {
    stats.decoded -= e.bytes
    cache.delete(k)
  }
}
export function trimImages(force = false) {
  const age = performance.now(),
    limit = [12, 25, 58, 92, 126][quality.textures] * 1048576
  for (const [k, e] of cache) {
    if (force || age - e.when > 45000 || (stats.decoded > limit && age - e.when > 1600)) remove(k)
  }
}
let texture = quality.textures,
  level = quality.delivery
watch(() => {
  if (texture !== quality.textures || level !== quality.delivery) {
    texture = quality.textures
    level = quality.delivery
    trimImages(true)
  }
})
// Some decoders expose dimensions and complete before the pixels can be
// drawn. Caching a rig in that interval would keep its body and paws blank.
const loading = new WeakSet<HTMLImageElement>()
export const ready = (a: HTMLImageElement) =>
  !loading.has(a) && a.complete && a.naturalWidth > 0 && a.naturalHeight > 0
export function img(k: string) {
  const p = url(k),
    old = cache.get(p)
  if (old) {
    old.when = performance.now()
    return old.image
  }
  const a = new Image(),
    row = { image: a, when: performance.now(), bytes: 0 }
  cache.set(p, row)
  a.decoding = 'async'
  loading.add(a)
  a.onload = () => {
    loading.delete(a)
    if (cache.get(p) === row) {
      row.bytes = a.naturalWidth * a.naturalHeight * 4
      stats.decoded += row.bytes
      trimImages()
    }
  }
  // A missing compressed variant must not replace a walking creature with
  // its portrait. Retry the same texture at original resolution once.
  const original = variant(k, 4)
  let retryOriginal = k.startsWith('pose0-') && original !== p
  a.onerror = () => {
    if (cache.get(p) !== row) return
    if (retryOriginal) {
      retryOriginal = false
      a.src = original
      return
    }
    setTimeout(() => {
      if (cache.get(p) === row && !ready(a)) remove(p)
    }, 3000)
  }
  a.src = p
  return a
}
export async function prepare(k: string) {
  for (let n = 0; n < 3; n++) {
    const a = img(k)
    try {
      await a.decode()
      loading.delete(a)
      return
    } catch {
      if (ready(a)) return
      remove(url(k))
      if (n < 2) await new Promise((r) => setTimeout(r, 450 * 2 ** n))
    }
  }
  throw Error('Não foi possível carregar a arte da ilha. Confira sua conexão.')
}
