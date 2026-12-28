'use client'
import { descriptions } from '../game/market'
import { useRef, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'
import {
  capacity,
  hourly,
  interval,
  label,
  maxLevel,
  pending,
  storage,
  tileArt,
  types,
  upgradeCost,
  type Building,
  type Island,
} from '../game/island'
import { additions, anchor } from '../game/landscape'
import { colors, crops, el, names, secs, sprite } from '../game/lore'
import type { Scene } from '../game/scene'
import { art } from './Care'

type Props = {
  b?: Building
  s: Island
  busy: boolean
  now: number
  still: boolean
  close: () => void
  care: (id: string) => void
  move: (b: Building) => void
  collect: (b: Building) => void
  upgrade: (b: Building) => Promise<boolean>
  open: (v: string) => void
  engine: RefObject<Scene | null>
}
const fmt = (n: number) => n.toLocaleString('pt-BR')
const themes = [
  '#106346',
  '#a72410',
  '#1267b7',
  '#236343',
  '#774416',
  '#1788af',
  '#965322',
  '#562879',
  '#42597a',
  '#00675b',
  '#6a2e8d',
  '#4796bd',
]
const portrait = (b: Building) => (b.kind < 3 ? 'r' + b.element : tileArt(b))
export function Amount({ value, still }: { value: number; still: boolean }) {
  const display = useRef(value),
    text = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    let frame = 0
    const from = display.current,
      begin = performance.now() + (value > from ? 430 : 0)
    const draw = (t: number) => {
      const f = still || value === from ? 1 : Math.max(0, Math.min(1, (t - begin) / 670))
      display.current = Math.round(from + (value - from) * f * (2 - f))
      if (text.current) text.current.textContent = fmt(display.current)
      if (f < 1) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [value, still])
  return <span ref={text} aria-label={fmt(value)} />
}
function Model({ b }: { b: Building }) {
  return (
    <div className={'modelArt' + (b.kind === 3 ? ' farmArt' : '')}>
      <img
        src={'/art/' + tileArt(b) + '.webp'}
        alt={label(b) + ' nível ' + b.level}
        style={{ transform: 'translate(-50%,-' + anchor(b) * 100 + '%)' }}
      />
      {additions(b).map((a, i) => (
        <img
          key={i}
          alt=""
          src={'/art/' + a.k + '.webp'}
          style={{
            width: a.w * 100 + '%',
            left: (0.5 + a.x) * 100 + '%',
            top: (b.kind === 3 ? 0.73 + a.y * 0.9 : 0.64 + a.y * 1.72) * 100 + '%',
            zIndex: a.y < 0 && b.kind === 3 ? 0 : 2,
            transform: 'translate(-50%,-90%)',
          }}
        />
      ))}
    </div>
  )
}
function Seal({
  icon,
  name,
  use,
  value,
  disabled = false,
}: {
  icon: string
  name: string
  use: () => void
  value?: number | string
  disabled?: boolean
}) {
  return (
    <button className={'seal' + (value !== undefined ? ' treasure' : '')} disabled={disabled} onClick={use}>
      <span>
        {art(icon, 58)}
        {value !== undefined && <b>{typeof value === 'number' ? fmt(value) : value}</b>}
      </span>
      {name}
    </button>
  )
}
export function BuildingDock(props: Props) {
  const { b, still } = props
  const [prev, retain] = useState<Building>()
  useLayoutEffect(() => {
    if (b) {
      retain(b)
      return
    }
    const id = setTimeout(() => retain(undefined), still ? 0 : 172)
    return () => clearTimeout(id)
  }, [b, still])
  const current = b ?? prev
  return current ? <Contents {...props} key={current.id} current={current} /> : null
}
function Contents({
  s,
  now,
  engine,
  current: b,
  b: live,
  open,
  close,
  care,
  busy,
  collect,
  move,
  upgrade,
  still,
}: Props & { current: Building }) {
  const [view, show] = useState(''),
    box = useRef<HTMLElement>(null)
  const habitat = b.kind < 3,
    farm = b.kind === 3,
    element = b.element ?? [0, 10, 9, 6, 7, 0, 6, 3, 0, 0, 3, 1, 6, 2, 10, 0, 6, 3, 1][b.kind - 3]
  const pets = s.animals.filter((a) => a.home === b.id),
    first = pets[0],
    amount =
      b.kind === 13
        ? s.buildings.filter((t) => t.kind < 3).reduce((sum, t) => sum + pending(t, now), 0)
        : pending(b, now),
    plant = crops[b.crop!]
  const end = b.since + (plant?.seconds || 0) * 1000,
    price = upgradeCost(b),
    max = b.level >= maxLevel
  const reason = max
    ? 'Nível máximo alcançado'
    : plant
      ? 'Colha a plantação primeiro'
      : s.gold < price
        ? 'Faltam ' + fmt(price - s.gold) + ' de ouro'
        : ''
  const description = habitat ? types[b.kind] + ' · ' + el[element] : descriptions[b.kind - 3]
  useLayoutEffect(() => {
    const node = box.current
    if (!live || !node) return
    const header = node.closest('.hud')?.querySelector('header')
    const fit = () =>
      engine.current?.frame(
        b,
        node.parentElement!.closest('main')!.clientHeight - node.offsetTop + 6,
        (header?.getBoundingClientRect().bottom ?? 60) + 12,
      )
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    if (header) observer.observe(header)
    window.addEventListener('resize', fit)
    fit()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [!!live, b.id, view, b.level, engine])
  const stats = (a: Building) =>
    habitat ? (
      <>
        <span>
          {capacity(a)} {capacity(a) === 1 ? 'vaga' : 'vagas'}
        </span>
        <strong>{fmt(hourly(a))} ouro/h</strong>
        <span>Armazena {storage}</span>
      </>
    ) : (
      <>
        <span>1 cultivo</span>
        <strong>{a.level}× alimentos</strong>
        <span>{crops[0].yield * a.level} por safra solar</span>
      </>
    )
  return (
    <section
      className={'dock' + (!live ? ' leaving' : '') + (still ? ' quiet' : '')}
      data-el={element}
      aria-label={label(b)}
      inert={!live}
      ref={box}
      style={
        {
          '--tint': themes[element],
          '--light': element === 3 ? '#a2ef87' : colors[element],
        } as CSSProperties
      }
    >
      <div className="dockInner">
        <div className="enamel">
          <div className="motes" aria-hidden="true">
            {Array.from({ length: 11 }, (_, i) => (
              <i key={i} style={{ left: ((i * 31) % 100) + '%', animationDelay: -i * 0.61 + 's' }} />
            ))}
          </div>
          {view ? (
            <button aria-label="Voltar à construção" onClick={() => show('')}>
              {art('act13', 36)}
            </button>
          ) : (
            art(portrait(b), 55)
          )}
          <h2>{view || label(b)}</h2>
          <b>Nv. {b.level}</b>
          <button aria-label="Fechar seleção" onClick={close}>
            {art('act12', 35)}
          </button>
        </div>
        <div key={view} className="dockView">
          {!view ? (
            <>
              {habitat ? (
                <div className="metrics">
                  <span aria-label="Criaturas e capacidade">
                    {art('act4', 22)}
                    {pets.length} / {capacity(b)}
                  </span>
                  <span aria-label="Ouro e armazenamento" className="storage">
                    {art('act10', 25)}
                    {amount} / {storage}
                    <i style={{ width: (100 * amount) / storage + '%' }} />
                  </span>
                  <span aria-label="Produção de ouro por hora">
                    {art('act11', 22)}
                    {fmt(hourly(b))}/h
                  </span>
                </div>
              ) : (
                <div className="purpose">
                  {farm
                    ? plant
                      ? plant.name +
                        ' · ' +
                        plant.yield * b.level +
                        ' alimentos · ' +
                        (amount ? 'Colha agora' : secs(end - now))
                      : 'Terra pronta para plantar'
                    : b.kind === 4
                      ? s.eggs.length + (s.eggs.length === 1 ? ' ovo' : ' ovos')
                      : description}
                </div>
              )}
              <div className="actions">
                {habitat && (
                  <>
                    <Seal
                      name="Coletar"
                      icon="act0"
                      disabled={!amount || busy}
                      value={amount}
                      use={() => collect(b)}
                    />
                    <Seal
                      name="Criaturas"
                      icon={first ? sprite(first.species, first.level) : 'act4'}
                      use={() => show('Criaturas')}
                    />
                  </>
                )}
                {farm &&
                  (plant ? (
                    <Seal
                      name={amount ? 'Colher' : 'Cultivando'}
                      icon={amount ? 'act5' : 'act9'}
                      disabled={!amount || busy}
                      value={amount || secs(end - now)}
                      use={() => collect(b)}
                    />
                  ) : (
                    <Seal name="Plantar" icon="act6" use={() => open('Fazenda')} />
                  ))}
                {b.kind === 4 && <Seal name="Incubar" icon="act7" use={() => open('Incubadora')} />}
                {b.kind === 5 && <Seal name="Cruzar" icon="act8" use={() => open('Santuário da Origem')} />}
                {b.kind === 13 && (
                  <Seal
                    name="Coletar tudo"
                    icon="act0"
                    value={amount}
                    disabled={busy || !amount}
                    use={() => collect(b)}
                  />
                )}
                {b.kind === 14 && <Seal name="Arena PvP" icon="league2" use={() => open('Arena PvP')} />}
                {(habitat || farm) && <Seal name="Melhorar" icon="act1" use={() => show('Melhorar')} />}
                <Seal name="Mover" icon="act2" use={() => move(b)} />
                <Seal name="Informações" icon="act3" use={() => show('Informações')} />
              </div>
            </>
          ) : view === 'Criaturas' ? (
            <>
              <div className="purpose">
                {label(b)} · {pets.length} de {capacity(b)} vagas ocupadas
              </div>
              <div className="residents">
                {pets.map((a) => (
                  <button key={a.id} onClick={() => care(a.id)}>
                    {art(sprite(a.species, a.level), 65)}
                    <span>{a.nickname || names[a.species]}</span>
                    <b>Cuidar</b>
                  </button>
                ))}
                {!first && <p>Leve uma criatura de {el[element]} para este habitat pela tela de cuidados.</p>}
              </div>
            </>
          ) : view === 'Informações' ? (
            <div className="loreDock">
              {art(portrait(b), 68)}
              <div>
                <strong>{habitat ? description : label(b)}</strong>
                <p>{habitat ? 'Recebe criaturas do elemento ' + el[b.element!] + '.' : description}</p>
                {habitat && (
                  <p>
                    Gera {(hourly(b) * interval) / 3600000} de ouro a cada {interval / 1000} s. Ao atingir{' '}
                    {storage}, colete para retomar a produção.
                  </p>
                )}
                {farm && <p>Rendimento atual de {b.level}× por plantação.</p>}
              </div>
            </div>
          ) : (
            <>
              <div className="upgradeModels">
                {[b, ...(max ? [] : [{ ...b, level: b.level + 1 }])].map((a, i) => (
                  <div key={i}>
                    <span>
                      {i ? 'Próximo' : 'Atual'} · Nv. {a.level}
                    </span>
                    <Model b={a} />
                    {stats(a)}
                  </div>
                ))}
                {!max && art('act15', 32)}
              </div>
              <div className="requirements">
                {reason || 'Requisitos atendidos'}
                {!max && <> · Melhoria instantânea</>}
              </div>
              {!max && habitat && amount > 0 && (
                <small>Você também recebe os {amount} de ouro armazenados.</small>
              )}
              {!max && (
                <button
                  className="forge"
                  disabled={busy || !!reason}
                  onClick={async () => {
                    if (await upgrade(b)) show('')
                  }}
                >
                  {art('act14', 25)}Confirmar {art('act11', 23)}
                  {fmt(price)}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
