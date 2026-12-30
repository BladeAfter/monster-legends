'use client'
import { tr, locale } from '../game/i18n'
import { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { art, type Send } from './Care'
import { type Island, type Building, capacity, room, label, cost, upgradeCost } from '../game/island'
import { names, colors, el, elements, egg, params, sprite, skills, tier, rarities } from '../game/lore'
import { eggAt, hatchMax, progress, unlocked, speedCost } from '../game/hatchery'
import { drawHall, duration, type Stage, type Birth } from '../game/cradle'
import { NestSound } from '../game/nestSound'
import { currencies, currencyNames, icons, incubation } from '../game/market'
import { quality } from '../game/quality'
import { prepare } from '../game/care'
export type Common = {
  s: Island
  send: Send
  open: (v: string) => void
  close: () => void
  busy: boolean
  now: number
}
export type World = Common & { pick: (kind: number, e?: number) => void; still: boolean }
const tabs = ['Incubadora', 'Reserva de Ovos', 'Melhorias']
export const fmt = (n: number) => n.toLocaleString(locale())
export function time(ms: number) {
  const v = Math.ceil(Math.max(0, ms) / 1000)
  return v >= 60 ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') : v + ' s'
}
const tag = (i: number) => (
  <span className="auraTag">
    {art('r' + elements[i][0], 26)}
    {tr(elements[i].map((e) => el[e]).join(' · '))} · {tr(rarities[tier[i]])}
  </span>
)
function muted() {
  try {
    return sessionStorage.getItem('nest-muted') === '1'
  } catch {
    return false
  }
}
export function Hatchery({
  s,
  b,
  open,
  close,
  still,
  send,
  pick,
  busy,
  now,
  care,
}: World & { b?: Building; care: (id: string) => void }) {
  const labs = s.buildings.filter((q) => q.kind === 4)
  const [lab, setLab] = useState(
      b?.kind === 4 ? b.id : labs.find((q) => s.eggs.some((e) => e.incubator === q.id))?.id,
    ),
    cur = Math.max(
      0,
      labs.findIndex((q) => q.id === lab),
    ),
    tower = labs[cur]
  const [tab, T] = useState(0),
    [target, to] = useState<number>(),
    [choice, choose] = useState<number>(),
    [pos, P] = useState(0),
    [filter, A] = useState(''),
    [rarity, R] = useState(''),
    [boost, ask] = useState<number>(),
    [birth, reveal] = useState<Birth>(),
    [home, H] = useState(''),
    [flight, fly] = useState<Stage['flight']>(),
    [mute, M] = useState(muted)
  const canvas = useRef<HTMLCanvasElement>(null),
    scene = useRef<Stage>({ slots: [], level: 1, still }),
    music = useRef<NestSound | null>(null)
  const stock = s.eggs.filter((q) => !q.incubator),
    matches = [...new Set(stock.map((q) => q.species))].filter(
      (i) => (!filter || elements[i].includes(+filter)) && (!rarity || tier[i] === +rarity),
    )
  const show = matches[pos] ?? matches[0],
    batch = stock.filter((e) => e.species === show).sort((a, b) => a.ready - b.ready),
    first = batch[0],
    index = s.eggs.indexOf(first)
  const nests = tower ? Array.from({ length: hatchMax }, (_, n) => eggAt(s, tower, n)) : []
  const slots = nests.map((k, n) => ({
    locked: !unlocked(tower, n),
    i: s.eggs[k]?.species,
    p: k < 0 ? 0 : progress(s.eggs[k], now),
  }))
  const free = slots.some((t) => !t.locked && t.i === undefined)
  const prompt = boost === undefined ? undefined : s.eggs[boost],
    ready = prompt && (prompt.end ?? prompt.ready) <= now
  const baby = birth && s.animals.find((p) => p.id === birth.id),
    i = birth?.i ?? 0,
    homes = s.buildings.filter((t) => room(s, t, i)),
    dest = homes.find((t) => t.id === home) ?? homes[0]
  const more = tower?.level < hatchMax,
    gold = tower ? upgradeCost(tower) : cost[4]
  useLayoutEffect(() => {
    scene.current = {
      level: tower?.level ?? 1,
      slots: tab === 0 ? slots : [],
      still,
      birth,
      flight: quality.cinema ? flight : undefined,
    }
  })
  useEffect(() => {
    const audio = (music.current = new NestSound())
    audio.enabled = !muted()
    const stop = drawHall(canvas.current!, () => scene.current)
    return () => {
      stop()
      audio.dispose()
      music.current = null
    }
  }, [])
  function toggle() {
    const a = music.current
    try {
      sessionStorage.setItem('nest-muted', mute ? '0' : '1')
    } catch {}
    if (a) {
      a.enabled = mute
      a.sync()
      if (mute) a.start()
    }
    M(!mute)
  }
  const phase = slots.map((q) => (q.i === undefined ? '-' : Math.floor(q.p * 4))).join('')
  useEffect(() => {
    if (/[1-4]/.test(phase) && !birth)
      music.current?.play(phase.includes('4') ? 1 : phase.includes('3') ? 2 : 0)
  }, [phase])
  useEffect(() => {
    if (!birth || birth.skip) return
    const cues: [number, () => void][] = [
      [0.05, () => music.current?.play(0)],
      [0.26, () => music.current?.play(2)],
      [0.51, () => music.current?.play(3)],
      [0.75, () => music.current?.call(i)],
      [
        0.9,
        () => {
          if (tier[i] > 1) music.current?.play(1, 1.4)
        },
      ],
      [1, () => reveal({ ...birth, skip: true })],
    ]
    const timers = cues.map(([u, f]) => window.setTimeout(f, u * duration(i)))
    return () => timers.forEach((t) => clearTimeout(t))
  }, [birth])
  function nav(j: number) {
    T(j)
    choose(undefined)
    to(undefined)
    A('')
    R('')
    P(0)
    ask(undefined)
  }
  async function place(k: number, n: number) {
    if (!tower || busy || k < 0 || !unlocked(tower, n)) return
    const from = canvas.current?.parentElement
      ?.querySelector('.hStock img,.hSelect img')
      ?.getBoundingClientRect()
    const result = await send({ op: 'incubate', id: tower.id, index: k, nest: n })
    nav(0)
    if (result) {
      music.current?.play(1)
      fly({
        n,
        start: performance.now(),
        x: from ? from.left + from.width / 2 : innerWidth / 2,
        y: from ? from.top + from.height / 2 : innerHeight * 0.35,
      })
    }
  }
  async function socket(n: number, k: number) {
    const e = s.eggs[k]
    if (!unlocked(tower, n)) return nav(2)
    if (!e) {
      if (choice !== undefined) return place(choice, n)
      nav(1)
      to(n)
      return
    }
    if (e.end! > now) return ask(k)
    void prepare(sprite(e.species, 1)).catch(() => {})
    const result = await send({ op: 'birth', index: k, nest: n, id: tower.id })
    const p = result?.animals.find((a) => a.species === e.species && !s.animals.some((q) => a.id === q.id))
    if (p) {
      H('')
      reveal({ i: p.species, nest: n, id: p.id, start: performance.now(), skip: still || !quality.cinema })
    }
  }
  function select() {
    if (!first) return
    if (first.ready > now) return ask(index)
    if (!free) return nav(0)
    if (target !== undefined && nests[target] < 0 && unlocked(tower, target)) return place(index, target)
    choose(index)
    T(0)
  }
  const market = () => open('Mercado de Ovos')
  return (
    <div
      className="hatchHall fantasy"
      role="dialog"
      aria-label={tr('Incubadora')}
      onPointerDownCapture={() => music.current?.start()}
      onKeyDownCapture={() => music.current?.start()}
    >
      <div className={'hTemple' + (birth ? ' hZoom' : '')} />
      <canvas aria-hidden ref={canvas} />
      {!birth && (
        <div className="hInterface" inert={busy || !!prompt}>
          <header className="hHead">
            <div className="hCoins">
              {currencies.map((c, j) => (
                <span key={c} aria-label={tr(currencyNames[j] + ' ' + fmt(s[c]))}>
                  {art(icons[j], 32)}
                  {fmt(s[c])}
                </span>
              ))}
            </div>
            <div className="hTitle">
              <button
                className="goBack"
                aria-label={tr('Voltar')}
                onClick={() => (tab || choice !== undefined ? nav(0) : close())}
              >
                {art('act13', 42)}
              </button>
              <div>
                <h1>
                  {tr(tabs[tab])}
                  <button
                    onClick={() => open('Academia')}
                    className="nestGuide"
                    aria-label={tr('Guia dos ovos')}
                  >
                    {art('u8', 30)}
                  </button>
                </h1>
                {tower && tab !== 1 && (
                  <div className="hLevel">
                    {labs.length > 1 && (
                      <button
                        aria-label={tr('Incubadora anterior')}
                        onClick={() => {
                          nav(tab)
                          setLab(labs[(cur + labs.length - 1) % labs.length].id)
                        }}
                      >
                        ‹
                      </button>
                    )}
                    <span>
                      {tr(labs.length > 1 ? 'Torre ' + (cur + 1) + ' · ' : '')}
                      {tr('Nível')} {tower.level}
                    </span>
                    {labs.length > 1 && (
                      <button
                        aria-label={tr('Próxima incubadora')}
                        onClick={() => {
                          nav(tab)
                          setLab(labs[(cur + 1) % labs.length].id)
                        }}
                      >
                        ›
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                className="hRound"
                aria-label={tr(mute ? 'Ativar som' : 'Desativar som')}
                onClick={toggle}
              >
                <svg viewBox="0 0 36 36" width="28" fill="#fff1ac">
                  <path d="M4 13H10L19 5V31L10 23H4Z" />
                  <path
                    d={mute ? 'M23 12L33 24M33 12L23 24' : 'M23 12Q30 18 23 24M27 7Q39 18 27 29'}
                    stroke="#fff1ac"
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </header>
          {!tab && tower && (
            <>
              {slots.map(({ i, p, locked }, n) => {
                const done = p === 1,
                  e = s.eggs[nests[n]]
                return (
                  <button
                    key={tower.id + n}
                    className={'hPoint ' + (locked ? 'hLocked' : done ? 'hReady' : e ? 'hGrowing' : 'hFree')}
                    disabled={choice !== undefined && (!!e || locked)}
                    aria-label={tr(
                      'Ninho ' +
                        (n + 1) +
                        ' · ' +
                        (locked
                          ? 'Desbloquear no nível ' + (n + 1)
                          : i === undefined
                            ? 'Incubar'
                            : names[i] + (done ? ' · Nascer' : ' · Acelerar')),
                    )}
                    onClick={() => socket(n, nests[n])}
                  >
                    {e && !done ? (
                      <span className="hTimer">
                        <strong>
                          {names[e.species]} · {time(e.end! - now)}
                        </strong>
                        <i>
                          <em style={{ width: p * 100 + '%', background: colors[elements[e.species][0]] }} />
                        </i>
                        <small>
                          {art('u2', 17)} {tr('Acelerar')}
                        </small>
                      </span>
                    ) : (
                      <span className="hSign">
                        {locked ? (
                          tr('Nível') + ' ' + (n + 1)
                        ) : done ? (
                          <>
                            {art('act7', 25)} {tr('Nascer')}
                          </>
                        ) : choice !== undefined ? (
                          'Colocar aqui'
                        ) : (
                          'Incubar'
                        )}
                      </span>
                    )}
                  </button>
                )
              })}
              {choice !== undefined && (
                <button className="hSelect" onClick={() => nav(1)}>
                  {art(egg(s.eggs[choice]?.species ?? 0), 30)} {tr('Escolha um ninho livre')}
                </button>
              )}
            </>
          )}
          {tab === 1 && (
            <section className="hRoom">
              <div className="hFilters">
                {[el, rarities].map((labels, j) => (
                  <select
                    key={j}
                    value={j ? rarity : filter}
                    aria-label={tr(j ? 'Raridade' : 'Elemento')}
                    onChange={(ev) => {
                      P(0)
                      ;(j ? R : A)(ev.target.value)
                    }}
                  >
                    <option value="">{tr(j ? 'Raridade' : 'Elemento')}</option>
                    {labels.map((v, k) => (
                      <option key={k} value={k}>
                        {tr(v)}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
              {first ? (
                <div className="hExhibit" key={show}>
                  <div className="hShow">
                    <div className="hStock">
                      {art(egg(show), 250)}
                      <b>×{batch.length}</b>
                    </div>
                    <div className="hBaby">{art(sprite(show, 1), 125)}</div>
                    {matches.length > 1 && (
                      <>
                        <button
                          className="hRound"
                          aria-label={tr('Ovo anterior')}
                          onClick={() => P((matches.length + pos - 1) % matches.length)}
                        >
                          ‹
                        </button>
                        <button
                          className="hRound"
                          aria-label={tr('Próximo ovo')}
                          onClick={() => P((pos + 1) % matches.length)}
                        >
                          ›
                        </button>
                      </>
                    )}
                  </div>
                  <h2>{names[show]}</h2>
                  {tag(show)}
                  <p>
                    {tr('Incubação de')} {time(incubation(show))} · {batch.length} {tr('na reserva')}
                  </p>
                  <button className="hGold" onClick={select}>
                    {tr(
                      first.ready > now
                        ? 'Em formação · ' + time(first.ready - now)
                        : !free
                          ? 'Ver ninhos'
                          : target !== undefined
                            ? 'Incubar no ninho ' + (target + 1)
                            : 'Escolher ninho',
                    )}
                  </button>
                  {matches.length > 1 && (
                    <div className="hChoices">
                      {matches.map((k, j) => (
                        <button aria-label={names[k]} aria-pressed={k === show} onClick={() => P(j)} key={k}>
                          {art(egg(k), 42)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="hEmpty">
                  {art(stock.length ? 'act3' : 'cradle', 195)}
                  <h2>{tr(stock.length ? 'Nenhum ovo com esses filtros' : 'Sua reserva está vazia')}</h2>
                  {stock.length ? (
                    <button className="hGold" onClick={() => nav(1)}>
                      {tr('Limpar filtros')}
                    </button>
                  ) : (
                    <>
                      <p>
                        {tr(
                          s.eggs.length
                            ? 'Os ovos já estão nos ninhos.'
                            : 'Encontre um ovo no mercado ou cruze duas criaturas adultas.',
                        )}
                      </p>
                      <button className="hGold" onClick={s.eggs.length ? () => nav(0) : market}>
                        {tr(s.eggs.length ? 'Ver ninhos' : 'Mercado de Ovos')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
          {(tab === 2 || (!tower && !tab)) && (
            <section className="hRoom hExpansion">
              <div className="hBuild">
                {art('b1', 262)}
                {Array.from({ length: Math.min(3, tower?.level ?? 0) }, (_, j) => (
                  <div key={j}>{art(j === 2 ? 'cradle' : 'spire2', 80)}</div>
                ))}
              </div>
              <h2>
                {tr(
                  !tower
                    ? 'Construa uma incubadora'
                    : more
                      ? 'Ninho ' + (tower.level + 1)
                      : 'Santuário completo',
                )}
              </h2>
              {tower && (
                <div className="hPreview">
                  {nests.map((_, n) => (
                    <div key={n} className={n > tower.level ? 'hDim' : ''}>
                      {art('cradle', 86)}
                      {art(n < tower.level ? 'seal-1' : n === tower.level ? 'act1' : 'seal-0', 34)}
                    </div>
                  ))}
                </div>
              )}
              <p>
                {tr(
                  !tower
                    ? 'Escolha um local na ilha para o primeiro ninho.'
                    : more
                      ? 'Nível ' +
                        tower.level +
                        ' → ' +
                        (tower.level + 1) +
                        ' · Um novo ninho e ' +
                        (tower.level === 3 ? 'um altar de ouro.' : 'cristais no santuário.')
                      : 'Os quatro ninhos estão disponíveis.',
                )}
              </p>
              {!tower || more ? (
                <>
                  <button
                    className="hGold"
                    disabled={s.gold < gold}
                    onClick={async () => {
                      if (!tower) return pick(4)
                      if (await send({ op: 'upgrade', id: tower.id })) {
                        music.current?.play(3)
                        nav(0)
                      }
                    }}
                  >
                    {tr(tower ? 'Confirmar melhoria' : 'Posicionar')} {art('u0', 30)} {fmt(gold)}
                  </button>
                  {s.gold < gold && (
                    <p>
                      {tr('Faltam')} {fmt(gold - s.gold)} {tr('de ouro.')}
                    </p>
                  )}
                </>
              ) : (
                <button className="hGold" onClick={() => nav(0)}>
                  {tr('Ver ninhos')}
                </button>
              )}
              <small>
                {tr('Limite da ilha ·')} {s.eggs.length}/{hatchMax} {tr('ovos')}
              </small>
            </section>
          )}
          <div className="hNav" role="navigation" aria-label={tr('Áreas do santuário')}>
            <button onClick={() => open('Santuário da Origem')} aria-label={tr('Centro de Reprodução')}>
              {art('b2', 54)}
              <span>{tr('Cruzar')}</span>
            </button>
            {tabs.map((v, j) => (
              <button key={v} aria-label={tr(v)} aria-pressed={tab === j} onClick={() => nav(j)}>
                {art(['b1', 'act7', 'act1'][j], 54)}
                <span>{tr(j === 1 ? 'Reserva' : v)}</span>
                {j === 1 && stock.length > 0 && <b>{stock.length}</b>}
              </button>
            ))}
            <button aria-label={tr('Mercado de Ovos')} onClick={market}>
              {art('relics5', 54)}
              <span>{tr('Mercado')}</span>
            </button>
          </div>
        </div>
      )}
      {prompt && (
        <div className="hConfirm" role="alertdialog" aria-label={tr('Confirmar aceleração')}>
          {art(egg(prompt.species), 165)}
          <h2>{names[prompt.species]}</h2>
          <p>
            {tr(
              ready
                ? 'Esta etapa terminou.'
                : (prompt.end ? 'Concluir incubação' : 'Concluir formação') +
                    ' agora por ' +
                    speedCost +
                    ' gema?',
            )}
          </p>
          {!ready && (
            <button
              className="hGold"
              disabled={busy || s.gems < speedCost}
              onClick={async () => {
                if (await send({ op: 'speed', index: boost })) music.current?.play(1)
                ask(undefined)
              }}
            >
              {tr(s.gems < speedCost ? 'Gemas insuficientes' : 'Acelerar')} {art('u2', 30)} {speedCost}
            </button>
          )}
          <button className="hPlain" disabled={busy} onClick={() => ask(undefined)}>
            {tr(ready ? 'Continuar' : 'Cancelar')}
          </button>
        </div>
      )}
      {birth && !birth.skip && (
        <button className="hSkip" onClick={() => reveal({ ...birth, skip: true })}>
          {tr('Pular')}
        </button>
      )}
      {birth?.skip && baby && (
        <div className="hReveal">
          <div className="hWho">
            <h1>{tr(names[i])}</h1>
            {tag(i)}
            <strong>
              {tr('Filhote · Nível')} {baby.level}
            </strong>
          </div>
          <div className="hDetails" inert={busy}>
            <div className="hStats">
              {params(i, baby.level).map((v, j) => (
                <span key={j}>
                  {tr(['Vida', 'Ataque', 'Defesa', 'Velocidade', 'Crítico'][j])}
                  <b>
                    {v}
                    {tr(j === 4 ? '%' : '')}
                  </b>
                </span>
              ))}
            </div>
            <div className="hFuture">
              {art(sprite(i, 3), 43)}
              {art(sprite(i, 6), 54)}
              <span>
                {tr('Jovem e adulto')}
                <strong>{tr(skills[i].join(' · '))}</strong>
              </span>
            </div>
            {baby.home ? (
              <p>{tr('Seu filhote está no habitat.')}</p>
            ) : dest ? (
              <div className="hPlace">
                <select
                  aria-label={tr('Habitat compatível')}
                  value={dest.id}
                  onChange={(ev) => H(ev.target.value)}
                >
                  {homes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {tr(label(t))} {tr('· Lar')}{' '}
                      {s.buildings.filter((q) => q.kind < 3).findIndex((q) => q.id === t.id) + 1} ·{' '}
                      {s.animals.filter((a) => a.home === t.id).length}/{capacity(t)}
                    </option>
                  ))}
                </select>
                <button
                  className="hGold"
                  onClick={async () => {
                    if (await send({ op: 'relocate', id: baby.id, home: dest.id })) music.current?.play(1)
                  }}
                >
                  {tr('Colocar no habitat')}
                </button>
              </div>
            ) : (
              <>
                <p>{tr('Sem vaga compatível. Filhote salvo em Monstros.')}</p>
                <button className="hGold" onClick={() => pick(2, elements[i][0])}>
                  {tr('Construir habitat de')} {tr(el[elements[i][0]])} {art('u0', 24)}
                  {cost[2]}
                </button>
              </>
            )}
            <div className="hActions">
              <button onClick={() => reveal(undefined)}>
                {tr(baby.home ? 'Voltar aos ninhos' : 'Guardar na reserva')}
              </button>
              <button onClick={() => care(baby.id)}>{tr('Ver criatura')}</button>
            </div>
            <div className="hActions">
              <button onClick={() => open('Codex Mythica')}>{tr('Ver no Codex')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
