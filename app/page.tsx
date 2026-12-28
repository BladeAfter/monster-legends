'use client'
import { useState, useRef, useLayoutEffect, useEffect } from 'react'
import { Plus, Minus, Scan, Focus, X, Camera, Settings2, Eye } from 'lucide-react'
import {
  grid,
  center,
  sector,
  sectors,
  key,
  size,
  types,
  tileArt,
  label,
  suggest,
  village,
  next,
  reject,
  roads,
  reasons,
  upgradeCost,
  limit,
  cost,
  type Piece,
  type Island,
  type Building,
} from '../game/island'
import { names, el, elements, guide, sprite } from '../game/lore'
import { img, sound } from '../game/care'
import { loadIsland } from '../game/painting'
import { BuildingDock, Amount } from './BuildingDock'
import { Scene, type Draft, type Hit } from '../game/scene'
import { type Action } from '../game/commands'
import { Care, art } from './Care'
import { Hatchery } from './Hatchery'
import { Market } from './Market'
import { packs } from '../game/market'
import { League } from './League'
import { Adventure, Arena } from './Adventure'
import { headers } from './boot'
const fmt = (n: number) => n.toLocaleString('pt-BR')
const price = (n: number) => (
  <span className="price">
    {art('u0', 23)}
    {fmt(n)}
  </span>
)
const coord = (p: Piece) => '(' + p.x + ', ' + p.y + ')'
const menus = ['Construir', 'Arquipélago', 'Monstros', 'Ajuda', 'Construções', 'Plano da vila']
export default function Page() {
  const [s, S] = useState<Island | null>(null),
    [slot, slotTo] = useState('aurora'),
    [loading, L] = useState('Abrindo a ilha…')
  const [catalog, prices] = useState(packs)
  const [view, V] = useState(''),
    [sel, B] = useState(''),
    [petId, P] = useState(''),
    [tile, C] = useState(-1),
    [draft, D] = useState<Draft>()
  const [busy, Q] = useState(false),
    [still, U] = useState(false),
    [clean, H] = useState(false),
    [debug, Z] = useState(false),
    [msg, Y] = useState('')
  const [cat, K] = useState(0),
    [kind, G] = useState(2),
    [, tick] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null),
    stocks = useRef<HTMLDivElement>(null),
    engine = useRef<Scene | null>(null),
    lock = useRef(false),
    clock = useRef(0),
    timer = useRef(0)
  const close = () => {
    V('')
    B('')
    P('')
    C(-1)
    D(undefined)
  }
  const open = (v: string) => {
    close()
    V(v)
  }
  const toast = (t: string) => {
    Y(t)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => Y(''), 2800)
  }
  const hit = useRef<(a: Hit) => void>(() => {})
  const model = () => ({
    s: s!,
    draft,
    focus: sel,
    still,
    clean,
    off: !!(
      petId ||
      view === 'Mapa' ||
      ['Incubadora', 'Mercado de Ovos', 'Mercado', 'Arena PvP'].includes(view) ||
      s?.fight
    ),
    clock: clock.current + performance.now() - Date.now(),
    hit: (h: Hit) => hit.current(h),
    move: (pos: { x: number; y: number }) => D((d) => (d ? { ...d, piece: { ...d.piece, ...pos } } : d)),
  })
  useEffect(() => {
    img('isle')
    img('sky')
    const url = new URL(location.href)
    if (slot !== 'vale' && url.searchParams.get('ilha') === 'vale') {
      slotTo('vale')
      return
    }
    const c = new AbortController()
    L('Abrindo a ilha…')
    headers()
      .then((h) => fetch('/api/island?id=' + slot, { headers: h, signal: c.signal, cache: 'no-store' }))
      .then(async (r) => {
        const a = (await r.json()) as { clock: number; state: Island; catalog?: typeof packs; error?: string }
        if (!a.state) throw Error(a.error || 'Ilha indisponível.')
        const offset = a.clock - performance.now()
        await loadIsland(a.state)
        if (!c.signal.aborted) {
          clock.current = offset
          S(a.state)
          if (a.catalog) prices(a.catalog)
          if (!a.state.fight) {
            if (url.searchParams.has('incubadora')) V('Incubadora')
            else if (url.searchParams.has('mercado')) V('Mercado')
            else if (url.searchParams.has('arena')) V('Arena PvP')
          }
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) L(e.message)
      })
    return () => c.abort()
  }, [slot])
  useEffect(() => {
    const h = setInterval(() => tick(performance.now()), 500)
    const controller = new AbortController()
    const resume = async () => {
      if (document.hidden || lock.current) return
      try {
        const r = await fetch('/api/island?id=' + slot, {
          headers: await headers(),
          signal: controller.signal,
          cache: 'no-store',
        })
        const a = (await r.json()) as { clock: number }
        if (r.ok && !controller.signal.aborted && !lock.current && Number.isFinite(a.clock))
          clock.current = a.clock - performance.now()
      } catch {}
    }
    document.addEventListener('visibilitychange', resume)
    const key = (e: KeyboardEvent) => {
      if (process.env.NODE_ENV === 'development' && e.shiftKey && e.code === 'KeyD') Z((v) => !v)
    }
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(h)
      controller.abort()
      document.removeEventListener('visibilitychange', resume)
      clearTimeout(timer.current)
      window.removeEventListener('keydown', key)
    }
  }, [slot])
  const loaded = !!s
  useLayoutEffect(() => {
    if (!s || !canvas.current) return
    const o = new Scene(canvas.current, model())
    engine.current = o
    return () => {
      o.dispose()
      engine.current = null
    }
  }, [loaded, slot])
  useLayoutEffect(() => {
    if (engine.current && s) engine.current.d = model()
  })
  if (!s)
    return (
      <main className="loading">
        {art('b1', 123)}
        <h2>Mythic Origins</h2>
        {loading}
        {!loading.includes('…') && (
          <button className="cta" onClick={() => location.reload()}>
            Tentar novamente
          </button>
        )}
      </main>
    )
  const state = s,
    mask = grid(s),
    count = s.buildings.filter((b) => b.kind < 3).length,
    occupied = mask.filter((c) => c.state === 1).length,
    free = mask.filter((c) => !c.state).length
  const b = s.buildings.find((t) => t.id === sel),
    pet = s.animals.find((a) => a.id === petId)
  const now = performance.now() + clock.current,
    step = s.paused ? -1 : s.guide,
    err = draft ? reject(s, draft.piece, draft.id) : 0,
    side = tile >= 0 ? sector(mask[tile].x, mask[tile].y) : -1
  const title = slot === 'vale' ? 'Vale dos Ventos' : 'Ilha da Aurora'
  async function send(action: Action) {
    if (lock.current) return null
    lock.current = true
    Q(true)
    try {
      const r = await fetch('/api/island?id=' + slot, {
        method: 'POST',
        headers: { ...(await headers()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, version: state.version, key: crypto.randomUUID() }),
      })
      const a = (await r.json()) as { state?: Island; catalog?: typeof packs; error?: string; clock: number }
      if (a.catalog) prices(a.catalog)
      if (a.state) {
        clock.current = a.clock - performance.now()
        S(a.state)
      }
      if (a.error) {
        toast(a.error)
        return null
      }
      return a.state ?? null
    } catch {
      toast('Sem conexão. Reabra a ilha antes de repetir.')
      return null
    } finally {
      Q(false)
      lock.current = false
    }
  }
  function care(id: string) {
    close()
    P(id)
    if (step === 1) void send({ op: 'guide', index: 1 })
  }
  async function produce(t: Building, op: 'collect' | 'upgrade') {
    sound()
    const n = await send({ op: t.kind === 13 ? 'warehouse' : op, id: t.id })
    if (!n) return false
    const food = t.kind === 3 && op === 'collect'
    const amount = food ? n.food - state.food : n.gold - state.gold + (op === 'upgrade' ? upgradeCost(t) : 0)
    const target = stocks.current?.querySelectorAll('img')[food ? 1 : 0]
    if (amount > 0) {
      sound('loot')
      if (target) engine.current?.reward(t, amount, target)
    } else if (op === 'upgrade') sound('magic')
    return true
  }
  const collect = (t: Building) => produce(t, 'collect')
  hit.current = (h) => {
    if (view || pet || lock.current || clean || draft || state.fight) return
    if (h.pan) {
      if (step === 0) void send({ op: 'guide', index: 0 })
      return
    }
    if (h.pet) return care(h.pet)
    const t = state.buildings.find((t) => t.id === h.id)
    if (h.collect && t) return void collect(t)
    close()
    if (t) {
      B(t.id)
      if (t.kind === 4) V('Incubadora')
    } else if (h.pos) {
      const k = key(h.pos.x, h.pos.y)
      if ([2, 3].includes(mask[k].state)) C(k)
    }
  }
  function stage(d: Draft) {
    close()
    D(d)
    const o = engine.current!
    o.focus(center(d.piece), Math.max(o.normal(), Math.min(2.1, o.w / 328)))
  }
  function pick(kind: number, element?: number) {
    const p = village.find(
      (v) =>
        v.kind === kind && v.element === element && !state.buildings.some((b) => b.x === v.x && b.y === v.y),
    ) ?? { kind, x: 18, y: 18, element }
    stage({
      piece: suggest(state, p),
      returnTo:
        (view === 'Santuário da Origem' && kind === 5) || (view === 'Incubadora' && kind === 4)
          ? view
          : view === 'Incubadora'
            ? 'Incubadora'
            : undefined,
    })
  }
  function plan(a: Island) {
    const p = next(a)
    if (p) stage({ piece: suggest(a, p), plan: true })
    else open('Plano da vila')
  }
  async function confirm() {
    if (!draft || err) return
    const n = await send({ op: draft.id ? 'move' : 'build', piece: draft.piece, id: draft.id })
    if (!n) return
    if (draft.plan) plan(n)
    else {
      close()
      engine.current?.focus(center(draft.piece))
      if (draft.returnTo) V(draft.returnTo)
      else toast(label(draft.piece) + ' na ilha.')
    }
  }
  function change(id: string) {
    if (busy) return
    close()
    if (slot === id) {
      engine.current?.focus()
      return
    }
    const u = new URL(location.href)
    for (const key of ['mercado', 'incubadora', 'arena']) u.searchParams.delete(key)
    u.searchParams.set('ilha', id)
    history.replaceState(null, '', u)
    S(null)
    slotTo(id)
  }
  const remaining = roads(s).length
  return (
    <main>
      <canvas ref={canvas} aria-label={'Território de ' + title + '. Arraste para explorar.'} />
      {clean ? (
        <button aria-label="Voltar ao jogo" className="orb leave" onClick={() => H(false)}>
          <Eye />
        </button>
      ) : (
        <div className={b ? 'hud choosing' : 'hud'} inert={!!(pet || s.fight || view)}>
          <header>
            <button className="player" aria-label="Escolher ilha" onClick={() => open('Arquipélago')}>
              <span>
                {art('m0-0', 57)}
                <b>{s.level}</b>
              </span>
              <strong>
                {title}
                <i>
                  <b style={{ width: s.xp + '%' }} />
                </i>
              </strong>
            </button>
            <div className="stocks" ref={stocks}>
              {[s.gold, s.food, s.gems, s.essence].map((n, i) => (
                <div key={i} aria-label={['Ouro', 'Alimentos', 'Cristais Astrais', 'Essência'][i]}>
                  {art(['u0', 'u1', 'u2', 'j2'][i], 40)}
                  <Amount value={n} still={still} />
                </div>
              ))}
            </div>
            <button className="orb" aria-label="Ajuda e opções" onClick={() => open('Ajuda')}>
              <Settings2 />
            </button>
          </header>
          <div className="tools">
            {[
              <Plus key="p" />,
              <Minus key="m" />,
              <Focus key="f" />,
              <Scan key="s" />,
              <Camera key="c" />,
            ].map((icon, i) =>
              i === 4 && draft ? null : (
                <button
                  key={i}
                  className="orb"
                  aria-label={['Aproximar', 'Afastar', 'Centralizar', 'Visão geral', 'Ver sem comandos'][i]}
                  onClick={() => {
                    const o = engine.current!
                    if (i < 2) o.zoom(i ? 0.81 : 1.24)
                    else if (i === 2) o.focus()
                    else {
                      o.overview()
                      if (i === 4) {
                        close()
                        H(true)
                      }
                    }
                  }}
                >
                  {icon}
                </button>
              ),
            )}
          </div>
          {!draft && !b && tile < 0 && (
            <>
              <div className="side">
                <button onClick={() => open('Construções')}>
                  {art('b3', 63)}
                  <span>{count} habitats</span>
                </button>
                <button onClick={() => open('Plano da vila')}>
                  {art('u5', 63)}
                  <span>Plano da vila</span>
                </button>
                <button onClick={() => open('Arena PvP')}>
                  {art('league2', 60)}
                  <span>Arena PvP</span>
                </button>
              </div>
              {guide[step] && (
                <div className="mentor">
                  {art('j3', 53)}
                  <span>
                    <small>Lira · {step + 1}/10</small>
                    {guide[step]}
                  </span>
                  <button onClick={() => send({ op: 'pause' })}>Pular</button>
                </div>
              )}
              <nav>
                {['Construir', 'Monstros', 'Batalhas', 'Explorar', 'Mercado'].map((v, i) => (
                  <button
                    className={
                      ((step === 1 || step === 5) && i === 1) || (step === 2 && i === 0) ? 'lit' : ''
                    }
                    key={v}
                    onClick={() => open(i === 2 ? 'Mapa' : v)}
                  >
                    {art(['u4', 'u8', 'j0', 'u6', 'j1'][i], i === 2 ? 68 : 53)}
                    {v}
                  </button>
                ))}
              </nav>
            </>
          )}
          {draft && (
            <section className="tray">
              <div role="status" className={'warning ' + (err ? 'bad' : '')}>
                {reasons[err]}
              </div>
              <strong>
                {label(draft.piece)}
                {draft.plan && <small>Plano da vila</small>}
              </strong>
              <div className="arrows">
                {[
                  [0, -1],
                  [-1, 0],
                  [1, 0],
                  [0, 1],
                ].map(([x, y], i) => (
                  <button
                    aria-label={['Cima', 'Esquerda', 'Direita', 'Baixo'][i]}
                    key={i}
                    onClick={() =>
                      D({ ...draft, piece: { ...draft.piece, x: draft.piece.x + x, y: draft.piece.y + y } })
                    }
                  >
                    {art(i === 1 ? 'act13' : 'act15', 30)}
                  </button>
                ))}
              </div>
              <button aria-label="Cancelar" onClick={close}>
                <X />
              </button>
              <button className="cta" aria-label="Confirmar" disabled={!!err || busy} onClick={confirm}>
                {art('act14', 26)}
                Confirmar {!draft.id && price(cost[draft.piece.kind])}
              </button>
            </section>
          )}
          <BuildingDock
            {...{ s, b, engine, still, now, close, care, busy, collect }}
            open={V}
            move={(t) => stage({ piece: t, id: t.id })}
            upgrade={(t) => produce(t, 'upgrade')}
          />
          {tile >= 0 && (
            <section className="tray">
              <button
                className="cta"
                onClick={async () => {
                  const rock = mask[tile].state === 2
                  if (await send({ op: rock ? 'clear' : 'unlock', index: rock ? tile : side })) close()
                }}
              >
                {mask[tile].state === 2 ? 'Remover rocha' : 'Liberar ' + sectors[side]}{' '}
                {price(mask[tile].state === 2 ? 15 : 120)}
              </button>
              <button onClick={close}>{art('act12', 32)}</button>
            </section>
          )}
        </div>
      )}
      {menus.includes(view) && (
        <div
          className="veil"
          onClick={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <section className="sheet" role="dialog" aria-label={view}>
            <div className="head">
              <h1>{view}</h1>
              <button aria-label="Fechar" onClick={close}>
                <X />
              </button>
            </div>
            <div className="body">
              {view === 'Construir' && (
                <>
                  <div className="tabs">
                    {['Habitats', 'Edifícios', 'Jardins'].map((v, i) => (
                      <button key={i} aria-pressed={cat === i} onClick={() => K(i)}>
                        {v}
                      </button>
                    ))}
                  </div>
                  {!cat && (
                    <div className="tabs sizes">
                      {[0, 1, 2].map((i) => (
                        <button key={i} aria-pressed={kind === i} onClick={() => G(i)}>
                          {types[i].split(' ')[1]}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="inventory">
                    {(!cat
                      ? el.map((_, element) => ({ kind, element }))
                      : (cat === 1 ? [3, 4, 5, 6, 7] : [8, 9, 10, 11, 12]).map((kind) => ({
                          kind,
                          element: undefined,
                        }))
                    ).map(({ kind: k, element: e }, i) => (
                      <button key={i} className="slot" onClick={() => pick(k, e)}>
                        {art(tileArt({ x: 0, y: 0, kind: k, element: e }), 98)}
                        <strong>{e === undefined ? types[k] : el[e]}</strong>
                        {price(cost[k])}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {view === 'Monstros' && (
                <>
                  <div className="tabs">
                    <button onClick={() => V('Codex Mythica')}>Codex Mythica</button>
                    <button onClick={() => V('Santuário da Origem')}>Cruzar</button>
                    <button onClick={() => V('Incubadora')}>Ovos · {s.eggs.length}</button>
                  </div>
                  <div className="inventory">
                    {s.animals
                      .slice()
                      .sort((a, b) => +!!b.favorite - +!!a.favorite)
                      .map((a) => (
                        <button className="slot" key={a.id} onClick={() => care(a.id)}>
                          {art(sprite(a.species, a.level), 105)}
                          <strong>
                            {a.nickname || names[a.species]} · Nv. {a.level}
                          </strong>
                          <small>
                            {el[elements[a.species][0]]} · {a.home ? 'Alojado' : 'Reserva'}
                          </small>
                        </button>
                      ))}
                  </div>
                </>
              )}
              {view === 'Arquipélago' && (
                <>
                  <button className="record" onClick={() => change('aurora')}>
                    {art('b6', 62)}Ilha da Aurora <small>Inicial</small>
                  </button>
                  <button className="record" onClick={() => change('vale')}>
                    {art('e1', 62)}Vale dos Ventos <small>Vila de teste</small>
                  </button>
                  <h3>Expansões de {title}</h3>
                  {sectors.map((v, i) => (
                    <button
                      key={v}
                      disabled={s.unlocked.includes(i) || busy}
                      className="record"
                      onClick={() => send({ op: 'unlock', index: i })}
                    >
                      {v}
                      {s.unlocked.includes(i) ? 'Desbloqueado' : price(120)}
                    </button>
                  ))}
                  <p>
                    Desbloqueie os quatro setores para ampliar seu território. O Vale dos Ventos é uma área de
                    teste com recursos e criaturas separados da sua ilha.
                  </p>
                </>
              )}
              {view === 'Construções' && (
                <>
                  <p>
                    {count} habitats · {s.animals.length} criaturas
                  </p>
                  {s.buildings
                    .filter((t) => t.kind !== 10)
                    .map((t) => (
                      <button
                        key={t.id}
                        className="record"
                        onClick={() => {
                          close()
                          B(t.id)
                        }}
                      >
                        {art(tileArt(t), 46)}
                        <strong>{label(t)}</strong>
                        <small>Nv. {t.level}</small>
                      </button>
                    ))}
                  Caminhos · {s.buildings.filter((t) => t.kind === 10).length}
                </>
              )}
              {view === 'Plano da vila' && (
                <>
                  <p>
                    Confirme uma construção por vez. O plano sugere posições livres que você pode ajustar.
                  </p>
                  {[[2], [3], [4], [5], [6, 7], [8, 9]].map((list, i) => (
                    <div className="record" key={i}>
                      {
                        [
                          'Habitats grandes',
                          'Fazendas',
                          'Incubadora',
                          'Santuário',
                          'Castelo e portal',
                          'Jardins e lanternas',
                        ][i]
                      }
                      <b>
                        {s.buildings.filter((t) => list.includes(t.kind)).length} / {[8, 4, 1, 1, 2, 20][i]}
                      </b>
                    </div>
                  ))}
                  {next(s) ? (
                    <button className="cta full" onClick={() => plan(s)}>
                      Próxima construção · {label(next(s)!)}
                    </button>
                  ) : remaining ? (
                    <button
                      className="cta full"
                      onClick={async () => {
                        if (await send({ op: 'roads' })) {
                          close()
                          engine.current?.overview()
                        }
                      }}
                    >
                      Construir {remaining} caminhos {price(remaining)}
                    </button>
                  ) : (
                    <button
                      className="cta full"
                      onClick={() => {
                        close()
                        engine.current?.overview()
                      }}
                    >
                      Ver a vila
                    </button>
                  )}
                </>
              )}
              {view === 'Ajuda' && (
                <>
                  <p>
                    Arraste o cenário e use a pinça para aproximar. Toque numa criatura para cuidar dela e nas
                    moedas para recolher ouro.
                  </p>
                  <p>
                    Abra Construir e escolha um edifício. Arraste a base ou toque no destino e confirme. O
                    Plano da vila sugere uma disposição com oito habitats.
                  </p>
                  <p>
                    As fazendas produzem alimentos. No nível 6 os adultos podem cruzar no santuário. A
                    incubadora guarda os ovos até nascerem.
                  </p>
                  <button className="plain full" onClick={() => U(!still)}>
                    {still ? 'Ativar movimento' : 'Reduzir movimento'}
                  </button>
                  <button
                    className="plain full"
                    onClick={async () => {
                      await send({ op: 'pause' })
                      close()
                    }}
                  >
                    {s.paused ? 'Retomar treinamento' : 'Pular treinamento'}
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {view === 'Incubadora' && !s.fight && (
        <Hatchery {...{ s, b, now, busy, still, send, open, care, pick }} close={() => V('')} />
      )}
      {view === 'Arena PvP' && !s.fight && <League {...{ s, slot, now, busy, send, open, close }} />}
      {['Mercado', 'Mercado de Ovos'].includes(view) && !s.fight && (
        <Market
          eggs={view === 'Mercado de Ovos'}
          {...{ s, now, catalog, busy, still, close, open, send, pick }}
        />
      )}
      {view &&
        !menus.includes(view) &&
        !['Mercado', 'Mercado de Ovos', 'Incubadora', 'Arena PvP'].includes(view) &&
        !s.fight && <Adventure {...{ s, view, open, close, care, pick, send, now, busy, b }} />}
      {pet && <Care key={pet.id} p={pet} swap={P} {...{ s, send, busy, close }} />}
      {s.fight && (
        <Arena
          f={s.fight}
          {...{ send, busy, now }}
          close={() => (s.fight?.match ? open('Arena PvP') : close())}
        />
      )}
      {process.env.NODE_ENV === 'development' && debug && (
        <aside>
          Núcleo 40 × 40 · Com setores 60 × 60
          <br />
          Total {mask.length} · Interior 1.600
          <br />
          Livres {free} · Ocupadas {occupied} · Bloqueadas {mask.length - free - occupied}
          <br />
          Habitats {count}/{limit} · Rev. {s.version}
          <br />
          {draft ? coord(draft.piece) + ' ' + reasons[err] : b ? coord(b) : 'Sem seleção'}
          {types.map((n, i) => (
            <div key={i}>
              {n} {size[i]} × {size[i]}
            </div>
          ))}
        </aside>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </main>
  )
}
