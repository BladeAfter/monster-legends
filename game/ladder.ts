import type { Island } from './island.ts'
import { type Action, Rule } from './commands.ts'
import { type Board, type Player, delta, division, seasonKey, waitBetween } from './league.ts'
import { challenge, turn } from './combat.ts'

type Row = Omit<Player, 'team'> & { lineup: string; attacks: number }
const fields = 'tag,points,wins,losses,active,lineup,attacks'
const ranks = 'points DESC, wins DESC, tag ASC'
const asPlayer = (p: Row): Player => ({
  tag: p.tag,
  points: p.points,
  wins: p.wins,
  losses: p.losses,
  active: p.active,
  team: JSON.parse(p.lineup),
  place: p.place,
})
const check: (condition: unknown, message: string) => asserts condition = (ok, message) => {
  if (!ok) throw new Rule(message)
}
async function player(db: D1Database, user: string, arena: string, season: string) {
  return db
    .prepare('SELECT ' + fields + ' FROM arena_entries WHERE owner=? AND arena=? AND season=?')
    .bind(user, arena, season)
    .first<Row>()
}
async function opponents(db: D1Database, arena: string, season: string, p: Row, now: number) {
  // Only return defenses from other accounts. Clients cannot nominate an arbitrary victim.
  const list = await db
    .prepare(
      `SELECT ${fields}, 0 AS place FROM arena_entries e
    WHERE arena=? AND season=? AND active=1 AND tag<>?
    AND NOT EXISTS(SELECT 1 FROM arena_results WHERE attacker=? AND defender=e.tag AND stamp>?)
    ORDER BY abs(points-?),tag LIMIT 3`,
    )
    .bind(arena, season, p.tag, p.tag, now - waitBetween, p.points)
    .all<Row>()
  return list.results
}
async function prize(db: D1Database, user: string, arena: string, season: string) {
  return db
    .prepare(
      'SELECT points,season FROM arena_entries WHERE owner=? AND arena=? AND season<? AND claimed=0 AND attacks>=3 ORDER BY season LIMIT 1',
    )
    .bind(user, arena, season)
    .first<{ points: number; season: string }>()
}
export async function board(db: D1Database, user: string, arena: string, now: number): Promise<Board> {
  const season = seasonKey(now)
  const [me, top, total, reward, history] = await Promise.all([
    player(db, user, arena, season),
    db
      .prepare(
        `SELECT ${fields} FROM arena_entries WHERE arena=? AND season=? AND wins+losses>0 ORDER BY ${ranks} LIMIT 100`,
      )
      .bind(arena, season)
      .all<Row>(),
    db
      .prepare('SELECT count(*) AS n FROM arena_entries WHERE arena=? AND season=? AND wins+losses>0')
      .bind(arena, season)
      .first<{ n: number }>(),
    prize(db, user, arena, season),
    db
      .prepare(
        `SELECT e.season, r.attacker=e.tag AS attack, r.stamp, r.resigned, CASE WHEN r.attacker=e.tag THEN r.defender ELSE r.attacker END AS tag,
      CASE WHEN r.attacker=e.tag THEN r.delta ELSE -r.delta END AS change FROM arena_entries e
      JOIN arena_results r ON (r.attacker=e.tag OR r.defender=e.tag) WHERE e.owner=? AND e.arena=? ORDER BY r.stamp DESC LIMIT 30`,
      )
      .bind(user, arena)
      .all<{
        tag: string
        attack: number
        change: number
        stamp: number
        resigned: number
        season: string
      }>(),
  ])
  const rivals = me?.active ? await opponents(db, arena, season, me, now) : []
  let retry: number | undefined
  if (me?.active && !rivals.length) {
    const prev = await db
      .prepare(
        `SELECT MIN(t) AS next FROM (SELECT max(stamp) AS t FROM arena_results r JOIN arena_entries e ON r.defender=e.tag WHERE r.attacker=? AND e.active=1 GROUP BY defender)`,
      )
      .bind(me.tag)
      .first<{ next: number }>()
    if (prev?.next && prev.next + waitBetween > now) retry = prev.next + waitBetween
  }
  if (me) {
    me.place = 0
    if (me.wins + me.losses)
      me.place = (await db
        .prepare(
          `SELECT count(*)+1 AS place FROM arena_entries WHERE arena=? AND season=? AND wins+losses>0
      AND (points>? OR (points=? AND (wins>? OR (wins=? AND tag<?))))`,
        )
        .bind(arena, season, me.points, me.points, me.wins, me.wins, me.tag)
        .first<{ place: number }>())!.place
  }
  return {
    season,
    me: me ? { ...asPlayer(me), attacks: me.attacks } : null,
    leaders: top.results.map((p, i) => ({ ...asPlayer(p), place: i + 1 })),
    rivals: rivals.map(asPlayer),
    played: history.results.map((h) => ({ ...h, attack: !!h.attack })),
    total: total?.n || 0,
    prize: reward ?? undefined,
    retry,
  }
}
export function handlesDuel(s: Island, op: string) {
  return !!s.fight?.match || ['defense', 'withdraw', 'offense', 'duel', 'insignia'].includes(op)
}
// The island compare-and-swap is the first statement of the D1 transaction. All
// other writes depend on its unique server nonce, so stale batches write nothing.
export async function planLeague(
  db: D1Database,
  user: string,
  arena: string,
  s: Island,
  a: Action,
  now: number,
) {
  const season = seasonKey(now),
    n = structuredClone(s),
    f = n.fight
  const sql: D1PreparedStatement[] = []
  n.version++
  n.arenaStamp = crypto.randomUUID()
  const gate =
    "EXISTS (SELECT 1 FROM islands WHERE owner=? AND island=? AND version=? AND json_extract(data,'$.arenaStamp')=?)"
  const bind = [user, arena, n.version, n.arenaStamp]
  const roster = (ids?: string[]) => {
    check(
      Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3,
      'Escolha três criaturas diferentes da sua coleção.',
    )
    return ids.map((id) => {
      const p = s.animals.find((x) => x.id === id && x.home && x.id !== s.trip?.id)
      check(p, 'Escolha criaturas alojadas e fora de expedições.')
      return p.species
    })
  }
  if (f) {
    const m = f.match
    check(m, 'Finalize a campanha primeiro.')
    if (a.op === 'finish' && (f.result || season !== m.season)) delete n.fight
    else {
      check(!f.result && season === m.season, 'Encerre esta batalha antes de continuar.')
      if (a.op === 'resign') {
        f.result = 'loss'
        m.resigned = true
        f.log = 'Você abandonou a partida.'
      } else {
        check(
          a.op === 'turn' &&
            turn(
              f,
              a.index!,
              a.skill!,
              a.auto === true,
              crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296,
            ),
          'Ação indisponível neste duelo.',
        )
        if (!f.result && f.turn >= 180) {
          f.result = 'loss'
          f.log = 'A defesa resistiu a 180 turnos.'
        }
      }
      if (f.result) {
        const change = delta(m.mine, m.theirs, f.result === 'win')
        m.change = change
        sql.push(
          db
            .prepare(
              `INSERT INTO arena_results(duel,attacker,defender,delta,resigned,stamp) SELECT ?,?,?,?,?,? WHERE ${gate}`,
            )
            .bind(m.duel, m.attacker, m.defender, change, Number(!!m.resigned), now, ...bind),
        )
        for (const [tag, d, attacks] of [
          [m.attacker, change, 1],
          [m.defender, -change, 0],
        ] as const) {
          sql.push(
            db
              .prepare(
                `UPDATE arena_entries SET points=points+?,wins=wins+?,losses=losses+?,attacks=attacks+? WHERE tag=? AND ${gate}`,
              )
              .bind(d, Number(d > 0), Number(d < 0), attacks, tag, ...bind),
          )
        }
      }
    }
  } else if (a.op === 'defense') {
    const team = roster(a.ids)
    n.defense = a.ids
    n.offense ??= a.ids
    const tag = 'Guardião ' + crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()
    sql.push(
      db
        .prepare(
          `INSERT INTO arena_entries(owner,arena,season,tag,lineup) SELECT ?,?,?,?,? WHERE ${gate}
      ON CONFLICT(owner,arena,season) DO UPDATE SET active=1,lineup=excluded.lineup`,
        )
        .bind(user, arena, season, tag, JSON.stringify(team), ...bind),
    )
  } else if (a.op === 'offense') {
    roster(a.ids)
    n.offense = a.ids
  } else if (a.op === 'withdraw') {
    sql.push(
      db
        .prepare(`UPDATE arena_entries SET active=0 WHERE owner=? AND arena=? AND season=? AND ${gate}`)
        .bind(user, arena, season, ...bind),
    )
  } else if (a.op === 'insignia') {
    const award = await prize(db, user, arena, season)
    check(award && a.id === award.season, 'Prêmio indisponível.')
    const rank = division(award.points)
    n.awards = [...(s.awards || []), { season: award.season, division: rank }]
    n.essence += rank + 1
    sql.push(
      db
        .prepare(`UPDATE arena_entries SET claimed=1 WHERE owner=? AND arena=? AND season=? AND ${gate}`)
        .bind(user, arena, award.season, ...bind),
    )
  } else {
    check(a.op === 'duel', 'Operação indisponível.')
    const me = await player(db, user, arena, season)
    check(me?.active, 'Registre sua defesa nesta temporada.')
    const other = (await opponents(db, arena, season, me, now)).find((v) => v.tag === a.id)
    check(other, 'Rival indisponível. Atualize a busca.')
    const team = roster(n.offense)
    n.fight = challenge(
      [...team, ...JSON.parse(other.lineup)],
      {
        duel: crypto.randomUUID(),
        season,
        attacker: me.tag,
        defender: other.tag,
        mine: me.points,
        theirs: other.points,
      },
      crypto.getRandomValues(new Uint8Array(1))[0] % 2,
    )
  }
  return { state: n, sql }
}
