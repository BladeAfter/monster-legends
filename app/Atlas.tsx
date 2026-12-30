'use client'
import { tr } from '../game/i18n'
import { url as asset } from '../game/media'
import { useRef, useState, useEffect, type ReactNode } from 'react'
import { Realm, Actor, Tabs, type RealmProps } from './Realm'
import { art } from './Care'
import { sound } from '../game/care'
import { type Island, grid, sector, sectors, center } from '../game/island'
import {
  elements,
  names,
  rarities,
  tier,
  el,
  form,
  stage,
  sprite,
  skills,
  params,
  durations,
  secs,
  egg,
  market,
} from '../game/lore'
import {
  regions,
  discoveries,
  statistics,
  eggChance,
  resonance,
  lives,
  themes,
  milestones,
} from '../game/journey'
import { aliases } from '../game/market'
const islands = [
  'Ilha da Aurora',
  'Vale dos Ventos',
  'Vulcão de Ignaris',
  'Atlântida Celestial',
  'Reino Glacial',
  'Floresta Abissal',
  'Santuário Cósmico',
]
const anchors = [
  [50, 49],
  [23, 19],
  [78, 19],
  [15, 35],
  [87, 36],
  [19, 78],
  [78, 77],
]
function Pan({ bg, children }: { bg: string; children: ReactNode }) {
  const [eye, set] = useState({ x: 0, y: 0, z: 1 }),
    fingers = useRef(new Map<number, number[]>()),
    moved = useRef(false)
  const dist = () => {
    const [a, b] = Array.from(fingers.current.values())
    return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  function zoom(f: number, x = 0, y = 0) {
    set((v) => {
      const z = Math.max(1, Math.min(v.z * f, 3)),
        lim = (z - 1) * 200,
        clamp = (n: number) => Math.min(lim, Math.max(-lim, n))
      return { x: clamp(v.x + x), y: clamp(v.y + y), z }
    })
  }
  return (
    <div
      className="atlas"
      onWheel={(e) => zoom(Math.exp(-0.002 * e.deltaY))}
      onClickCapture={(e) => {
        if (moved.current && e.detail) {
          e.stopPropagation()
          moved.current = false
        }
      }}
      onPointerDown={(e) => {
        if (!fingers.current.size) moved.current = false
        fingers.current.set(e.pointerId, [e.clientX, e.clientY])
        ;(e.target as Element).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const t = fingers.current.get(e.pointerId)
        if (!t) return
        const dx = e.clientX - t[0],
          dy = e.clientY - t[1]
        if (!moved.current && Math.hypot(dx, dy) < 6) return
        moved.current = true
        const d = dist()
        fingers.current.set(e.pointerId, [e.clientX, e.clientY])
        zoom(d ? dist() / d : 1, dx, dy)
      }}
      onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
      onPointerUp={(e) => fingers.current.delete(e.pointerId)}
    >
      <div
        className="chart"
        style={{
          backgroundImage: 'url(' + asset(bg) + ')',
          transform: 'translate(' + eye.x + 'px,' + eye.y + 'px) scale(' + eye.z + ')',
        }}
      >
        {children}
        <div className="veilCloud" />
      </div>
      <div className="mapZoom">
        <button aria-label={tr('Ampliar mapa')} onClick={() => zoom(1.35)}>
          +
        </button>
        <button aria-label={tr('Afastar mapa')} onClick={() => zoom(0.74)}>
          −
        </button>
      </div>
    </div>
  )
}
export function Atlas(p: RealmProps & { travel?: boolean; expand: (n: number) => void; visit: () => void }) {
  const { s, send, open, busy, close, still, now, travel } = p,
    trip = travel ? s.trip : undefined
  const [sel, choose] = useState(trip ? trip.rate - 1 : -1),
    [actor, select] = useState(''),
    [prize, win] = useState<number[]>([]),
    [departure, start] = useState(false)
  const i = trip ? trip.rate - 1 : sel,
    r = regions[i],
    a = s.animals.find((t) => t.id === (trip?.id || actor)),
    progress = trip ? Math.min(1, Math.max(0, 1 - (trip.until - now) / (durations[i] * 60000))) : 0
  const data = travel ? regions.map((v) => v.name) : islands
  const free = grid(s).filter((c) => !c.state).length
  const bg = travel ? 'voyages' : 'archipelago'
  return (
    <Realm
      {...p}
      title={tr(travel ? 'Expedições' : 'Arquipélago')}
      bg={bg}
      back={close}
      right={
        <button className="medal" aria-label={tr('Academia')} onClick={() => open('Academia')}>
          {art('u8', 34)}
        </button>
      }
    >
      <Pan bg={bg}>
        {travel && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {regions.map((v, k) => (
              <path
                key={k}
                d={'M50 88 Q ' + (v.x - 10) + ' 67 ' + v.x + ' ' + v.y}
                pathLength={1}
                fill="none"
                stroke={i === k ? '#ffe67f' : '#fff9db'}
                strokeWidth={i === k ? 0.6 : 0.35}
                strokeDasharray="1 1"
              />
            ))}
            {trip && (
              <path
                d={'M50 88 Q ' + (r.x - 10) + ' 67 ' + r.x + ' ' + r.y}
                fill="none"
                stroke="#71ffcd"
                strokeWidth=".9"
                pathLength="1"
                strokeDasharray={progress + ' 1'}
              />
            )}
          </svg>
        )}
        {data.map((v, k) => {
          const [x, y] = travel ? [regions[k].x, regions[k].y] : anchors[k]
          return (
            <button
              key={k}
              className="marker"
              aria-pressed={i === k}
              style={{ left: x + '%', top: y + '%' }}
              onClick={() => {
                if (!trip) {
                  sound('magic')
                  choose(k)
                  select('')
                }
              }}
              disabled={!!trip && i !== k}
            >
              {art(travel ? ['r0', 'r8', 'r1', 'r5', 'r9'][k] : k ? 'act9' : 'b3', k === i ? 54 : 39)}
              <b>
                {tr(v)}
                <small>
                  {tr(travel ? (k ? durations[k] / 60 + ' h' : '30 min') : k ? 'Selada' : 'Meu reino')}
                </small>
              </b>
            </button>
          )
        })}
        {trip && a && (
          <div
            className={'traveler ' + (departure ? 'depart' : '')}
            style={
              {
                left: r.x + '%',
                top: r.y - 7 + '%',
                '--tx': 50 - r.x + '%',
                '--ty': 88 - r.y + '%',
              } as React.CSSProperties
            }
          >
            <Actor i={a.species} l={a.level} move still={still} />
          </div>
        )}
      </Pan>
      {i < 0 ? (
        <div className="legend">
          {tr(travel ? 'Escolha o destino da sua expedição' : 'Toque em uma ilha para explorar')}
          <div className="row">
            {!travel && (
              <button className="sealBtn" onClick={() => open('Expedições')}>
                {art('u6', 31)}
                {tr('Expedições')}
              </button>
            )}
            <button className="sealBtn bronze" onClick={() => open('Codex Mythica')}>
              {art('u8', 31)}Codex
            </button>
          </div>
        </div>
      ) : (
        <div className="drawer" key={i}>
          {!trip && (
            <button className="dismiss" aria-label={tr('Fechar destino')} onClick={() => choose(-1)}>
              {art('act12', 35)}
            </button>
          )}
          <h2>{tr(data[i])}</h2>
          {!travel ? (
            i ? (
              <p>{tr('Território selado · Ainda indisponível')}</p>
            ) : (
              <>
                <small>
                  {s.buildings.filter((t) => t.kind !== 10).length} {tr('construções ·')} {s.animals.length}{' '}
                  {tr('criaturas ·')} {free} {tr('células livres')}
                </small>
                <div className="row">
                  <button className="sealBtn bronze" onClick={p.visit}>
                    {tr('Ver minha vila')}
                  </button>
                  <button className="sealBtn" onClick={() => p.expand(-1)}>
                    {art('u5', 34)}
                    {tr('Expandir')}
                  </button>
                </div>
              </>
            )
          ) : (
            <>
              <div className="row">
                {art('act9', 24)}
                {tr(i ? durations[i] / 60 + ' h' : '30 min')}
                {art('u0', 25)}
                {140 * (i + 1)}
                {art('u1', 24)}
                {85 * (i + 1)}
                {art('j2', 22)}
                {i + 1}
              </div>
              {trip ? (
                <>
                  <h3>
                    {a?.nickname || names[a!.species]} · {Math.floor(progress * 100)}%
                  </h3>
                  <progress max={1} value={progress} />
                  <p>{tr(progress === 1 ? 'De volta ao reino!' : r.story[Math.floor(3 * progress)])}</p>
                  <button
                    className="sealBtn"
                    disabled={busy || progress < 1}
                    onClick={async () => {
                      const n = await send({ op: 'return' })
                      if (n) {
                        win([
                          n.gold - s.gold,
                          n.food - s.food,
                          n.essence - s.essence,
                          n.eggs.length > s.eggs.length ? r.egg : -1,
                        ])
                        sound('loot')
                        choose(-1)
                      }
                    }}
                  >
                    {art('act10', 34)}
                    {tr(
                      progress === 1
                        ? 'Abrir tesouro'
                        : new Date(Math.max(0, trip.until - now)).toISOString().slice(11, 19),
                    )}
                  </button>
                </>
              ) : (
                <>
                  <div className="scrollStrip expeditionTeam">
                    {s.animals.map((t) => (
                      <button
                        disabled={!t.home}
                        key={t.id}
                        aria-pressed={actor === t.id}
                        onClick={() => select(t.id)}
                      >
                        <Actor i={t.species} l={t.level} still={still} />
                        <b>{t.nickname || names[t.species]}</b>
                        <small>{tr(!t.home ? 'Sem habitat' : form(t.level) + ' · Nv. ' + t.level)}</small>
                        <small>
                          {tr(el[elements[t.species][0]])} · {tr(rarities[tier[t.species]])}
                        </small>
                        <small>{tr(resonance(t.species, i) ? 'Afinidade alta' : 'Afinidade neutra')}</small>
                      </button>
                    ))}
                  </div>
                  <small>
                    {tr('Fora da arena e do santuário até a coleta.')} {+(eggChance[i] * 100).toFixed(1)}
                    {tr('% de chance de ovo se houver espaço.')}
                  </small>
                  <button
                    className="sealBtn"
                    disabled={!a || busy}
                    onClick={async () => {
                      if (await send({ op: 'trip', id: a?.id, index: i })) {
                        start(true)
                        sound('magic')
                      }
                    }}
                  >
                    {art('u6', 32)}
                    {tr('Iniciar expedição')}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
      {prize.length > 0 && (
        <button className="treasure" onClick={() => win([])}>
          {art('coins3', 173)}
          <h2>{tr('Tesouro da expedição')}</h2>
          <div className="row">
            {prize.map((v, k) =>
              k === 3 && v < 0 ? null : (
                <div key={k}>
                  {art(['u0', 'u1', 'j2', egg(v)][k], 55)}
                  {tr(k < 3 ? '+' + v : 'Ovo')}
                </div>
              ),
            )}
          </div>
          {tr('Continuar')}
        </button>
      )}
    </Realm>
  )
}
export function Codex(p: RealmProps & { first?: number }) {
  const { s, send, busy, still, open, close } = p,
    [tab, set] = useState(0),
    [e, element] = useState(-1),
    [r, rare] = useState(-1),
    [status, show] = useState(0),
    [age, filter] = useState(-1),
    [id, page] = useState(p.first ?? 0),
    [j, formAt] = useState(0),
    [gain, give] = useState(0)
  const seen = discoveries(s),
    growth = names.map((_, i) =>
      Math.max(-1, ...s.animals.filter((t) => t.species === i).map((t) => stage(t.level))),
    )
  const list = names.flatMap((_, i) =>
    (e < 0 || (e === 12 ? elements[i].length > 1 : elements[i].includes(e))) &&
    (r < 0 || r === tier[i]) &&
    (!status || seen.includes(i) === (status === 1)) &&
    (age < 0 || growth[i] >= age)
      ? [i]
      : [],
  )
  const i = list.includes(id) ? id : list[0],
    known = seen.includes(i),
    lv = [1, 3, 6][j],
    total = Math.round((100 * seen.length) / names.length)
  function turn(d: number) {
    if (list.length) {
      page(list[(list.indexOf(i) + d + list.length) % list.length])
      formAt(0)
      sound('magic')
    }
  }
  const pct = (v: number[]) => v.filter((n) => seen.includes(n)).length + ' / ' + v.length
  return (
    <Realm
      {...p}
      title={tr('Codex Mythica')}
      bg="library"
      back={close}
      right={
        <button className="medal" aria-label={tr('Abrir academia')} onClick={() => open('Academia')}>
          {art('act3', 30)}
        </button>
      }
    >
      <div className="realmScroll codex" key={tab}>
        {tab === 0 && p.first === i && i !== undefined && (
          <div className="ribbon">
            {art('act14', 28)}
            {tr('Nova espécie descoberta')}
          </div>
        )}
        {tab === 0 && (
          <>
            <div className="scrollStrip runes">
              {['Todas', ...el, 'Híbridas'].map((v, k) => (
                <button key={v} aria-pressed={e === k - 1} onClick={() => element(k - 1)}>
                  {art(k === 0 ? 'u8' : k === 13 ? 'j2' : 'r' + (k - 1), 39)}
                  {tr(v)}
                </button>
              ))}
            </div>
            <div className="row filters">
              <button onClick={() => rare(((r + 2) % 8) - 1)}>{tr(rarities[r] || 'Raridade')}</button>
              <button onClick={() => filter(((age + 2) % 4) - 1)}>
                {tr(age < 0 ? 'Evolução' : form([1, 3, 6][age]))}
              </button>
              <button onClick={() => show((status + 1) % 3)}>
                {tr(['Todas', 'Descobertas', 'Seladas'][status])}
              </button>
            </div>
            {i === undefined ? (
              <p>{tr('Nenhuma página corresponde aos filtros.')}</p>
            ) : (
              <div className="folio" key={i}>
                <div className="row">
                  <button aria-label={tr('Anterior')} onClick={() => turn(-1)}>
                    {art('act13', 42)}
                  </button>
                  <div>
                    <small>
                      {list.indexOf(i) + 1} {tr('de')} {list.length} ·{' '}
                      {tr(known ? rarities[tier[i]] : 'Selo ancestral')}
                    </small>
                    <h2>{tr(known ? names[i] : 'Espécie desconhecida')}</h2>
                  </div>
                  <button aria-label={tr('Próxima')} onClick={() => turn(1)}>
                    {art('act15', 42)}
                  </button>
                </div>
                <div key={j} className={'specimen ' + (known ? '' : 'secret')}>
                  {known ? <Actor i={i} l={lv} still={still} /> : art(sprite(i, 6), 196)}
                </div>
                <div className="vellum">
                  {known ? (
                    <>
                      <b>
                        {tr(familyName(i))} · {tr(elements[i].map((e) => el[e]).join(' / '))}
                      </b>
                      <div className="row forms">
                        {[1, 3, 6].map((l, k) => (
                          <button key={k} aria-pressed={k === j} onClick={() => formAt(k)}>
                            {art(sprite(i, l), 49)}
                            <small>
                              {tr(form(l))}
                              {tr(growth[i] >= k ? ' ✓' : ' · Prévia')}
                            </small>
                          </button>
                        ))}
                      </div>
                      <p>{tr(lives[i])}</p>
                      <b>{tr(skills[i].join(' · '))}</b>
                      <div className="row">
                        {params(i, lv).map((v, k) => (
                          <span key={k} title={tr(['Vida', 'Ataque', 'Defesa', 'Velocidade', 'Crítico'][k])}>
                            {art('k' + k, 22)}
                            {v}
                            {tr(k === 4 ? '%' : '')}
                          </span>
                        ))}
                      </div>
                      <small>
                        {tr('Mercado ·')} {market[i]} {tr('ouro · Cruzamento')}
                        {s.genes
                          .filter((z) => z.endsWith('=' + i))
                          .map(
                            (g) =>
                              ' · ' +
                              g
                                .split('=')[0]
                                .split('+')
                                .map((v) => names[+v])
                                .join(' + '),
                          )}
                      </small>
                      {regions
                        .filter((v) => v.egg === i)
                        .map((v) => (
                          <small key={v.name}>
                            {tr('Expedição ·')} {tr(v.name)}
                          </small>
                        ))}
                    </>
                  ) : (
                    <>
                      {art('j2', 54)}
                      <h3>
                        {tr('Um vestígio de')} {tr(el[elements[i][0]])}
                      </h3>
                      <p>
                        {tr(
                          regions.find((v) => v.egg === i)?.name ||
                            'Procure um ovo desse elemento ou cruze duas espécies adultas.',
                        )}
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
            <div className="scrollStrip mini">
              {list.map((n) => (
                <button
                  key={n}
                  aria-label={tr(seen.includes(n) ? names[n] : 'Selada ' + (n + 1))}
                  className={seen.includes(n) ? '' : 'secret'}
                  onClick={() => {
                    page(n)
                    formAt(0)
                  }}
                >
                  {art(sprite(n, 1), 56)}
                </button>
              ))}
            </div>
          </>
        )}
        {tab === 1 && (
          <>
            <button
              className="sigil"
              style={{ background: 'conic-gradient(#ffc656 ' + total + '%,#443052 0)' }}
            >
              {art('u8', 105)}
              <strong>{total}%</strong>
            </button>
            <h2>
              {seen.length} {tr('de')} {names.length} {tr('espécies')}
            </h2>
            <p>
              {names.length - seen.length} {tr('seladas ·')} {growth.reduce((a, b) => a + b + 1, 0)}{' '}
              {tr('formas registradas')}
            </p>
            <div className="scrollStrip honors">
              {milestones.map(([n, g], k) => (
                <button
                  key={k}
                  disabled={busy || seen.length < n || s.claims.includes(k)}
                  onClick={async () => {
                    if (await send({ op: 'prize', index: k })) {
                      give(g)
                      sound('loot')
                    }
                  }}
                >
                  {art('coins' + (k + 1), 85)}
                  {n} {tr('espécies')}
                  <small>
                    {tr(s.claims.includes(k) ? 'Resgatado' : seen.length >= n ? 'Resgatar' : 'Selado')} · {g}
                  </small>
                </button>
              ))}
            </div>
            <div className="scrollStrip honors">
              {rarities.map((v, k) => (
                <div key={k}>
                  {art('r' + (k + 2), 40)}
                  <small>{tr(v)}</small>
                  {pct(tier.flatMap((t, i) => (t === k ? [i] : [])))}
                </div>
              ))}
            </div>
          </>
        )}
        {tab === 2 && (
          <>
            {[...themes, ...el.map((v, i) => [v, i] as const)].map(([title, k]) => {
              const ids = elements.flatMap((a, n) => (a.includes(k) ? [n] : []))
              return (
                <div className="thematic" key={title}>
                  <b>
                    {art('r' + k, 42)}
                    {tr(title)} · {tr(pct(ids))}
                  </b>
                  <div className="row">
                    {ids.map((n) => (
                      <button
                        key={n}
                        className={seen.includes(n) ? '' : 'secret'}
                        onClick={() => {
                          element(-1)
                          rare(-1)
                          filter(-1)
                          show(0)
                          page(n)
                          formAt(0)
                          set(0)
                        }}
                      >
                        {art(sprite(n, 1), 52)}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>
      <Tabs
        n={tab}
        set={set}
        list={[
          ['Grimório', 'u8'],
          ['Marcos', 'act10'],
          ['Coleções', 'j2'],
        ]}
      />
      {gain > 0 && (
        <button className="treasure" onClick={() => give(0)}>
          {art('coins3', 188)}
          <h2>
            +{gain} {tr('ouro')}
          </h2>
          {tr('Continuar')}
        </button>
      )}
    </Realm>
  )
}
import { family } from '../game/lore'
function familyName(i: number) {
  return (aliases[i] ? aliases[i] + ' · ' : '') + family[i]
}
