// A prévia assina a sessão só no processo local e nunca usa o token real do bot.
import { createServer } from 'node:http'
import { createHmac, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { database } from './sqlite.mjs'
import { allowedPreview, previewOptions } from './preview.mjs'
import { fileURLToPath } from 'node:url'
import { client } from './client.mjs'
import worker from '../dist/worker.mjs'

const preview = previewOptions()
const live = await client(fileURLToPath(new URL('../', import.meta.url)), true)
const { host, port } = preview
const origin = 'http://127.0.0.1:' + port
const token = randomUUID()
const env = { TELEGRAM_BOT_TOKEN: token, DB: database('preview.sqlite') }
const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
}

function localSession() {
  const data = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: 1 }),
  })
  const key = createHmac('sha256', 'WebAppData').update(token).digest()
  const check = Array.from(data, ([k, v]) => k + '=' + v).join('\n')
  data.set('hash', createHmac('sha256', key).update(check).digest('hex'))
  return data.toString()
}

createServer(async (req, res) => {
  const fail = (code) => {
    res.writeHead(code)
    res.end()
  }
  try {
    if (!allowedPreview(req, preview)) return fail(403)
    const url = new URL(req.url, origin)
    if (url.origin !== origin) return fail(403)
    if (url.pathname === '/api/island') {
      const headers = {
        'x-telegram-init-data': localSession(),
        'content-type': req.headers['content-type'] || '',
      }
      const body = []
      let len = 0
      for await (const part of req) {
        if ((len += part.length) > 65536) return fail(413)
        body.push(part)
      }
      const result = await worker.fetch(
        new Request(url, {
          method: req.method,
          headers,
          body: body.length ? Buffer.concat(body) : undefined,
        }),
        env,
      )
      res.writeHead(result.status, Object.fromEntries(result.headers))
      res.end(Buffer.from(await result.arrayBuffer()))
      return
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname
    if (
      !/^\/(mythic-cache\.js|chunks\/[\w-]+\.js|index\.html|game\.(css|js)|art\/[\w.-]+\.(webp|mp3))$/.test(
        path,
      )
    )
      return fail(404)
    const data =
      path.startsWith('/art/') || path === '/mythic-cache.js'
        ? await readFile(new URL('../public' + path, import.meta.url))
        : live.asset(path, url.searchParams.get('v'))
    if (!data) return fail(404)
    if (path === '/index.html') res.setHeader('X-Preview-Build', live.version)
    res.writeHead(200, { 'Content-Type': mime[path.split('.').pop()], 'Cache-Control': 'no-store' })
    res.end(data)
  } catch (e) {
    fail(e.code === 'ENOENT' ? 404 : 500)
  }
}).listen(port, host, () => {
  const address = host.includes(':') ? '[' + host + ']' : host
  console.log('Mythic Origins · http://' + address + ':' + port + '/')
})
