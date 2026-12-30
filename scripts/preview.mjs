import { parseArgs } from 'node:util'

// O servidor de desenvolvimento assina uma conta de teste. Aceite somente o
// projeto vinculado ou uma origem configurada explicitamente pelo operador.
const project = 'b28be382-6c47-4fef-a128-1a28d1a462f7'
const previewOrigins = [
  'https://id-preview--' + project + '.lovable.app',
  'https://preview--' + project + '.lovable.app',
  'https://' + project + '.lovableproject.com',
]

export function previewOptions(argv = process.argv.slice(2), env = process.env) {
  const { values } = parseArgs({
    args: argv.map((arg, i) =>
      arg === '--host' && (!argv[i + 1] || argv[i + 1].startsWith('-')) ? '--host=0.0.0.0' : arg,
    ),
    options: { port: { type: 'string', short: 'p' }, host: { type: 'string' } },
    strict: false,
  })
  const raw = values.port ?? env.PORT ?? env.npm_config_port ?? '4174'
  if (!/^\d+$/.test(raw) || +raw < 1 || +raw > 65535) throw Error('Porta inválida. Use 1 a 65535.')
  const port = Number(raw)
  const host = values.host ?? env.HOST ?? env.npm_config_host ?? (port === 8080 ? '0.0.0.0' : '127.0.0.1')
  const external = new Set(previewOrigins)
  if (env.PREVIEW_ORIGIN) {
    const url = new URL(env.PREVIEW_ORIGIN)
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== env.PREVIEW_ORIGIN.replace(/\/$/, ''))
      throw Error('PREVIEW_ORIGIN deve conter apenas a origem HTTP ou HTTPS da prévia.')
    external.add(url.origin)
  }
  return { host, port, external }
}

const authority = (host, port) => (host.includes(':') ? '[' + host + ']' : host) + ':' + port

export function allowedPreview(req, { host, port, external }) {
  const target = req.headers.host?.toLowerCase()
  if (!target || !req.url?.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) return false
  const local = ['localhost', '127.0.0.1', '::1', '0.0.0.0', host, req.socket.localAddress].some(
    (name) => name && authority(name.toLowerCase(), port) === target,
  )
  const origin = req.headers.origin
  if (local && (!origin || origin === 'http://' + target)) return true

  // O proxy pode preservar o Host externo ou substituí-lo pelo endereço do servidor local.
  for (const trusted of external) {
    const { host: publicHost, hostname } = new URL(trusted)
    if (!local && target !== publicHost && target !== hostname + ':' + port) continue
    if (!origin || origin === trusted) return true
  }
  return false
}
