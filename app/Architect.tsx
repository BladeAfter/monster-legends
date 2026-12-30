'use client'
import { tr } from '../game/i18n'
import { quality, dust } from '../game/quality'
import { url as asset } from '../game/media'
import { useState } from 'react'
import { Balance, type RealmProps } from './Realm'
import { art } from './Care'
import {
  type Piece,
  type Building,
  grid,
  key,
  sector,
  sectors,
  size,
  label,
  tileArt,
  capacity,
  storage,
  hourly,
  types,
  cost,
  reasons,
  village,
} from '../game/island'
import { type Draft } from '../game/scene'
import { type Plot, group, full } from '../game/architect'
import { requiredLevel, descriptions } from '../game/market'
import { names, el, elements, sprite, colors } from '../game/lore'
function Mini({ p, large = false }: { p: Piece; large?: boolean }) {
  const k = p.kind,
    e = p.element ?? 0
  return (
    <div
      className={'miniature hue' + e + (large ? ' grand' : '')}
      style={{ '--glow': colors[e] } as React.CSSProperties}
    >
      <img loading="lazy" alt="" src={asset(tileArt(p))} />
      {k < 3 && (
        <>
          {k > 0 && <img alt="" className="totem" src={asset('spire' + e)} />}
          {k > 1 && (
            <img
              alt=""
              className="relic"
              src={asset(
                [
                  'b6',
                  'e5',
                  'spire2',
                  'b7',
                  'spire4',
                  'e5',
                  'spire6',
                  'spire7',
                  'e8',
                  'b6',
                  'spire10',
                  'spire11',
                ][e],
              )}
            />
          )}
          <img className="element" alt="" src={asset('r' + e)} />
          {quality.elements &&
            [0, 1, 2, 3]
              .slice(0, dust(4))
              .map((i) => <i key={i} style={{ animationDelay: -0.63 * i + 's', left: 28 + 14 * i + '%' }} />)}
        </>
      )}
    </div>
  )
}
export function Architect(
  p: RealmProps & {
    mode: string
    draft?: Draft
    err: number
    kingdom: boolean
    plans: Plot[]
    paths: number
    toggle: () => void
    sectorId: number
    chooseSector: (n: number) => void
    stage: (d: Draft) => void
    confirm: () => void
    cancel: () => void
    pin: () => void
    step: (x: number, y: number) => void
    recommend: (p: Piece, alt?: boolean) => void
    zoom: (f: number) => void
  },
) {
  const { s, err, draft, busy, still, plans, stage, close } = p
  const [cat, C] = useState(0),
    [detail, set] = useState<Piece>(),
    [kind, K] = useState(2),
    [road, ask] = useState(false)
  const items: Piece[] = (
    !cat
      ? el.map((_, element) => ({ kind, element }))
      : (cat === 1 ? [3, 4, 5, 6, 7, 14, 13] : [8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20, 21]).map(
          (kind) => ({ kind }),
        )
  ).map((t) => ({ ...t, x: 18, y: 18 }))
  const q = draft?.piece || detail,
    k = q?.kind ?? 0,
    price = draft?.id ? 0 : cost[k],
    lack = price - s.gold,
    n = size[k]
  const b = { ...q, level: 1 } as Building
  const expansion = p.mode === 'Expansão',
    side = p.sectorId
  const extra = side < 0 ? 0 : grid(s).filter((t) => sector(t.x, t.y) === side && t.state === 3).length
  const shortage = (v: number) =>
    v > 0 && (
      <button className="batch" onClick={() => p.open('Mercado')}>
        {tr('Faltam')} {v} {tr('de ouro · Mercado')}
      </button>
    )
  return (
    <div className="architect">
      <div className="realmTop">
        <Balance s={s} still={still} />
        <div className="row">
          <button aria-label={tr('Voltar ao reino')} disabled={busy} className="medal" onClick={close}>
            {art('act13', 32)}
          </button>
          <h1>{tr(expansion ? 'Ilha da Aurora' : 'Modo Arquiteto')}</h1>
          <button className="medal" aria-label={tr('Academia')} onClick={() => p.open('Academia')}>
            {art('u8', 33)}
          </button>
        </div>
        {!draft && !expansion && (
          <button
            className="ribbon"
            aria-pressed={p.kingdom}
            onClick={() => {
              set(undefined)
              ask(false)
              p.toggle()
            }}
          >
            {art('u5', 37)}
            {tr(p.kingdom ? 'Voltar à oficina' : 'Visão do Reino')}
          </button>
        )}
      </div>
      <div className="mapZoom">
        <button aria-label={tr('Aproximar')} onClick={() => p.zoom(1.26)}>
          +
        </button>
        <button aria-label={tr('Afastar')} onClick={() => p.zoom(0.79)}>
          −
        </button>
      </div>
      <div className={'workbench ' + (draft ? 'placing' : '')}>
        {expansion ? (
          <>
            <h2>
              {tr(
                side < 0
                  ? s.unlocked.length === 4
                    ? 'Território completo'
                    : 'Toque em um selo na ilha'
                  : sectors[side] + ' · +' + extra + ' células',
              )}
            </h2>
            {side >= 0 && (
              <>
                <div className="row">
                  <button className="sealBtn bronze" onClick={() => p.chooseSector(-1)}>
                    {tr('Cancelar')}
                  </button>
                  <button className="sealBtn" disabled={busy || s.gold < 120} onClick={p.confirm}>
                    {tr('Liberar')} {art('u0', 26)}120
                  </button>
                </div>
                {shortage(120 - s.gold)}
              </>
            )}
            {side < 0 && (
              <button className="sealBtn" onClick={() => p.open('Construir')}>
                {tr('Construir')}
              </button>
            )}
          </>
        ) : draft ? (
          <>
            <h2>{tr(label(draft.piece))}</h2>
            <small role="status" className={err ? 'invalid' : ''}>
              {tr(reasons[err])}
              {tr(!err ? ' · Arraste para ajustar' : '')}
            </small>
            <div className="row nudges">
              {[
                [0, -1],
                [-1, 0],
                [1, 0],
                [0, 1],
              ].map(([x, y], i) => (
                <button
                  key={i}
                  aria-label={tr(['Nordeste', 'Noroeste', 'Sudeste', 'Sudoeste'][i])}
                  onClick={() => p.step(x, y)}
                  style={{ rotate: [-30, -150, 30, 150][i] + 'deg' }}
                >
                  {art('act15', 32)}
                </button>
              ))}
              {!draft.id && <button onClick={() => p.recommend(draft.piece, true)}>{tr('Sugerir')}</button>}
            </div>
            <div className="row">
              <button aria-label={tr('Cancelar')} disabled={busy} onClick={p.cancel}>
                {art('act12', 42)}
              </button>
              {!draft.id && (
                <button
                  className="sealBtn bronze"
                  disabled={busy || (!!err && ![6, 8].includes(err))}
                  onClick={p.pin}
                >
                  {tr('Planejar')}
                </button>
              )}
              <button
                className="sealBtn"
                aria-label={tr('Confirmar')}
                disabled={busy || !!err}
                onClick={p.confirm}
              >
                {tr(draft.id ? 'Mover' : 'Confirmar')}
                {!!price && (
                  <>
                    {art('u0', 25)}
                    {price}
                  </>
                )}
              </button>
            </div>
            {shortage(lack)}
          </>
        ) : p.kingdom ? (
          <>
            <small>{tr('Turquesa · Sugestões Dourado · Seu plano Violeta · Bloqueado')}</small>
            <div className="row">
              {[[2], [3], [4], [5], [6, 7], [8, 9]].map((a, i) => {
                const total = [8, 4, 1, 1, 2, 20][i],
                  v = s.buildings.filter((t) => a.includes(t.kind)).length
                return (
                  <button
                    className="counts"
                    key={i}
                    disabled={!plans.some((t) => a.includes(t.kind))}
                    onClick={() => stage({ piece: plans.find((t) => a.includes(t.kind))! })}
                  >
                    {art(['land0', 'b0', 'b1', 'b2', 'b3', 'b8'][i], 40)}
                    {v}/{total}
                    <span>
                      {Array.from({ length: total }, (_, j) => (
                        <i key={j} className={j < v ? 'filled' : ''} />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
            {plans.length ? (
              <button className="sealBtn" onClick={() => stage({ piece: plans[0] })}>
                {tr(plans[0].pinned ? 'Revisar' : 'Sugerir')} · {tr(label(plans[0]))}
              </button>
            ) : p.paths > 0 ? (
              <button
                disabled={busy}
                className="sealBtn"
                onClick={async () => {
                  if (!road) ask(true)
                  else if (await p.send({ op: 'roads' })) ask(false)
                }}
              >
                {tr(road ? 'Confirmar' : 'Traçar')} {p.paths} {tr('caminhos')} {art('u0', 26)}
                {p.paths}
              </button>
            ) : (
              <b>{tr('Reino planejado')}</b>
            )}
          </>
        ) : detail ? (
          <>
            <button className="dismiss" aria-label={tr('Voltar ao catálogo')} onClick={() => set(undefined)}>
              {art('act12', 36)}
            </button>
            <h2>{tr(label(detail))}</h2>
            <div className="row spec">
              <Mini p={detail} large />
              <div>
                {k < 3 ? (
                  <>
                    <b>
                      {capacity(b)} {tr('vagas ·')} {hourly(b)} {tr('ouro/h')}
                    </b>
                    <small>
                      {tr('Armazena')} {storage} {tr('de ouro')}
                    </small>
                    <div className="compat">
                      {elements.map((v, i) =>
                        v.includes(detail.element!) ? (
                          <img key={i} src={asset(sprite(i, 1))} title={names[i]} alt={names[i]} />
                        ) : null,
                      )}
                    </div>
                  </>
                ) : (
                  <p>{tr(descriptions[k - 3])}</p>
                )}
                <small>
                  {n} × {n} {tr('· Nível')} {requiredLevel(k)}
                  {tr(full(s, k) ? ' · Plano completo' : '')}
                </small>
              </div>
            </div>
            {k < 3 && (
              <div className="row versions">
                {[0, 1, 2].map((kind) => (
                  <button
                    key={kind}
                    aria-pressed={kind === k}
                    onClick={() => {
                      K(kind)
                      set({ ...detail, kind })
                    }}
                  >
                    <Mini p={{ ...detail, kind }} />
                    {tr(['Pequeno', 'Médio', 'Grande'][kind])}
                  </button>
                ))}
              </div>
            )}
            <button
              className="sealBtn"
              disabled={busy || full(s, k)}
              onClick={() => {
                p.recommend(detail)
                set(undefined)
              }}
            >
              {art('u4', 36)}
              {tr('Construir')} {art('u0', 25)}
              {price}
            </button>
            {shortage(lack)}
          </>
        ) : (
          <>
            <div className="row departments">
              {['Habitats', 'Edifícios', 'Jardins'].map((name, i) => (
                <button aria-pressed={cat === i} onClick={() => C(i)} key={i}>
                  {art(['m0-1', 'b3', 'furniture3'][i], 46)}
                  {tr(name)}
                </button>
              ))}
            </div>
            <div className="scrollStrip workshop" key={cat}>
              {items.map((a, i) => (
                <button key={i} onClick={() => set(a)}>
                  <Mini p={a} />
                  <b>{tr(a.element === undefined ? types[a.kind] : el[a.element])}</b>
                  <small>
                    {art('u0', 22)}
                    {cost[a.kind]} · {size[a.kind]} × {size[a.kind]}{' '}
                    {tr(requiredLevel(a.kind) > s.level ? '· Nv. ' + requiredLevel(a.kind) : '')}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
