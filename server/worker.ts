import { telegramUser } from '../game/telegram'
import { SCHEMA, migrate, type Island } from '../game/island'
import { apply, openIsland, Rule, type Action } from '../game/commands'
import { board, handlesDuel, planLeague } from '../game/ladder'
import { quote, configurePacks } from '../game/market'
interface Env {
  DB: D1Database
  ASSETS: Fetcher
  TELEGRAM_BOT_TOKEN: string
  ENABLE_TEST_ISLAND?: string
  MARKET_RATES?: string
}
function send(data: object, status = 200) {
  return Response.json(
    { ...data, clock: Date.now() },
    { status, headers: { 'Cache-Control': 'no-store,private' } },
  )
}
async function handle(req: Request, env: Env) {
  const db = env.DB,
    raw = req.headers.get('x-telegram-init-data')
  const user = await telegramUser(raw || '', env.TELEGRAM_BOT_TOKEN || '', Date.now())
  if (!user) return send({ error: 'Sessão indisponível ou expirada. Reabra o jogo.' }, 401)
  if (!db) return send({ error: 'Banco indisponível.' }, 503)
  const slot = new URL(req.url).searchParams.get('id')
  if (!slot || !['aurora', 'vale'].includes(slot)) return send({ error: 'Ilha inválida.' }, 400)
  if (slot === 'vale' && env.ENABLE_TEST_ISLAND !== 'true')
    return send({ error: 'Território indisponível.' }, 403)
  const get = () =>
    db
      .prepare('SELECT data,version FROM islands WHERE owner=? AND island=?')
      .bind(user, slot)
      .first<{ data: string; version: number }>()
  let row = await get()
  if (!row) {
    await db
      .prepare('INSERT OR IGNORE INTO islands(owner,island,version,data) VALUES (?,?,0,?)')
      .bind(user, slot, JSON.stringify(openIsland(slot === 'vale' ? 'vale' : 'aurora', Date.now())))
      .run()
    row = await get()
  }
  if (!row) throw Error()
  let s: Island = JSON.parse(row.data)
  if (s.version !== row.version) throw Error()
  const stale = async () =>
    send(
      {
        error: 'Ilha atualizada em outra sessão. Confira e tente novamente.',
        state: JSON.parse((await get())!.data),
      },
      409,
    )
  if (s.schema !== SCHEMA) {
    const n = migrate(s)
    if (
      !(
        await db
          .prepare(
            'UPDATE islands SET before_migration=COALESCE(before_migration,data),version=?,data=? WHERE owner=? AND island=? AND version=?',
          )
          .bind(n.version, JSON.stringify(n), user, slot, s.version)
          .run()
      ).meta.changes
    )
      return stale()
    s = n
  }
  if (req.method === 'GET') {
    if (new URL(req.url).searchParams.has('league'))
      return send({ board: await board(db, user, slot, Date.now()) })
    // Only use the signed initData already authenticated above. Never persist its contents.
    const identity = raw && user.startsWith('tg:') ? JSON.parse(new URLSearchParams(raw).get('user')!) : null
    const player = identity
      ? {
          name: String(identity.first_name || identity.username || 'Guardião').slice(0, 40),
          photo:
            typeof identity.photo_url === 'string' && identity.photo_url.startsWith('https://')
              ? identity.photo_url
              : undefined,
        }
      : undefined
    return send({ player, state: s, catalog: configurePacks(env.MARKET_RATES) })
  }
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return send({ error: 'Formato inválido.' }, 415)
  const body = (await req.json()) as { action: Action; key: string; version: number }
  if (!body || typeof body.key !== 'string' || body.key.length > 48)
    return send({ error: 'Dados inválidos.' }, 400)
  if (s.actions.includes(body.key)) return send({ state: s, catalog: configurePacks(env.MARKET_RATES) })
  if (body.version !== s.version) return stale()
  if (typeof body.action?.op !== 'string') return send({ error: 'Ação inválida.' }, 400)
  const catalog = configurePacks(env.MARKET_RATES)
  if (body.action.op === 'exchange') {
    const pack = catalog[body.action.index ?? -1]
    if (!pack?.active) throw new Rule('Pacote indisponível.')
    if (body.action.id !== quote(pack))
      return send({ error: 'Oferta atualizada. Confira o preço.', catalog }, 409)
  }
  if (
    body.action.op === 'profile' &&
    body.action.index === -1 &&
    !(
      raw &&
      user.startsWith('tg:') &&
      String(JSON.parse(new URLSearchParams(raw).get('user')!).photo_url).startsWith('https://')
    )
  )
    throw new Rule('Foto do Telegram indisponível.')
  const now = Date.now()
  const league = handlesDuel(s, body.action.op) ? await planLeague(db, user, slot, s, body.action, now) : null
  const n = league?.state ?? apply(s, body.action, now, undefined, catalog)
  n.actions = [...s.actions, body.key].slice(-40)
  const update = db
    .prepare('UPDATE islands SET version=?,data=? WHERE owner=? AND island=? AND version=?')
    .bind(n.version, JSON.stringify(n), user, slot, s.version)
  const write = league?.sql.length ? (await db.batch([update, ...league.sql]))[0] : await update.run()
  return write.meta.changes ? send({ state: n }) : stale()
}
async function route(req: Request, env: Env) {
  try {
    return await handle(req, env)
  } catch (e) {
    if (e instanceof Rule) return send({ error: e.message }, 422)
    if (e instanceof SyntaxError) return send({ error: 'Dados inválidos.' }, 400)
    return send({ error: 'Não foi possível salvar ou carregar a ilha. Tente novamente.' }, 500)
  }
}

export default {
  async fetch(req: Request, env: Env) {
    if (new URL(req.url).pathname !== '/api/island') return env.ASSETS.fetch(req)
    if (!['GET', 'POST'].includes(req.method)) return new Response(null, { status: 405 })
    return route(req, env)
  },
}
