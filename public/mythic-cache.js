// Only content-versioned art. Never proxy navigation, session headers or game actions.
const store = 'mythic-art-v1'
self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
let generation = 0
self.addEventListener('message', (e) => {
  if (e.data === 'invalidate') generation++
})
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url)
  if (
    req.method !== 'GET' ||
    req.headers.has('range') ||
    url.origin !== location.origin ||
    !/^\/art\/[\w.-]+\.(mp3|webp)$/.test(url.pathname) ||
    !/^\?v=[a-f0-9]{12}$/.test(url.search)
  )
    return
  const stamp = generation
  e.respondWith(
    (async () => {
      const cache = await caches.open(store).catch(() => null)
      if (!cache) return fetch(req)
      const hit = await cache.match(req).catch(() => null)
      if (hit) return hit
      const resp = await fetch(req)
      if (
        resp.ok &&
        !resp.redirected &&
        /^(image\/webp|audio\/)/.test(resp.headers.get('content-type') || '') &&
        stamp === generation
      ) {
        try {
          await cache.put(req, resp.clone())
        } catch {}
      }
      return resp
    })(),
  )
})
