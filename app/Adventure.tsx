'use client'
import { seasonKey } from '../game/league'
import { impactAt, spell } from '../game/spells'
import { winged, flightKey, poseKey } from '../game/motion'
import { useState, useEffect, useRef } from 'react'
import { Check, Lock, X } from 'lucide-react'
import { type Island, type Pet, type Building } from '../game/island'
import {
  missions,
  el,
  names,
  skills,
  durations,
  crops,
  secs,
  sprite,
  elements,
  tier,
  rarities,
  egg,
  affinity,
} from '../game/lore'
import { Sanctuary } from './Sanctuary'
import { type Battle } from '../game/combat'
import { art, type Send } from './Care'
import { img, fit, shadow, sound, ready } from '../game/care'
type Props = {
  s: Island
  view: string
  open: (name: string) => void
  close: () => void
  care: (id: string) => void
  pick: (k: number, e?: number) => void
  send: Send
  now: number
  busy: boolean
  b?: Building
}
export function Adventure({ s, view, open, close, care, pick, send, now, busy, b }: Props) {
  const team = s.animals.filter((a) => a.home && a.id !== s.trip?.id),
    seen = new Set(s.animals.map((a) => a.species))
  const [region, R] = useState(0),
    [ids, I] = useState(team.slice(0, 3).map((p) => p.id)),
    [pair, P] = useState<string[]>([]),
    [exp, E] = useState(team[0]?.id)
  const chosen = pair.flatMap((i) => team.filter((p) => p.id === i)),
    mission = missions[region]
  const exit = (
    <button className="orb leave" aria-label="Voltar" onClick={close}>
      <X />
    </button>
  )
  useEffect(() => {
    if (['Santuário da Origem', 'Equipe'].includes(view)) img('casts')
    if (view === 'Equipe') img('arena')
  }, [view])
  useEffect(() => {
    if (view !== 'Encontro') return
    const t = setTimeout(() => {
      sound('magic')
      P([])
      open('Incubadora')
    }, 2100)
    return () => clearTimeout(t)
  }, [view])
  if (view === 'Encontro')
    return (
      <div className="adventure">
        <Fusion parents={chosen} species={s.eggs.at(-1)!.species} />
      </div>
    )
  if (view === 'Mapa')
    return (
      <div className="adventure">
        <div className="map">
          <h1>Terras da Aurora</h1>
          <button style={{ bottom: '4%', left: '50%' }} onClick={() => open('Arena PvP')}>
            {art('league2', 53)}
            <strong>Arena PvP</strong>
          </button>
          {missions.map((m, i) => {
            const locked = i > 0 && !s.stars[i - 1]
            return (
              <button
                key={i}
                style={{ left: [18, 50, 82][i] + '%', top: [66, 38, 56][i] + '%' }}
                disabled={locked}
                onClick={() => {
                  R(i)
                  open('Equipe')
                }}
              >
                {locked ? <Lock /> : art('j0', 58)}
                <strong>{m.name}</strong>
                <span>
                  {Array.from({ length: s.stars[i] }, (_, j) => (
                    <span key={j}>{art('j5', 22)}</span>
                  ))}
                </span>
              </button>
            )
          })}
          <p>Vença para liberar a próxima região</p>
        </div>
        {exit}
      </div>
    )
  return (
    <div className="veil">
      <section className="sheet" role="dialog" aria-label={view}>
        <div className="head">
          <h1>{view}</h1>
          <button aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        <div
          className={
            view === 'Santuário da Origem' && s.buildings.some((b) => b.kind === 5) ? 'body breeding' : 'body'
          }
        >
          {view === 'Equipe' && (
            <>
              <h2>{mission.name}</h2>
              <p>{mission.story}</p>
              <div className="foes">
                {mission.team.map((i) => (
                  <span key={i}>
                    {art(sprite(i, mission.level), 63)}
                    {names[i]}
                  </span>
                ))}
              </div>
              <p>
                Uma estrela por aliado sobrevivente.{' '}
                {s.animals.length === 2 && !region
                  ? 'Aquaris completa o trio como convidado nesta região.'
                  : 'Escolha três aliados alojados.'}
              </p>
              <div className="inventory">
                {team.map((p) => (
                  <button
                    key={p.id}
                    className="slot"
                    aria-pressed={ids.includes(p.id)}
                    onClick={() =>
                      I(ids.includes(p.id) ? ids.filter((i) => i !== p.id) : [...ids.slice(-2), p.id])
                    }
                  >
                    {art(sprite(p.species, p.level), 76)}
                    {p.nickname || names[p.species]} · {p.level}
                    {ids.includes(p.id) && <Check size={17} />}
                  </button>
                ))}
              </div>
              <button
                className="cta full"
                disabled={busy || ids.length !== (!region && s.animals.length === 2 ? 2 : 3)}
                onClick={async () => {
                  sound()
                  img('casts')
                  img('arena')
                  if (await send({ op: 'start', index: region, ids })) close()
                }}
              >
                Entrar na arena
              </button>
              <button className="plain full" onClick={() => open('Mapa')}>
                Ver mapa
              </button>
            </>
          )}
          {view === 'Explorar' &&
            ['Arquipélago', 'Expedições', 'Mapa', 'Incubadora', 'Codex Mythica'].map((v, i) => (
              <button className="record" key={v} onClick={() => open(v)}>
                {art(['u6', 'u5', 'j0', 'b1', 'u8'][i], 53)}
                <strong>{i === 0 ? 'Ilhas e expansões' : i === 2 ? 'Mapa da campanha' : v}</strong>
              </button>
            ))}
          {view === 'Expedições' &&
            (s.trip ? (
              <>
                <h2>{names[s.animals.find((a) => a.id === s.trip!.id)!.species]}</h2>
                <p>
                  Recompensa reservada até a coleta. {s.trip.rate * 140} ouro, {s.trip.rate * 85} alimentos e{' '}
                  {s.trip.rate} essência.
                </p>
                <button
                  className="cta full"
                  disabled={busy || s.trip.until > now}
                  onClick={async () => {
                    if (await send({ op: 'return' })) close()
                  }}
                >
                  {s.trip.until > now ? secs(s.trip.until - now) : 'Coletar'}
                </button>
              </>
            ) : (
              <>
                <p>A criatura fica fora da arena e do santuário até retornar.</p>
                <div className="inventory">
                  {team.map((p) => (
                    <button key={p.id} className="slot" aria-pressed={exp === p.id} onClick={() => E(p.id)}>
                      {art(sprite(p.species, p.level), 67)}
                      {names[p.species]}
                    </button>
                  ))}
                </div>
                {durations.map((v, i) => (
                  <button
                    key={i}
                    className="record"
                    disabled={!exp || busy}
                    onClick={async () => {
                      if (await send({ op: 'trip', index: i, id: exp })) close()
                    }}
                  >
                    <strong>{i ? v / 60 + ' h' : '30 min'}</strong>
                    {art('u0', 24)}
                    {140 * (i + 1)}
                    {art('u1', 24)}
                    {85 * (i + 1)}
                    {art('j2', 24)}
                    {i + 1}
                  </button>
                ))}
              </>
            ))}
          {view === 'Fazenda' &&
            b &&
            crops.map((c, i) => (
              <button
                key={i}
                className="record"
                disabled={busy || c.price > s.gold}
                onClick={async () => {
                  if (await send({ op: 'plant', id: b.id, index: i })) close()
                }}
              >
                {art('u1')}
                <strong>
                  {c.name}
                  <small>
                    {secs(c.seconds * 1000)} · +{c.yield * b.level} alimentos
                  </small>
                </strong>
                {art('u0', 25)}
                {c.price}
              </button>
            ))}
          {view === 'Santuário da Origem' &&
            (!s.buildings.some((b) => b.kind === 5) ? (
              <button className="cta full" onClick={() => pick(5)}>
                Construir Santuário da Origem
              </button>
            ) : (
              <Sanctuary {...{ s, now, open, busy, care, pair, send }} setPair={P} />
            ))}
          {view === 'Codex Mythica' && (
            <>
              <p>
                {seen.size} de {names.length} descobertas
              </p>
              {[1, 5, 12].map((v, i) => (
                <div className="record" key={i}>
                  Descobertas · {v}
                  <button
                    disabled={seen.size < v || s.claims.includes(i) || busy}
                    onClick={() => send({ op: 'prize', index: i })}
                  >
                    {s.claims.includes(i) ? (
                      'Coletado'
                    ) : (
                      <>
                        {art('u0', 23)}
                        {[150, 300, 1000][i]}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </>
          )}
          {view === 'Codex Mythica' && (
            <div className="inventory">
              {names.map((v, i) => {
                const p = s.animals.find((a) => a.species === i),
                  hide = !p
                return (
                  <button
                    key={i}
                    className={'slot ' + (hide ? 'mystery' : '')}
                    disabled={busy || hide}
                    onClick={() => p && care(p.id)}
                  >
                    {art(sprite(i, p?.level || 1), 91)}
                    <strong>{hide ? '???' : v}</strong>
                    <small>{hide ? 'Por descobrir' : rarities[tier[i]] + ' · ' + el[elements[i][0]]}</small>
                    {s.genes
                      .filter((z) => z.endsWith('=' + i))
                      .map((g) => (
                        <small key={g}>
                          {g
                            .split('=')[0]
                            .split('+')
                            .map((x) => names[Number(x)])
                            .join(' + ')}
                        </small>
                      ))}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function Fusion({ parents, species }: { parents: Pet[]; species: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      g = canvas.getContext('2d')!,
      at = performance.now(),
      atlas = img('casts'),
      eggArt = img(egg(species))
    const bg = img('world9')
    let id = 0
    const render = (time: number) => {
      const u = Math.max(0, (time - at) / 2100),
        { w, h } = fit(canvas, g),
        size = Math.min(w * 0.36, h * 0.39),
        y = h * 0.5
      const draw = (a: HTMLImageElement, x: number, y: number, width: number) => {
        if (!ready(a)) return
        const height = (width * a.naturalHeight) / a.naturalWidth
        g.drawImage(a, x - width / 2, y - height / 2, width, height)
      }
      draw(bg, w / 2, y, Math.max(w, h * (bg.naturalWidth / bg.naturalHeight || 1)))
      g.fillStyle = '#0d0b32b0'
      g.fillRect(0, 0, w, h)
      for (const [i, p] of parents.entries()) {
        const dir = i === 0 ? -1 : 1,
          x = w / 2 + dir * size * 0.76
        g.save()
        g.translate(x, y)
        g.scale(-dir, 1)
        const a = img(poseKey(p.species, p.level, u * 2))
        draw(ready(a) ? a : img(sprite(p.species, p.level)), 0, 0, size * 0.92)
        g.restore()
        spell(
          g,
          atlas,
          elements[p.species][0],
          1,
          { x, y },
          { x: w / 2, y: y - size * 0.43 },
          size * 0.79,
          u * 1.29,
        )
      }
      if (u > 0.45) {
        const reveal = Math.min(1, (u - 0.45) / 0.32)
        g.globalAlpha = reveal
        draw(eggArt, w * 0.5, y - size * 0.43, size * 0.68 * (1 - (1 - reveal) ** 3))
        g.globalAlpha = 1
      }
      id = requestAnimationFrame(render)
    }
    id = requestAnimationFrame(render)
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <>
      <canvas ref={ref} aria-label="Formação do ovo" />
      <strong className="fusionTitle">Ovo em formação</strong>
    </>
  )
}

const pos = (i: number) => [
  i < 3 ? (i === 1 ? 0.305 : 0.16) : i === 4 ? 0.695 : 0.84,
  [0.32, 0.52, 0.72][i % 3],
]
export function Arena({
  now,
  f,
  send,
  busy,
  close,
}: {
  now: number
  f: Battle
  send: Send
  busy: boolean
  close: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    [auto, A] = useState(false),
    [speed, V] = useState(false),
    [target, T] = useState(3),
    [exit, Xit] = useState(false)
  const [display, setDisplay] = useState(f)
  const [finished, settle] = useState(f.turn)
  const expired = !!f.match && !f.result && f.match.season !== seasonKey(now)
  const playing = f.turn !== finished
  const lastTurn = useRef(f.turn),
    accelerated = useRef(speed)
  accelerated.current = speed
  const actor = display.units[display.actor],
    id = actor.species,
    win = f.result === 'win',
    to = display.units[target].hp ? target : display.units.findIndex((p, i) => i >= 3 && p.hp)
  const attack = (skill: number, auto = false) => send({ op: 'turn', skill, index: to, auto })
  useEffect(() => {
    if (expired || playing || f.result || busy || exit || (!auto && f.actor < 3)) return
    const t = setTimeout(
      () =>
        void attack(0, true).then((n) => {
          if (!n) {
            A(false)
            Xit(true)
          }
        }),
      speed ? 115 : 280,
    )
    return () => clearTimeout(t)
  }, [playing, busy, f.turn, auto, speed, exit])
  useEffect(() => {
    const el = canvas.current!,
      g = el.getContext('2d')!,
      atlas = img('casts'),
      replay = lastTurn.current !== f.turn
    let frame = 0,
      prev = 0,
      progress = replay ? 0 : 1,
      rendered = false,
      landed = false
    if (replay) sound('strike', accelerated.current ? 1.68 : f.skill === 2 ? 0.86 : 1.08)
    const render = (ms: number) => {
      frame = requestAnimationFrame(render)
      if (document.hidden || ms - prev < 24) return
      if (prev)
        progress = Math.min(
          1,
          progress + Math.min(ms - prev, 100) / (accelerated.current ? 535 : f.skill === 2 ? 1380 : 1070),
        )
      prev = ms
      const u = progress
      if (replay && u >= impactAt && !landed) {
        setDisplay(f)
        landed = true
      }
      if (replay && u >= 1 && !rendered) {
        lastTurn.current = f.turn
        settle(f.turn)
        rendered = true
      }
      const { w, h } = fit(el, g),
        impact = u < 1 ? Math.sin(Math.PI * u) : 0,
        shock = Math.max(0, (u - impactAt) / (1 - impactAt)),
        kick = Math.sin(Math.PI * shock) * (1 - shock),
        bg = img('arena')
      const z = Math.max(w / (bg.naturalWidth || 1), h / (bg.naturalHeight || 1)) * (1 + impact * 0.072)
      if (ready(bg))
        g.drawImage(
          bg,
          (w - bg.naturalWidth * z) / 2,
          (h - bg.naturalHeight * z) / 2,
          bg.naturalWidth * z,
          bg.naturalHeight * z,
        )
      if (impact) {
        g.fillStyle = 'rgba(13,10,45,' + impact * (f.skill === 2 ? 0.55 : 0.26) + ')'
        g.fillRect(0, 0, w, h)
      }
      g.save()
      g.translate(kick * 8 * Math.sin(67 * u), kick * 5 * Math.cos(51 * u))
      const xy = (i: number) => [pos(i)[0] * w, pos(i)[1] * h],
        sz = Math.min(w * 0.243, h * 0.23)
      for (const [i, p] of f.units.entries()) {
        if (!p.hp && (i !== f.hit || u >= 1)) continue
        const [x, y] = xy(i),
          moving = i === f.source ? impact : 0,
          dragon = winged(p.species),
          beat = ms * 0.00185 + i
        const flight = dragon && (moving > 0 || beat % 9 < 3.35)
        const still = img(sprite(p.species, p.level)),
          anim =
            dragon || moving > 0 || beat % 7 < 1.9
              ? img(flight ? flightKey(p.species, p.level, beat) : poseKey(p.species, p.level, beat * 0.69))
              : still,
          a = ready(anim) ? anim : still
        g.save()
        g.translate(x, y)
        if (i >= 3) g.scale(-1, 1)
        g.translate(moving * sz * 0.46 + (f.hit === i ? Math.sin(u * 50) * kick * 19 : 0), 0)
        shadow(g, 0, 0, sz * 0.54)
        if ((u < 1 ? f.source : f.actor) === i && (!f.result || u < 1)) {
          g.strokeStyle = '#fff49b'
          g.lineWidth = 3
          g.beginPath()
          g.ellipse(0, 0, sz * 0.42, sz * 0.088, 0, 0, 7)
          g.stroke()
        }
        if (flight) g.translate(0, -sz * (0.123 + 0.065 * Math.sin(beat * 6.283) + 0.16 * moving))
        const ratio = a.naturalHeight / a.naturalWidth || 1,
          ph = Math.min(sz * ratio, sz * 0.91),
          pw = ph / ratio
        g.rotate(0.026 * Math.sin(ms * 0.004 + i) + moving * 0.21)
        g.globalAlpha = p.hp ? 1 : 1 - shock
        if (ready(a)) g.drawImage(a, -pw * 0.5, -ph + 3, pw, ph * (1 + 0.018 * Math.sin(i + ms * 0.006)))
        g.restore()
      }
      if (f.source >= 0 && u < 1) {
        const [sx, sy] = xy(f.source),
          [tx, ty] = xy(f.hit)
        const source = f.units[f.source],
          e = elements[source.species][0]
        const end = { x: tx, y: ty - sz * 0.41 }
        const start = {
          x: sx + (f.source < 3 ? 1 : -1) * sz * 0.36 * impact,
          y: sy - sz * (winged(source.species) ? 0.61 : 0.44),
        }
        spell(g, atlas, e, f.skill ?? 0, start, end, sz, u)
        if (landed) {
          g.save()
          g.font = '900 ' + Math.round(Math.min(38, Math.max(23, sz * 0.25))) + 'px system-ui'
          g.fillStyle = f.critical ? '#fff195' : '#fff'
          g.strokeStyle = '#641d2e'
          g.lineWidth = 5
          g.lineJoin = 'round'
          g.textAlign = 'center'
          g.globalAlpha = Math.min(1, (1 - shock) * 4)
          const text = '−' + f.damage + (f.critical ? '!' : ''),
            dx = Math.max(38, Math.min(w - 38, tx + (f.hit < 3 ? 1 : -1) * sz * 0.29)),
            dy = ty - sz * (0.41 + 0.21 * shock)
          g.strokeText(text, dx, dy)
          g.fillText(text, dx, dy)
          g.restore()
        }
      }
      g.restore()
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [f.turn])
  return (
    <div className="arena">
      <canvas ref={canvas} aria-label="Arena elemental" />
      <div className="battleTop">
        <button disabled={playing || busy || !!f.result} onClick={() => Xit(true)}>
          Sair
        </button>
        <strong>Rodada {display.round}</strong>
        <button aria-pressed={auto} onClick={() => A(!auto)}>
          Auto
        </button>
        <button onClick={() => V(!speed)}>{speed ? '2×' : '1×'}</button>
      </div>
      {display.units.map(
        (p, i) =>
          p.hp > 0 && (
            <button
              className={'unit ' + (i === to ? 'aimed' : '')}
              key={i}
              style={{ left: pos(i)[0] * 100 + '%', top: pos(i)[1] * 100 + '%' }}
              onClick={() => {
                if (i >= 3 && !playing) T(i)
              }}
            >
              <span>
                {names[p.species]} · {p.hp}
              </span>
              <i>
                <b style={{ width: (p.hp / p.max) * 100 + '%', background: i < 3 ? '#70ff95' : '#ff795e' }} />
              </i>
              {p.burn ? 'Queima' : p.ice ? 'Fraqueza' : p.shield ? 'Escudo' : ''}
            </button>
          ),
      )}
      <div className="battleBottom">
        <span>
          {playing && display.turn !== f.turn
            ? names[f.units[f.source].species] +
              ' · ' +
              (skills[f.units[f.source].species][(f.skill || 0) - 1] || 'Ataque')
            : display.log}
        </span>
        {!display.result && (
          <>
            <strong>
              {names[id]} ·{' '}
              {display.actor >= 3
                ? 'Turno rival'
                : 'Alvo ' +
                  names[display.units[to].species] +
                  ' ×' +
                  affinity(id, display.units[to].species).toFixed(2)}
            </strong>
            <div>
              {[
                'Ataque',
                skills[id][0] + (actor.cd ? ' · ' + actor.cd : ''),
                skills[id][1] + ' ' + actor.charge + '/2',
              ].map((k, i) => (
                <button
                  key={i}
                  disabled={
                    playing ||
                    busy ||
                    auto ||
                    f.actor >= 3 ||
                    (i === 1 && !!actor.cd) ||
                    (i === 2 && actor.charge < 2)
                  }
                  onClick={() => attack(i)}
                >
                  {art(['k9', 'r' + elements[id][0], 'j2'][i], 36)}
                  {k}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {((f.result && !playing) || exit || expired) && (
        <div className="outcome">
          <strong>
            {expired ? 'Temporada encerrada' : exit ? 'Abandonar a batalha?' : win ? 'Vitória' : 'Derrota'}
          </strong>
          <b>{f.match ? 'Arena PvP · ' + f.match.defender : missions[f.region].name}</b>
          {f.match && f.result && (
            <span>
              {(f.match.change ?? 0) > 0 ? '+' : ''}
              {f.match.change} pontos
            </span>
          )}
          {win && !f.match && (
            <>
              <div>
                {Array.from({ length: f.stars }, (_, i) => (
                  <span key={i}>{art('j5', 52)}</span>
                ))}
              </div>
              <span>
                +{100 + f.region * 60} ouro · +{80 + f.region * 30} alimentos · +{f.stars} essência
              </span>
              {f.egg !== undefined && <b>Ovo de {names[f.egg]} na fila</b>}
            </>
          )}
          {exit && <button onClick={() => Xit(false)}>Continuar</button>}
          <button
            className="cta"
            disabled={busy}
            onClick={async () => {
              if (f.match && !expired && !f.result) {
                if (await send({ op: 'resign' })) Xit(false)
              } else if (await send({ op: 'finish' })) close()
            }}
          >
            {f.match ? (!expired && !f.result ? 'Confirmar desistência' : 'Voltar à arena') : 'Voltar à ilha'}
          </button>
        </div>
      )}
    </div>
  )
}
