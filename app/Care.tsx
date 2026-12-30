'use client'
import { tr, locale } from '../game/i18n'
import { url as asset } from '../game/media'
import { useState, useRef, useLayoutEffect, useEffect, type CSSProperties, type PointerEvent } from 'react'
import { Pencil, Info, Star, Volume2, VolumeX, X, Play } from 'lucide-react'
import { CareWorld, sound, img } from '../game/care'
import {
  names,
  el,
  elements,
  skills,
  params,
  form,
  stage,
  family,
  rarities,
  sprite,
  tier,
  colors,
  effect,
  ultimate,
  explain,
} from '../game/lore'
import { label, room, type Island, type Pet } from '../game/island'
import type { Action } from '../game/commands'
export type Send = (a: Action) => Promise<Island | null>
export const art = (k: string, n = 38) => (
  <img decoding="async" loading="lazy" draggable={false} src={asset(k)} width={n} height={n} alt="" />
)
const wait = (n: number) => new Promise<void>((r) => setTimeout(r, n))
export function Care({
  s,
  p,
  send,
  swap,
  busy,
  close,
}: {
  s: Island
  p: Pet
  send: Send
  swap: (id: string) => void
  busy: boolean
  close: () => void
}) {
  const [tab, T] = useState(0),
    [ability, A] = useState(1),
    [more, M] = useState(''),
    [mute, U] = useState(false),
    [name, N] = useState(p.nickname ?? '')
  const [display, D] = useState(p),
    [anim, F] = useState(''),
    [gain, G] = useState<number[]>([])
  const canvas = useRef<HTMLCanvasElement>(null),
    ref = useRef<CareWorld | null>(null),
    held = useRef(false),
    lock = useRef(false),
    repeat = useRef(() => {}),
    origin = useRef({ x: 0, y: 0 })
  const id = p.species,
    e = elements[id][0],
    home = s.buildings.find((b) => b.id === p.home)
  const l = display.level,
    j = stage(l),
    stats = params(id, l),
    dest = j === 2 ? l : j ? 6 : 3,
    next = params(id, dest)
  const can = p.level < 30 && s.food >= p.level * 10 && (p.level < 14 || s.essence >= 2)
  const cinema = anim === 'evolve' || anim === 'reveal'
  useLayoutEffect(() => {
    const w = new CareWorld(canvas.current!, id, p.level, home?.element ?? e)
    ref.current = w
    const stop = () => (held.current = false)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      stop()
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      w.dispose()
      ref.current = null
    }
  }, [p.id, home?.element])
  useEffect(() => {
    if (!lock.current) {
      D(p)
      if (ref.current) ref.current.level = ref.current.next = p.level
    }
  }, [p])
  useEffect(() => {
    if (tab === 2) img('casts')
  }, [tab])
  function go(n: number) {
    if (!anim && !busy) swap(s.animals[(s.animals.indexOf(p) + n + s.animals.length) % s.animals.length].id)
  }
  async function feed() {
    if (!can || busy || lock.current || !ref.current || document.hidden) return
    lock.current = true
    M('')
    F('waiting')
    sound()
    const state = await send({ op: 'feed', id: p.id }),
      pet = state?.animals.find((a) => a.id === p.id),
      w = ref.current
    if (!pet || !w) {
      held.current = false
      lock.current = false
      F('')
      return
    }
    const evolve = stage(pet.level) !== j
    w.level = l
    w.react('feed', pet.level)
    F('meal')
    await wait(610)
    F('gain')
    if (evolve) {
      held.current = false
      await wait(320)
      F('evolve')
      await wait(1440)
    }
    if (!ref.current) return
    D(pet)
    G(params(id, pet.level).map((v, i) => v - stats[i]))
    F(evolve ? 'reveal' : 'level')
    await wait(evolve ? 2100 : 690)
    w.level = pet.level
    w.mode = ''
    w.from = undefined
    lock.current = false
    F('')
    if (held.current && !evolve) repeat.current()
  }
  repeat.current = feed
  const point = (ev: PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect()
    return { x: ev.clientX - box.left, y: ev.clientY - box.top }
  }
  function press(ev: PointerEvent<HTMLButtonElement>) {
    if (anim || busy || !can || ev.button !== 0) return
    sound()
    ev.currentTarget.setPointerCapture(ev.pointerId)
    const start = (origin.current = point(ev))
    held.current = true
    setTimeout(() => {
      if (held.current && start === origin.current && !ref.current?.drag) repeat.current()
    }, 330)
  }
  function drag(ev: PointerEvent) {
    const w = ref.current,
      t = point(ev)
    if (w && held.current && !lock.current && Math.hypot(t.x - origin.current.x, t.y - origin.current.y) > 17)
      w.drag = t
  }
  function release(cancel = false) {
    const w = ref.current
    if (!w) return
    const r = w.drag,
      ok =
        !r || Math.hypot(r.x - w.mouth.x, r.y - w.mouth.y) < Math.max(75, canvas.current!.clientHeight * 0.15)
    if (r) w.from = ok && !cancel ? r : undefined
    w.drag = undefined
    const run = held.current && ok && !cancel
    held.current = false
    if (run) void feed()
  }
  const actions = ['Ataque', skills[id][0], 'Fúria', skills[id][1]]
  const detail = [
    'Golpe direto com 100% do ataque.',
    '128% de potência. ' + explain[effect[id]],
    'Passiva. Abaixo de 35% de vida, o dano aumenta 17%.',
    '195% de potência. ' + explain[ultimate[id]],
  ]
  const icons = ['k9', id < 2 ? (id ? 'k10' : 'k12') : 'r' + e, 'k8', id < 2 ? (id ? 'k11' : 'k13') : 'j2']
  const changes = (diff: number[]) => (
    <div className="changes">
      {diff.map(
        (v, i) =>
          v > 0 && (
            <span key={i}>
              {art('k' + (4 + i), 22)}+{v}
            </span>
          ),
      )}
    </div>
  )
  return (
    <div className={'care ' + (cinema ? 'cinema' : '')} style={{ '--magic': colors[e] } as CSSProperties}>
      <canvas
        ref={canvas}
        aria-label={tr('Cenário de ' + names[id])}
        onPointerDown={(ev) => {
          sound()
          origin.current = point(ev)
          ev.currentTarget.setPointerCapture(ev.pointerId)
        }}
        onPointerUp={(ev) => {
          if (anim) return
          const t = point(ev),
            dx = t.x - origin.current.x
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.y - origin.current.y)) go(dx < 0 ? 1 : -1)
          else ref.current?.react('touch')
        }}
      />
      <div className="careTop">
        <button aria-label={tr('Voltar à ilha')} disabled={busy || !!anim} onClick={close}>
          {art('k14', 46)}
        </button>
        <div className="identity">
          <button disabled={!!anim} onClick={() => M('name')}>
            {p.nickname || names[id]}
            <Pencil size={14} />
          </button>
          <div>
            {elements[id].map((v) => (
              <span key={v}>{art('r' + v, 27)}</span>
            ))}
            {tr(el[e])}{' '}
            <b
              style={{
                color: ['#b9f9bf', '#6efafe', '#c3cdff', '#ffabed', '#ffe48e', '#ffb19e', '#b6fcff'][
                  tier[id]
                ],
              }}
            >
              {tr(rarities[tier[id]])}
            </b>
          </div>
        </div>
        <div className="rightCare">
          <span>
            {art('u1', 36)}
            {s.food.toLocaleString(locale())}
          </span>
          <button aria-label={tr('Informações')} disabled={!!anim} onClick={() => M('info')}>
            <Info />
          </button>
          <button
            disabled={busy || !!anim}
            onClick={() => send({ op: 'favorite', id: p.id })}
            aria-label={tr('Favoritar')}
            aria-pressed={!!p.favorite}
          >
            <Star fill={p.favorite ? '#ffc332' : '#26180b55'} color="#ffec9a" />
          </button>
        </div>
      </div>
      {[-1, 1].map((n) => (
        <button
          key={n}
          disabled={!!anim || busy}
          className={'cycle ' + (n > 0 ? 'right' : '')}
          aria-label={tr(n > 0 ? 'Próxima criatura' : 'Criatura anterior')}
          onClick={() => go(n)}
        >
          {art('k14', 34)}
        </button>
      ))}
      {more && (
        <div className="more">
          <button aria-label={tr('Fechar informações')} onClick={() => M('')}>
            <X />
          </button>
          {more === 'name' ? (
            <form
              onSubmit={async (ev) => {
                ev.preventDefault()
                if (await send({ op: 'rename', id: p.id, name })) M('')
              }}
            >
              <input
                autoFocus
                placeholder={names[id]}
                maxLength={16}
                value={name}
                onChange={(ev) => N(ev.target.value)}
              />
              <button>{tr('Salvar')}</button>
            </form>
          ) : (
            <>
              <strong>{tr(family[id])}</strong>
              <p>
                {tr(home ? label(home) : 'Reserva')} · {p.xp} XP
              </p>
              {s.buildings
                .filter((b) => room(s, b, id) && p.home !== b.id)
                .map((b) => (
                  <button
                    key={b.id}
                    onClick={async () => {
                      if (await send({ op: 'relocate', id: p.id, home: b.id })) M('')
                    }}
                  >
                    {tr('Mudar para')} {tr(label(b))} {tr('· Nv.')} {b.level} {tr('· Lar')}{' '}
                    {s.buildings.filter((a) => a.kind < 3).findIndex((a) => a.id === b.id) + 1}
                  </button>
                ))}
              <button
                onClick={() => {
                  ref.current!.mute = !mute
                  U(!mute)
                }}
              >
                {mute ? <VolumeX /> : <Volume2 />}
                {tr(mute ? 'Ativar som' : 'Silenciar')}
              </button>
            </>
          )}
        </div>
      )}
      {['level', 'gain'].includes(anim) && <div className="rise">+10 XP</div>}
      {anim === 'reveal' && (
        <div className="reveal">
          <small>
            {tr('EVOLUÇÃO • NV.')} {l}
          </small>
          <strong>
            {names[id]} · {tr(form(l))}
          </strong>
          {changes(gain)}
        </div>
      )}
      <div className="lower">
        <div className="carePanel">
          {tab === 0 ? (
            <>
              <div className="growth">
                <div className="crest">
                  <small>{tr('NV.')}</small>
                  {l}
                </div>
                <div className="scale">
                  <div>
                    <b>{tr(form(l))}</b>
                    <span>
                      {tr(
                        l === 30
                          ? 'Máximo'
                          : display.xp + (anim === 'gain' ? 10 : 0) + ' / ' + (display.xp + 10) + ' XP',
                      )}
                    </span>
                  </div>
                  <div className="gauge">
                    <i
                      style={{
                        width:
                          l === 30 || anim === 'gain' ? '100%' : (display.xp / (display.xp + 10)) * 100 + '%',
                      }}
                    />
                  </div>
                </div>
              </div>
              <button
                className="meal"
                aria-label={tr('Alimentar')}
                aria-disabled={!can || !!anim}
                onPointerDown={press}
                onPointerMove={drag}
                onPointerUp={() => release()}
                onPointerCancel={() => release(true)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  if (e.detail === 0) void feed()
                }}
              >
                {art('u1', 48)}
                {tr(l === 30 ? 'Nível máximo' : 'Alimentar')}
                {l < 30 && (
                  <span>
                    {l * 10}
                    {l >= 14 && <>{art('j2', 23)}2</>}
                  </span>
                )}
              </button>
              <div className="hint">
                {tr(
                  can
                    ? 'Segure para repetir ou arraste até a boca'
                    : l === 30
                      ? 'Forma adulta alcançada'
                      : s.food < 10 * p.level
                        ? 'Colha mais alimentos na fazenda'
                        : 'Ganhe essências na campanha',
                )}
              </div>
            </>
          ) : tab === 1 ? (
            <div className="traits">
              {stats.map((v, i) => (
                <div key={i}>
                  {art('k' + (4 + i), 29)}
                  <div>
                    {tr(['Vida', 'Ataque', 'Defesa', 'Velocidade', 'Crítico'][i])}
                    <b>
                      {v}
                      {tr(i === 4 ? '%' : '')}
                      {gain[i] > 0 && <em> +{gain[i]}</em>}
                    </b>
                    <div className="gauge">
                      <i style={{ width: (v * 100) / [650, 215, 88, 63, 25][i] + '%' }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : tab === 2 ? (
            <div className="spells">
              <div>
                {actions.map((v, i) => (
                  <button key={i} aria-label={tr(v)} aria-pressed={i === ability} onClick={() => A(i)}>
                    {art(icons[i], 40)}
                  </button>
                ))}
              </div>
              <strong>
                {tr(actions[ability])} · {tr(el[e])}
              </strong>
              <p>{tr(detail[ability])}</p>
              <button
                onClick={() => {
                  sound()
                  ref.current?.react('skill', ability)
                }}
              >
                <Play size={15} fill="currentColor" />
                {tr('Prévia ·')} {tr(['Sem recarga', '2 turnos', 'Passiva', '2 cargas'][ability])}
              </button>
            </div>
          ) : (
            <div className="forms">
              <div>
                {[1, 3, 6].map((v, i) => (
                  <div key={v} className={j === i ? 'current' : ''}>
                    {art(sprite(id, v), 54)}
                    <small>
                      {tr(form(v))} · {v}
                    </small>
                  </div>
                ))}
              </div>
              <strong>{tr(j === 2 ? 'Forma adulta alcançada' : 'Próxima forma no nível ' + dest)}</strong>
              {j !== 2 && changes(next.map((v, i) => v - stats[i]))}
              <small>
                {tr(j === 2 ? 'Reprodução liberada' : 'Todas as habilidades disponíveis desde o nascimento')}
              </small>
            </div>
          )}
        </div>
        <div className="careTabs">
          {['Cuidados', 'Atributos', 'Habilidades', 'Evolução'].map((v, i) => (
            <button
              key={v}
              disabled={!!anim}
              aria-pressed={tab === i}
              onClick={() => {
                T(i)
                M('')
              }}
            >
              {art('k' + i, 42)}
              {tr(v)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
