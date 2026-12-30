'use client'
import { tr } from '../game/i18n'
import { quality, dust } from '../game/quality'
import { later, cancel, particles } from '../game/clock'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { art } from './Care'
import { fmt, time, type World } from './Hatchery'
import { type Island, tileArt, label, cost, hourly, capacity, size, limit, types } from '../game/island'
import {
  type packs,
  aliases,
  quote,
  icons,
  currencies,
  currencyNames,
  incubation,
  offer,
  requiredLevel,
  descriptions,
} from '../game/market'
import { names, egg, tier, el, elements, colors, rarities, sprite, market, family } from '../game/lore'
import { eggLimit } from '../game/breeding'
import { sound, glow, ready, fit, img, rand } from '../game/care'
import { Amount } from './BuildingDock'
const labels = ['Destaques', 'Ovos', 'Recursos', 'Habitats', 'Construções', 'Decorações', 'Ofertas especiais']
const images = ['relics5', 'm9-3', 'coins3', 'land0', 'b3', 'furniture3', 'relics4']
const funds = (price: number, pay = 0) => (
  <span className="priceChip">
    {art(icons[pay], 25)}
    {fmt(price)}
  </span>
)
type Item = {
  op: 'offer' | 'buy' | 'exchange' | 'build'
  name: string
  key: string
  price: number
  pay: number
  index: number
  id?: string
  element?: number
  locked?: string
  info: string
}
type Gift = { title: string; key: string; currency?: number }
function Dust({ gift, still }: { gift?: Gift; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext('2d')!,
      start = performance.now()
    let raf = 0,
      prev = 0
    const render = (ms: number) => {
      raf = later(render, 'Mercado')

      prev = ms
      const { w, h } = fit(c, g),
        t = (ms - start) / 1000
      g.clearRect(0, 0, w, h)
      if (!still)
        for (let i = 0, n = particles(44); i < n; i++)
          glow(
            g,
            rand(i + 8) * w + 12 * Math.cos(i + t),
            (1 - ((rand(i + 1) + t * 0.047) % 1)) * h,
            1 + rand(i + 20) * 4,
            '#fff9b9d9',
          )
      if (!gift || gift.currency === undefined) return
      const to = c.parentElement!.querySelectorAll('.hCoins button')[gift.currency].getBoundingClientRect(),
        a = img(icons[gift.currency])
      if (!ready(a)) return
      for (let k = 0; k < 14; k++) {
        const u = Math.min(1, Math.max(0, (t - k * 0.024) / 0.86))
        const x =
            w / 2 + (to.x + to.width / 2 - w / 2) * u + Math.cos(k * 2.4) * w * 0.23 * Math.sin(Math.PI * u),
          y =
            h * 0.53 +
            (to.y + to.height / 2 - h * 0.53) * u * u +
            Math.sin(k * 2.4) * h * 0.13 * Math.sin(Math.PI * u)
        if (u < 1) {
          glow(g, x, y, 30, '#ffcb66')
          g.drawImage(a, x - 17, y - 17, 34, 34)
        }
      }
    }
    raf = later(render, 'Mercado')
    return () => cancel(raf)
  }, [gift, still])
  return <canvas ref={ref} aria-hidden />
}
function Pedestal({ i }: { i: number }) {
  const r = tier[i]
  return (
    <span className="pedestal" style={{ '--light': colors[elements[i][0]] } as CSSProperties}>
      {art('stands' + Math.min(4, r), 177)}
      {art(egg(i), 150)}
      {Array.from({ length: quality.elements ? dust(4 + 2 * r) : 0 }, (_, k) => (
        <i key={k} style={{ left: 12 + 76 * rand(k + 25) + '%', animationDelay: -k * 0.57 + 's' }} />
      ))}
    </span>
  )
}
function Tier({ i }: { i: number }) {
  return (
    <span className="grade">
      {art(['k0', 'j4', 'u2', 'j2', 'j5', 'r9', 'r10'][tier[i]], 18)}
      {tr(rarities[tier[i]])}
    </span>
  )
}
export function Market({
  s,
  eggs,
  now,
  catalog,
  busy,
  still,
  open,
  close,
  send,
  pick,
}: World & { catalog: typeof packs; eggs: boolean }) {
  const [cat, C] = useState(eggs ? 1 : 0),
    [more, M] = useState(false),
    [res, R] = useState(0),
    [scale, S] = useState(2),
    [selected, F] = useState<Item>(),
    [gift, G] = useState<Gift>()
  const start = useRef(0),
    daily = offer(now)
  function go(j: number) {
    C(j)
    M(j >= 4)
    F(undefined)
  }
  function resource(j: number) {
    R(j)
    go(2)
  }
  const eggItem = (i: number, bundle = false): Item => ({
    op: bundle ? 'offer' : 'buy',
    index: i,
    key: egg(i),
    price: bundle ? daily.price : market[i],
    name: names[i],
    pay: 0,
    id: bundle ? String(daily.day) : undefined,
    locked:
      bundle && s.dailyOffer === daily.day
        ? 'Oferta já adquirida'
        : s.eggs.length >= eggLimit
          ? 'Fila de ovos cheia'
          : '',
    info:
      family[i] +
      (aliases[i] ? ' · ' + aliases[i] : '') +
      ' · ' +
      elements[i].map((e) => el[e]).join(' · ') +
      (bundle ? ' · +70 de comida' : ''),
  })
  const pack = (index: number): Item => {
    const p = catalog[index]
    return {
      op: 'exchange',
      name: p.name,
      index,
      key: p.art,
      price: p.price,
      pay: p.pay,
      id: quote(p),
      info: '+' + fmt(p.amount) + ' ' + currencyNames[p.resource],
      locked: p.active ? '' : 'Indisponível',
    }
  }
  const building = (kind: number, element?: number): Item => {
    const t = { kind, x: 0, y: 0, element, id: '', level: 1, since: 0 }
    return {
      op: 'build',
      index: kind,
      key: tileArt(t),
      name: label(t),
      element,
      price: cost[kind],
      pay: 0,
      locked:
        requiredLevel(kind) > s.level
          ? 'Requer nível ' + requiredLevel(kind)
          : [13, 14].includes(kind) && s.buildings.some((q) => q.kind === kind)
            ? 'Já construído'
            : kind < 3 && s.buildings.filter((q) => q.kind < 3).length >= limit
              ? 'Limite atingido'
              : '',
      info: kind < 3 ? capacity(t) + ' criaturas · ' + fmt(hourly(t)) + ' ouro/h' : descriptions[kind - 3],
    }
  }
  const list =
    cat === 1
      ? names.map((_, i) => eggItem(i))
      : cat === 2
        ? catalog.flatMap((p, i) => (p.resource === res && p.active ? [pack(i)] : []))
        : cat === 3
          ? el.map((_, i) => building(scale, i))
          : cat === 4
            ? [3, 4, 5, 6, 7, 13, 14].map((i) => building(i))
            : cat === 5
              ? [15, 16, 17, 18, 19, 20, 21, 8, 9, 10, 11, 12].map((i) => building(i))
              : []
  const action = selected,
    balance = action ? s[currencies[action.pay]] : 0
  const isEgg = (v: Item) => v.op === 'buy' || v.op === 'offer'
  const details = (v: Item) =>
    v.op === 'build'
      ? size[v.index] + ' × ' + size[v.index] + ' · Nível ' + requiredLevel(v.index)
      : isEgg(v)
        ? time(incubation(v.index))
        : v.info
  const reason = action && (action.locked || (balance < action.price ? 'Saldo insuficiente' : ''))
  async function commit(v: Item) {
    if (busy || reason) return
    if (v.op === 'build') return pick(v.index, v.element)
    const data = await send({ op: v.op, index: v.index, id: v.id })
    F(undefined)
    if (!data) return
    sound('loot')
    G(
      isEgg(v)
        ? { title: 'Ovo de ' + v.name, key: v.key }
        : { title: v.info, key: v.key, currency: catalog[v.index].resource },
    )
  }
  useEffect(() => {
    if (!gift) return
    const t = setTimeout(
      () => {
        G(undefined)
        if (gift.currency === undefined) open('Incubadora')
      },
      still ? 650 : gift.currency === undefined ? 1800 : 1420,
    )
    return () => clearTimeout(t)
  }, [gift])
  const dailyBanner = (
    <button className="marketRibbon" onClick={() => F(eggItem(daily.species, true))}>
      {art(egg(daily.species), 155)}
      <div>
        <small>{tr('Oferta do dia')}</small>
        <h2>{names[daily.species]}</h2>
        {tr('Ovo e 70 de comida')}
        <br />
        {tr(s.dailyOffer === daily.day ? 'Já adquirido' : funds(daily.price))}
      </div>
      {art(sprite(daily.species, 1), 140)}
    </button>
  )
  return (
    <div className="fantasy emporium" role="dialog" aria-label={tr('Mercado')}>
      <div className="awning">
        <button
          className="goBack"
          aria-label={tr(action ? 'Voltar' : 'Fechar mercado')}
          disabled={busy || !!gift}
          onClick={() => (action ? F(undefined) : close())}
        >
          {art('act13', 42)}
        </button>
        <h1>{tr('Mercado')}</h1>
        <div className="hCoins">
          {currencies.map((v, j) => (
            <button
              key={v}
              disabled={busy || !!gift}
              aria-label={tr(currencyNames[j] + ' ' + fmt(s[v]))}
              onClick={() => resource(j)}
            >
              {art(icons[j], 34)}
              <Amount value={s[v]} still={still} />
              <b>+</b>
            </button>
          ))}
        </div>
      </div>
      <div className="stalls" inert={!!action || !!gift}>
        <div
          className="railWrap"
          onTouchStart={(e) => (start.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const d = e.changedTouches[0].clientX - start.current
            if (Math.abs(d) > 36) M(d < 0)
          }}
        >
          <div className={'souk' + (more ? ' soukMore' : '')}>
            {labels.map((v, j) => (
              <button key={v} aria-pressed={cat === j} onClick={() => go(j)}>
                {art(images[j], 48)}
                <span>{tr(v)}</span>
              </button>
            ))}
          </div>
          <button
            className="railNext"
            aria-label={tr(more ? 'Categorias anteriores' : 'Mais categorias')}
            onClick={() => M(!more)}
          >
            {art('act13', 31)}
          </button>
        </div>
        <div className="shopScroll" key={cat}>
          {cat === 0 ? (
            <div className="marketFront">
              <button className="marketHero" onClick={() => F(eggItem(9))}>
                <div>
                  <small>{tr('Ovo em destaque')}</small>
                  <h2>Cosmora</h2>
                  {tr('Fênix Cósmica')}
                  <br />
                  {funds(market[9])}
                </div>
              </button>
              <div className="marketTrips">
                {[0, 1, 2].map((j) => (
                  <button key={j} onClick={() => resource(j)}>
                    {art(catalog[6 * j + 3].art, 110)}
                    {tr(currencyNames[j])}
                  </button>
                ))}
              </div>
              {dailyBanner}
              <button className="marketRibbon" onClick={() => F(building(14))}>
                {art('furniture1', 129)}
                <div>
                  <small>{tr('Novidade na ilha')}</small>
                  <h2>{tr('Centro de treinamento')}</h2>
                  {tr('Arena PvP')}
                </div>
              </button>
            </div>
          ) : cat === 6 ? (
            <div className="marketFront">
              {dailyBanner}
              <p>{tr('Uma compra por dia na ilha. A seleção muda à meia-noite UTC.')}</p>
            </div>
          ) : (
            <>
              {cat === 2 && (
                <div className="subCategories">
                  {currencyNames.map((v, j) => (
                    <button aria-pressed={res === j} key={j} onClick={() => R(j)}>
                      {art(icons[j], 24)}
                      {tr(v)}
                    </button>
                  ))}
                </div>
              )}
              {cat === 3 && (
                <div className="subCategories">
                  {types.slice(0, 3).map((v, j) => (
                    <button aria-pressed={scale === j} key={j} onClick={() => S(j)}>
                      {tr(v.slice(8))}
                    </button>
                  ))}
                </div>
              )}
              {cat === 2 && res === 3 && (
                <div className="marketFront">
                  <button className="marketRibbon" onClick={() => open('Mapa')}>
                    {art('j2', 147)}
                    <div>
                      <h2>{tr('Essência')}</h2>
                      {tr('Ganhe em batalhas da campanha')}
                    </div>
                  </button>
                  <button className="hGold" onClick={() => open('Arena PvP')}>
                    {tr('Liga dos Guardiões')}
                  </button>
                </div>
              )}
              <div className="wares">
                {list.map((v) => (
                  <button
                    key={v.key}
                    className={'exhibit ' + (isEgg(v) ? 'rare' + tier[v.index] : '')}
                    onClick={() => F(v)}
                  >
                    {isEgg(v) ? (
                      <>
                        <Tier i={v.index} />
                        <span className="elementIcon">{art('r' + elements[v.index][0], 28)}</span>
                        <Pedestal i={v.index} />
                      </>
                    ) : (
                      art(v.key, 180)
                    )}
                    <strong>{tr(v.name)}</strong>
                    {cat === 3 && <small>{tr(v.info)}</small>}
                    <small>{tr(v.locked || details(v))}</small>
                    {funds(v.price, v.pay)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {action && (
        <div className="inspection">
          <div className="hShow">
            {isEgg(action) ? (
              <>
                <Pedestal i={action.index} />
                <div className="hBaby">{art(sprite(action.index, 6), 146)}</div>
              </>
            ) : (
              art(action.key, 205)
            )}
          </div>
          <h2>{tr(action.name)}</h2>
          {isEgg(action) && <Tier i={action.index} />}
          <p>{tr(action.info)}</p>
          {action.op !== 'exchange' && (
            <strong>
              {tr(isEgg(action) ? 'Incubação · ' : '')}
              {tr(details(action))}
            </strong>
          )}
          <span>
            {tr('Seu saldo')} {funds(balance, action.pay)}
          </span>
          {reason && <strong>{tr(reason)}</strong>}
          <button className="hGold" disabled={busy || !!reason} onClick={() => commit(action)}>
            {tr(action.op === 'build' ? 'Posicionar' : isEgg(action) ? 'Comprar' : 'Trocar')}{' '}
            {art(icons[action.pay], 24)} {fmt(action.price)}
          </button>
          {reason && (
            <button
              className="hPlain"
              onClick={() =>
                action.locked === 'Fila de ovos cheia' ? open('Incubadora') : resource(action.pay)
              }
            >
              {tr(action.locked === 'Fila de ovos cheia' ? 'Abrir incubadora' : 'Recursos')}
            </button>
          )}
          <button className="hPlain" disabled={busy} onClick={() => F(undefined)}>
            {tr('Voltar à loja')}
          </button>
        </div>
      )}
      {gift && (
        <div className="inspection won">
          {art(gift.key, 220)}
          <h2>{tr(gift.title)}</h2>
          {gift.currency === undefined && <p>{tr('Enviado à incubadora')}</p>}
        </div>
      )}
      {quality.particles > 0 && quality.animations && <Dust {...{ gift, still }} />}
    </div>
  )
}
