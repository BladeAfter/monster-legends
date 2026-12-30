import { networkSample, quality } from './quality.ts'
export async function request(
  path: string,
  config: RequestInit = {},
  fetcher: typeof fetch = fetch,
  backoff = 600,
  deadline = quality.data < 2 ? 28000 : 13500,
) {
  // Serialize once at the caller. Every attempt carries exactly the same key and version.
  const signal = config.signal
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted()
    const controller = new AbortController(),
      start = performance.now()
    const cancel = () => controller.abort()
    signal?.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(cancel, deadline)
    try {
      const r = await fetcher(path, { ...config, signal: controller.signal })
      const ping = performance.now() - start
      if ([408, 502, 503, 504].includes(r.status)) {
        await r.body?.cancel()
        throw Error('Conexão interrompida.')
      }
      const text = await r.text()
      JSON.parse(text)
      signal?.throwIfAborted()
      networkSample(ping, true)
      return new Response(text, { status: r.status, headers: { 'Content-Type': 'application/json' } })
    } catch (error) {
      if (signal?.aborted) throw error
      networkSample(performance.now() - start, false)
      if (attempt >= 3) throw error
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
    }
    await new Promise<void>((done, reject) => {
      const abort = () => {
        clearTimeout(delay)
        reject(signal?.reason)
      }
      const delay = setTimeout(
        () => {
          signal?.removeEventListener('abort', abort)
          done()
        },
        backoff * 2 ** attempt,
      )
      signal?.addEventListener('abort', abort, { once: true })
    })
  }
}
