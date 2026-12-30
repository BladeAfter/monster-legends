'use client'
import { tr, locale } from '../game/i18n'
import { useState } from 'react'
import type { Island, Pet } from '../game/island'
import {
  adultLevel,
  availableParents,
  breedCost,
  breedingReason,
  eggLimit,
  formingEgg,
  formTime,
} from '../game/breeding'
import { names, odds, sprite, secs } from '../game/lore'
import { art, type Send } from './Care'
import { sound } from '../game/care'
export function Sanctuary({
  s,
  busy,
  send,
  now,
  open,
  care,
  pair,
  setPair,
}: {
  s: Island
  busy: boolean
  send: Send
  now: number
  open: (k: string) => void
  care: (id: string) => void
  pair: string[]
  setPair: (p: string[]) => void
}) {
  const available = availableParents(s)
  const parents = pair.flatMap((id) => available.filter((a) => a.id === id))
  const [meal, fed] = useState('')
  const reason = breedingReason(s, parents, now),
    blocked = s.eggs.length >= eggLimit || !!formingEgg(s, now)
  const select = (p: Pet) => {
    const ids = parents.map((a) => a.id)
    if (ids.includes(p.id)) setPair(ids.filter((i) => i !== p.id))
    else setPair([...ids.slice(-1), p.id])
  }
  const breed = async () => {
    if (reason || busy) return
    sound()
    const n = await send({ op: 'breed', ids: parents.map((a) => a.id) })
    if (n) open('Encontro')
  }
  const feed = async (p: Pet) => {
    sound()
    const n = await send({ op: 'feed', id: p.id })
    if (!n) return
    fed(p.id)
    sound(p.level === 2 || p.level === 5 ? 'magic' : 'bite')
  }
  const short = parents.filter((p) => p.level < adultLevel && s.food < p.level * 10)
  const candidates = s.animals
    .slice()
    .sort(
      (a, b) =>
        Number(available.includes(b)) - Number(available.includes(a)) ||
        Number(b.level >= adultLevel) - Number(a.level >= adultLevel),
    )
  return (
    <div className="nest">
      <div className="nestTop">
        <div className="nestWallet">
          {art('u0', 22)}
          {s.gold.toLocaleString(locale())}
          {art('u1', 22)}
          {s.food.toLocaleString(locale())}
          <button onClick={() => open('Incubadora')}>
            {art('act7', 27)}
            {tr('Ovos')} {s.eggs.length}/{eggLimit}
          </button>
        </div>
        <div className="pair">
          {[0, 1].map((i) => {
            const p = parents[i]
            return p ? (
              <div key={p.id}>
                <button
                  aria-label={tr('Retirar ' + names[p.species])}
                  disabled={busy}
                  onClick={() => select(p)}
                >
                  <span key={p.level} className={meal === p.id ? 'eating' : ''}>
                    {art(sprite(p.species, p.level), 83)}
                  </span>
                  <span>
                    {p.nickname || names[p.species]} {tr('· Nv.')} {p.level}
                  </span>
                </button>
                {p.level < adultLevel ? (
                  <button
                    className="portion"
                    aria-label={tr('Alimentar ' + names[p.species])}
                    disabled={busy || short.includes(p)}
                    onClick={() => feed(p)}
                  >
                    {tr('Alimentar')} {art('u1', 21)}
                    {p.level * 10}
                  </button>
                ) : (
                  <small>
                    {art('act14', 19)} {tr('Adulto')}
                  </small>
                )}
              </div>
            ) : (
              <div key={'empty' + i}>
                {art('act4', 51)}
                <small>
                  {tr('Escolha a')} {i + 1}
                  {tr('ª criatura')}
                </small>
              </div>
            )
          })}
          {art('act8', 40)}
        </div>
        <div className="nestHint" role="status">
          {tr(
            short.length && !blocked
              ? 'Alimentos insuficientes. Colha na fazenda.'
              : reason || 'Par compatível · Formação em ' + secs(formTime),
          )}
        </div>
        {blocked ? (
          <button className="forge" onClick={() => open('Incubadora')}>
            {tr('Ver fila de ovos')}
          </button>
        ) : (
          <button className="forge" disabled={!!reason || busy} onClick={breed}>
            {art('act8', 30)}
            {tr('Cruzar')} {art('u0', 24)}
            {breedCost}
          </button>
        )}
      </div>
      <div className="nestBody">
        {parents.length === 2 &&
          parents[0].species !== parents[1].species &&
          parents.every((p) => p.level >= adultLevel) && (
            <details>
              <summary>{tr('Chances das espécies')}</summary>
              {odds(parents[0].species, parents[1].species, parents[0].level + parents[1].level).map((o) => (
                <div key={o.i} className="record">
                  {names[o.i]} <b>{(100 * o.p).toFixed(2).replace('.', ',')}%</b>
                </div>
              ))}
            </details>
          )}
        <div className="nursery">
          {candidates.map((p) => {
            const away = s.trip?.id === p.id,
              homed = available.includes(p),
              active = parents.includes(p)
            return (
              <button
                key={p.id}
                aria-pressed={active}
                disabled={busy || away}
                onClick={() => (homed ? select(p) : care(p.id))}
              >
                {art(sprite(p.species, p.level), 62)}
                <span>{p.nickname || names[p.species]}</span>
                <small>{tr(away ? 'Em expedição' : !homed ? 'Escolher lar' : 'Nv. ' + p.level)}</small>
                {active && <i>{art('act14', 21)}</i>}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
