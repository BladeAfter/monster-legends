'use client'
import { useRef, useState, type ReactNode } from 'react'
import { attempt, exercise } from '../game/practice'
import { sectors } from '../game/island'
import { crops, names, sprite, skills, egg } from '../game/lore'
import { sound } from '../game/care'
import { art } from './Care'

export function Practice({ c }: { c: number }) {
  const [run, set] = useState(() => exercise(c)),
    [msg, tip] = useState(''),
    [offset, pan] = useState(0)
  const drag = useRef(0),
    { island: s, n, result, pic, choice } = run
  const farm = s.buildings.find((t) => t.kind === 3)!
  function step(i = 0) {
    try {
      const next = attempt(run, i)
      tip('')
      set(next)
      sound(next.result ? 'loot' : 'magic')
    } catch (error) {
      tip((error as Error).message)
    }
  }
  const option = (icon: string, label: string, i = 0, active = false) => (
    <button key={i} className="trialPick" aria-pressed={active} onClick={() => step(i)}>
      {art(icon, 78)}
      {label}
    </button>
  )
  const pair = (level: number) => [0, 1].map((i) => option(sprite(i, level), names[i], i, choice === i))
  const ok = (label: string) => (
    <button className="sealBtn" onClick={() => step()}>
      {art('act14', 30)}
      {label}
    </button>
  )
  let body: ReactNode
  if (result)
    body = (
      <>
        {art(pic, 104)}
        <b role="status">{result}</b>
        <button
          className="sealBtn"
          onClick={() => {
            set(exercise(c))
            pan(0)
          }}
        >
          Repetir
        </button>
      </>
    )
  else
    switch (c) {
      case 0:
        body =
          n < 2 ? (
            <>
              <b>{n ? 'Aproxime a ilha com o botão +.' : 'Arraste a ilha para o lado.'}</b>
              <div
                className="tryPan"
                onPointerDown={(e) => {
                  drag.current = e.clientX
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  if (!n && e.currentTarget.hasPointerCapture(e.pointerId))
                    pan(Math.max(-70, Math.min(70, e.clientX - drag.current)))
                }}
                onPointerUp={(e) => {
                  if (!n && Math.abs(e.clientX - drag.current) > 25) step()
                }}
              >
                <div style={{ translate: offset + 'px' }}>{art('isle', 139)}</div>
              </div>
              {n ? (
                <>
                  <div className="pinch" aria-hidden>
                    <i />
                    <i />
                  </div>
                  <button aria-label="Aproximar" className="medal" onClick={() => step()}>
                    +
                  </button>
                </>
              ) : (
                <button
                  className="bronze sealBtn"
                  onClick={() => {
                    pan(45)
                    step()
                  }}
                >
                  Mover para a direita
                </button>
              )}
            </>
          ) : n === 2 ? (
            <>
              <b>Encontre Bamboo</b>
              <div className="row">
                {[0, 1].map((i) => (
                  <button key={i} onClick={() => (i ? tip('Procure o panda.') : step())}>
                    {art(sprite(i, 1), 112)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            option('act0', 'Coletar ouro')
          )
        break
      case 1: {
        const select = (v: number) => {
          tip('')
          set({ ...run, choice: v, n: 1 })
        }
        body = (
          <>
            <b>Leve o santuário ao terreno livre.</b>
            <div
              className="plots"
              onPointerUp={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                if (e.clientX >= r.left && e.clientX <= r.right)
                  select(e.clientX < r.left + r.width / 2 ? 0 : 13)
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                const r = e.currentTarget.getBoundingClientRect()
                select(e.clientX - r.x < r.width / 2 ? 0 : 13)
              }}
            >
              {[0, 13].map((i) => (
                <button
                  className={choice === i ? (i ? 'free' : 'taken') : ''}
                  key={i}
                  onClick={() => select(i)}
                >
                  {art(i ? 'isle' : 'land0', 105)}
                  {choice === i && <span>{art('b2', 75)}</span>} {i ? 'Livre' : 'Ocupado'}
                </button>
              ))}
            </div>
            {n ? (
              ok('Confirmar posição')
            ) : (
              <button className="bronze sealBtn" onClick={() => select(0)}>
                {art('b2', 41)} Escolher santuário
              </button>
            )}
          </>
        )
        break
      }
      case 2:
        body = !n ? (
          <>
            <b>Escolha o que plantar.</b>
            <div className="row">{[0, 1].map((i) => option('crop' + i + '-4', crops[i].name, i))}</div>
          </>
        ) : (
          <>
            <div className="sprout" key={n}>
              {(n === 1 ? [0, 1, 2, 3] : [4]).map((j, i) => (
                <span key={i} style={{ animationDelay: i * 0.4 + 's' }}>
                  {art('crop' + farm.crop + '-' + j, 93)}
                </span>
              ))}
            </div>
            {ok(n === 1 ? 'Avançar até amadurecer' : 'Colher')}
          </>
        )
        break
      case 3:
        body = (
          <>
            <b>Bamboo · Nível {s.animals[0].level} de 3</b>
            <div key={n} className="biteTest">
              {art(sprite(0, 1), 106)}
              <i>{art('u1', 35)}</i>
            </div>
            <button className="sealBtn" onClick={() => step()}>
              {art('u1', 30)}Alimentar · {10 * s.animals[0].level}
            </button>
          </>
        )
        break
      case 4:
        body =
          n < 2 ? (
            <>
              <b>{n ? 'Escolha um adulto de outra espécie.' : 'Escolha o primeiro adulto.'}</b>
              <div className="row">{pair(6)}</div>
              <small>Santuário · Ambos no nível 6</small>
            </>
          ) : (
            <>
              <div className={n === 3 ? 'splitEgg' : ''}>{art(egg(s.eggs[0].species), 100)}</div>
              {ok(n === 2 ? 'Incubar no ninho livre' : 'Nascer')}
            </>
          )
        break
      case 5:
        body =
          n === 0 ? (
            <>
              <b>Escolha o alvo de Aquaris.</b>
              <div className="row">{pair(3)}</div>
              <small>Água é forte contra Fogo.</small>
            </>
          ) : (
            <>
              <div className="row">
                {art(sprite(2, 3), 86)}
                {art('r2', 34)}
                {art(sprite(choice, 3), 86)}
              </div>
              <div className="row">
                {skills[2].map((v, i) => (
                  <button key={i} className="sealBtn" onClick={() => step(i)}>
                    {v}
                  </button>
                ))}
              </div>
            </>
          )
        break
      case 6:
        body = n ? (
          <>
            {art('u5', 86)}
            {ok('Recolher após 30 min')}
          </>
        ) : (
          <>
            <b>Quem vai ao Bosque Esmeralda?</b>
            <div className="row">{pair(1)}</div>
          </>
        )
        break
      case 7:
        body = n ? (
          <>
            <b>Identifique a forma adulta.</b>
            <div className="row">
              {[3, 6, 1].map((l) => option(sprite(choice, l), names[choice], l === 3 ? 1 : l === 6 ? 2 : 0))}
            </div>
          </>
        ) : (
          <>
            <b>Escolha uma espécie do Codex.</b>
            <div className="row">{pair(1)}</div>
          </>
        )
        break
      case 8:
        body = n ? (
          <>
            {art('isle', 93)}
            <b>{sectors[choice]} · 120 de ouro</b>
            {ok('Liberar setor')}
          </>
        ) : (
          <>
            <b>Desfaça a névoa de um setor.</b>
            <div className="zones">
              {sectors.map((v, i) => (
                <button key={i} onClick={() => step(i)}>
                  {art('j2', 38)}
                  {v}
                </button>
              ))}
            </div>
          </>
        )
        break
    }
  return (
    <div className="exercise">
      {body}
      {msg && <b role="alert">{msg}</b>}
    </div>
  )
}
