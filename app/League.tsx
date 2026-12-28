'use client'
import { useState, useEffect } from 'react'
import { type Common } from './Hatchery'
import { headers } from './boot'
import { art } from './Care'
import { names, sprite, secs } from '../game/lore'
import { type Board, division, divisions, formatSeason, seasonKey } from '../game/league'
export function League({ s, slot, send, busy, open, close, now }: Common & { slot: string }) {
  const roster = s.animals.filter((p) => p.home && s.trip?.id !== p.id)
  const [board, B] = useState<Board>(),
    [err, E] = useState(false),
    [tab, T] = useState(0),
    [revision, refresh] = useState(0),
    [ids, I] = useState<string[]>([])
  const me = board?.me,
    season = seasonKey(now)
  useEffect(() => {
    const c = new AbortController()
    E(false)
    headers()
      .then((h) =>
        fetch('/api/island?id=' + slot + '&league=1', { signal: c.signal, cache: 'no-store', headers: h }),
      )
      .then((r) => r.json() as Promise<{ board: Board }>)
      .then((d) => {
        if (!d.board) throw Error()
        if (!c.signal.aborted) B(d.board)
      })
      .catch(() => {
        if (!c.signal.aborted) E(true)
      })
    return () => c.abort()
  }, [revision, s.version, season, slot])
  function go(j: number) {
    T(j)
    if (j === 1 || j === 2)
      I(
        ((j === 1 ? s.defense : s.offense) ?? roster.map((p) => p.id))
          .filter((id) => roster.some((p) => p.id === id))
          .slice(0, 3),
      )
  }
  const rank = division(me?.points ?? 1000)
  return (
    <div className="fantasy league" role="dialog" aria-label="Arena PvP">
      <div className="awning">
        <button className="goBack" aria-label="Voltar" onClick={close}>
          {art('act13', 42)}
        </button>
        <h1>Arena PvP</h1>
        <span>{formatSeason(season)}</span>
      </div>
      <div className="ligaContent">
        <div className="leagueTitle">
          {art('league' + rank, 100)}
          <div>
            <h2>{me ? divisions[rank] : 'Liga dos Guardiões'}</h2>
            {me ? (
              <>
                {me.tag}
                <br />
                {me.place ? '#' + me.place + ' · ' : ''}
                {me.points} pontos · {me.wins}V · {me.losses}D
              </>
            ) : (
              'Batalhas 3 contra 3 · Nível 6 para todos'
            )}
          </div>
        </div>
        <div className="subCategories">
          {['Rivais', 'Defesa', 'Ataque', 'Ranking', 'Histórico'].map((v, j) => (
            <button key={j} aria-pressed={tab === j} onClick={() => go(j)}>
              {v}
            </button>
          ))}
        </div>
        <div className="leaguePanel" inert={busy}>
          {err ? (
            <p>Não foi possível consultar a arena.</p>
          ) : !board ? (
            <p>Consultando a liga…</p>
          ) : tab === 1 || tab === 2 ? (
            <>
              <p>Selecione três moradores da ilha. A defesa atua mesmo com você offline.</p>
              <div className="ligaTeam">
                {roster.map((p) => (
                  <button
                    key={p.id}
                    aria-pressed={ids.includes(p.id)}
                    onClick={() =>
                      I(ids.includes(p.id) ? ids.filter((x) => p.id !== x) : [...ids.slice(-2), p.id])
                    }
                  >
                    {art(sprite(p.species, 6), 76)}
                    {p.nickname || names[p.species]}
                  </button>
                ))}
              </div>
              {roster.length < 3 ? (
                <button className="hGold" onClick={() => open('Incubadora')}>
                  Abrir incubadora
                </button>
              ) : (
                <button
                  className="hGold"
                  disabled={ids.length !== 3}
                  onClick={async () => {
                    if (await send({ op: tab === 1 ? 'defense' : 'offense', ids })) T(0)
                  }}
                >
                  {tab === 1 ? 'Registrar defesa' : 'Salvar ataque'}
                </button>
              )}
              {tab === 1 && !!me?.active && (
                <button className="hPlain" onClick={() => send({ op: 'withdraw' })}>
                  Retirar defesa
                </button>
              )}
            </>
          ) : tab === 4 ? (
            <>
              {!board.played.length && <p>Seu histórico começa no primeiro duelo.</p>}
              {board.played.map((p, j) => (
                <div key={j} className="duel">
                  {p.attack ? 'Ataque' : 'Defesa'} · {p.tag} · {p.change > 0 ? '+' : ''}
                  {p.change} pontos {p.resigned ? '· Desistência' : ''}
                  <small>{new Date(p.stamp).toLocaleDateString('pt-BR')}</small>
                </div>
              ))}
            </>
          ) : (
            <>
              {tab === 3 ? (
                <h2>Top 100 · {board.total} classificados</h2>
              ) : !me?.active ? (
                <>
                  <p>Registre sua defesa para enfrentar outros jogadores da mesma ilha.</p>
                  <button className="hGold" onClick={() => go(1)}>
                    Formar defesa
                  </button>
                </>
              ) : null}
              {!(tab === 3 ? board.leaders : board.rivals).length && (
                <p>
                  {tab === 3
                    ? 'Ainda não há duelos nesta temporada.'
                    : board.retry && board.retry > now
                      ? 'Revanche em ' + secs(board.retry - now)
                      : me?.active
                        ? 'Nenhuma defesa rival disponível nesta ilha.'
                        : 'A liga usa apenas equipes de jogadores inscritos.'}
                </p>
              )}
              {(tab === 3 ? board.leaders : board.rivals).map((p) => (
                <div key={p.tag} className="duel">
                  {art('league' + division(p.points), 48)}
                  <span>
                    {p.place ? '#' + p.place + ' · ' : ''}
                    {p.tag}
                    <br />
                    {p.points} pontos
                  </span>
                  <div>
                    {p.team.map((i, j) => (
                      <span key={j}>{art(sprite(i, 6), 42)}</span>
                    ))}
                  </div>
                  {!tab && (
                    <button
                      className="hPlain"
                      onClick={async () => {
                        if (!(await send({ op: 'duel', id: p.tag }))) refresh(revision + 1)
                      }}
                    >
                      Desafiar
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
          {!!board?.prize && (
            <button className="hGold" onClick={() => send({ op: 'insignia', id: board.prize?.season })}>
              Resgatar prêmio · {board.prize.season}
            </button>
          )}
          {board && (
            <small>Temporada mensal · {me?.attacks ?? 0}/3 ataques para receber essência e brasão</small>
          )}
          {s.awards?.map((a) => (
            <span key={a.season}>
              {art('league' + a.division, 46)}
              {a.season}
            </span>
          ))}
          <button className="hPlain" onClick={() => refresh(revision + 1)}>
            Atualizar liga
          </button>
        </div>
      </div>
    </div>
  )
}
