'use client'
import { tr, locale } from '../game/i18n'
import { quality, dust, curtain, version } from '../game/quality'
import { later, cancel } from '../game/clock'
import { url as asset } from '../game/media'
import { Practice } from './Practice'
import { useRef, useEffect, useState, type ReactNode } from 'react'
import { type Island, type Building, grid, sector, sectors, center } from '../game/island'
import { journal, chapters, chapterAt, tip, instruction, ends } from '../game/academy'
import { type Send, art } from './Care'
import { achievements, statistics, discoveries } from '../game/journey'
import { names, sprite, stage } from '../game/lore'
import { portrait } from '../game/bamboo'
import { img, ready, sound, shadow } from '../game/care'
import { resident } from '../game/pasture'
import { roam, residentArt } from '../game/motion'
import { Amount } from './BuildingDock'
export type Identity = { name: string; photo?: string }
export type RealmProps = {
  s: Island
  busy: boolean
  now: number
  still: boolean
  send: Send
  open: (v: string) => void
  close: () => void
  b?: Building
}
export function Balance({ s, still }: { s: Island; still: boolean }) {
  return (
    <div className="balance">
      {[s.gold, s.food, s.gems, s.essence].map((v, i) => (
        <span key={i} aria-label={tr(['Ouro', 'Alimentos', 'Gemas', 'Essência'][i])}>
          {art(['u0', 'u1', 'u2', 'j2'][i], 30)}
          <Amount value={v} still={still} />
        </span>
      ))}
    </div>
  )
}
export function Realm({
  title,
  bg,
  children,
  back,
  right,
  s,
  still,
}: {
  title: string
  bg: string
  children: ReactNode
  back: () => void
  right?: ReactNode
  s: Island
  still: boolean
}) {
  return (
    <div className={'realm ' + bg} style={{ backgroundImage: 'url(' + asset(bg) + ')' }}>
      <div className="motes">
        {Array.from({ length: dust(journal(s).flags[5] ? 22 : 6) }, (_, i) => (
          <i key={i} style={{ left: ((i * 83) % 99) + '%', animationDelay: -i * 0.83 + 's' }} />
        ))}
      </div>
      <div className="realmTop">
        <Balance s={s} still={still} />
        <div className="row">
          <button aria-label={tr('Voltar ao reino')} className="medal" onClick={back}>
            {art('act13', 33)}
          </button>
          <h1>{title}</h1>
          {right || <span style={{ width: 44 }} />}
        </div>
      </div>
      {children}
    </div>
  )
}
export function Actor({
  i,
  l = 1,
  still = false,
  move = false,
}: {
  i: number
  l?: number
  still?: boolean
  move?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const fixed = still || !quality.creatures
    const cv = ref.current!,
      g = cv.getContext('2d')!,
      a = img(move ? residentArt(i, l) : sprite(i, l))
    let frame = 0
    const render = (ms: number) => {
      frame = later(render)
      if (document.hidden || !ready(a)) return
      const t = ms / 1000
      const r = roam(i, l, 6, 0, 1, t, 1, fixed, quality.play)
      r.x = 0
      r.y = 0
      r.face = 1
      r.turning = 0
      r.jump = 0
      r.sleep = 0
      const w = Math.min(428, (355 * a.naturalWidth) / a.naturalHeight)
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cv.width, cv.height)
      g.scale(cv.width / 520, cv.height / 420)
      g.imageSmoothingEnabled = quality.aa
      g.translate(260, 380)
      if (move || i !== 0) {
        if (!move) {
          r.walk = r.lift = 0
          r.paws.forEach((p) => {
            p.x = p.lift = p.slope = p.tilt = 0
          })
        }
        g.scale(w / r.sz, w / r.sz)
        resident(g, { id: '', species: i, level: l, xp: 0 }, { x: 0, y: 0 }, r, fixed)
      } else {
        // Collection art has a different silhouette from a walking pose.
        shadow(g, 0, 0, w * 0.5)
        portrait(g, a, i, stage(l), w, (w * a.naturalHeight) / a.naturalWidth, r.local, r.blink)
      }
      if (fixed) cancel(frame)
    }
    frame = later(render)
    return () => cancel(frame)
  }, [i, l, move, still, version()])
  return (
    <canvas
      aria-label={names[i]}
      className="actor"
      ref={ref}
      width={[260, 338, 416, 520, 650][quality.resolution]}
      height={[210, 273, 336, 420, 525][quality.resolution]}
    />
  )
}
export function Owl({ still = false }: { still?: boolean }) {
  const [i, set] = useState(0)
  const fixed = still || !quality.animations || !quality.creatures || !quality.data
  useEffect(() => {
    if (fixed) return
    let n = 0
    const t = setInterval(() => {
      if (!curtain()) set([0, 1, 2, 1, 0, 1, 0, 0, 3, 0, 0, 1, 1, 0, 0, 0, 0, 0][n++ % 18])
    }, 210)
    return () => clearInterval(t)
  }, [fixed])
  return (
    <div className="oracle">
      {(fixed ? [0] : [0, 1, 2, 3]).map((k) => (
        <img
          key={k}
          alt={tr(k ? '' : 'Mestre Aurelion')}
          src={asset('aurel' + k)}
          style={{ opacity: fixed || i === k ? 1 : 0 }}
        />
      ))}
    </div>
  )
}
export function Tabs({ list, n, set }: { list: string[][]; n: number; set: (i: number) => void }) {
  return (
    <div className="rail">
      {list.map(([name, k], i) => (
        <button
          key={name}
          aria-pressed={i === n}
          onClick={() => {
            sound('magic')
            set(i)
          }}
        >
          {art(k, 43)}
          {tr(name)}
        </button>
      ))}
    </div>
  )
}
export function Academy(p: RealmProps & { topic?: number }) {
  const { s, send, busy, still, open, close } = p,
    j = journal(s),
    active = chapterAt(j.step)
  const [c, select] = useState(p.topic ?? Math.max(0, active)),
    [practice, tryIt] = useState(false),
    [gift, give] = useState('')
  const [name, k, bg] = chapters[c]
  const ribbon = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = ribbon.current,
      el = row?.children[c] as HTMLElement | undefined
    if (row && el)
      row.scrollLeft +=
        el.getBoundingClientRect().left -
        row.getBoundingClientRect().left +
        el.offsetWidth / 2 -
        row.clientWidth / 2
  }, [c, practice])
  const done = j.best >= ends[c],
    claimed = j.claims.includes(c),
    reveal = (t: string) => {
      give(t)
      sound('loot')
    }
  return (
    <Realm
      {...p}
      title={tr('Academia de Guardiões')}
      bg="library"
      back={() => (practice ? tryIt(false) : close())}
      right={
        <button className="medal" aria-label={tr('Configurações')} onClick={() => open('Configurações')}>
          {art('gear1', 36)}
        </button>
      }
    >
      <div className="realmScroll">
        <div className="counsel">
          <Owl still={still} />
          <div className="vellum">
            <b>{tr('Mestre Aurelion')}</b>
            <p>
              {tr(
                practice
                  ? 'Treino livre. O tempo passa mais rápido e o saldo da ilha fica intacto.'
                  : j.step === 15
                    ? 'Você conquistou o título Guardião do Arquipélago!'
                    : tip({ ...j, english: false }, c),
              )}
            </p>
          </div>
        </div>
        <div
          className="lesson"
          key={c}
          style={{
            backgroundImage: 'linear-gradient(0deg,#190e25ed,transparent 80%),url(' + asset(bg) + ')',
          }}
        >
          {practice ? (
            <Practice c={c} />
          ) : (
            <>
              <small>
                {tr('Capítulo')} {c + 1} ·{' '}
                {tr(done ? 'Concluído' : c === active ? 'Em curso' : 'Trilha bloqueada · Treino livre')}
              </small>
              <h2>{tr(name)}</h2>
              <progress max={ends[c] - (ends[c - 1] || 0)} value={Math.max(0, j.best - (ends[c - 1] || 0))} />
            </>
          )}
        </div>
        {practice ? (
          <button className="sealBtn" onClick={() => tryIt(false)}>
            {tr('Voltar aos capítulos')}
          </button>
        ) : (
          <>
            <div className="row">
              <button
                className="sealBtn bronze"
                onClick={() => {
                  tryIt(true)
                }}
              >
                {art(k, 35)}
                {tr('Praticar')}
              </button>
              {done && claimed && active === c ? (
                <button className="sealBtn" onClick={close}>
                  {tr('Continuar')}
                </button>
              ) : done ? (
                <button
                  className="sealBtn"
                  disabled={claimed || busy}
                  onClick={async () => {
                    if (await send({ op: 'learn', index: c })) reveal('+10 alimentos')
                  }}
                >
                  {art('u1', 33)}
                  {tr(claimed ? 'Resgatado' : 'Resgatar 10')}
                </button>
              ) : (
                <button
                  className="sealBtn"
                  disabled={busy}
                  onClick={async () => {
                    if (s.paused && !(await send({ op: 'pause' }))) return
                    close()
                  }}
                >
                  {tr('Continuar')}
                </button>
              )}
            </div>
            <div ref={ribbon} className="scrollStrip lessons">
              {chapters.map(([v, k, b], i) => (
                <button
                  key={i}
                  aria-pressed={c === i}
                  onClick={() => select(i)}
                  style={{
                    backgroundImage: 'linear-gradient(0deg,#170e22eb,transparent),url(' + asset(b) + ')',
                  }}
                >
                  {art(j.best >= ends[i] ? 'act14' : k, 48)}
                  {tr(v)}
                </button>
              ))}
            </div>
            <progress aria-label={tr('Jornada da Academia')} max={15} value={j.best} />
            <b>
              {j.best} {tr('de 15 ·')}{' '}
              {tr(j.step === 15 ? 'Graduação' : instruction({ ...j, english: false }))}
            </b>
          </>
        )}
      </div>
      {gift && (
        <button className="treasure" onClick={() => give('')}>
          {art('crop0-4', 155)}
          <h2>{tr(gift)}</h2>
          {tr('Continuar')}
        </button>
      )}
    </Realm>
  )
}
export function Profile(p: RealmProps & { player?: Identity }) {
  const { s, still, player, send, busy, close, open } = p,
    [tab, set] = useState(0),
    [id, avatar] = useState(s.avatar ?? 0),
    [f, frame] = useState(s.frame ?? 0),
    [t, title] = useState(s.honor ?? 0),
    [focus, setFocus] = useState(0)
  const list = achievements(s),
    owned = discoveries(s),
    level = Math.max(1, ...s.animals.filter((a) => a.species === id).map((a) => a.level))
  const [change, changed] = useState('')
  return (
    <Realm
      {...p}
      title={tr(['Perfil do Guardião', 'Salão de conquistas', 'Personalização', 'Minha jornada'][tab])}
      bg={tab === 1 ? 'hall' : 'sanctuary'}
      back={close}
      right={
        <button aria-label={tr('Configurações')} className="medal" onClick={() => open('Configurações')}>
          {art('u4', 30)}
        </button>
      }
    >
      <div className="realmScroll profile" key={tab}>
        {tab !== 1 && (
          <>
            <div className="ribbon">
              {art(list[f].icon, 40)}
              <div>
                {player?.name || tr('Guardião da Aurora')}
                <small>{tr(list[t]?.title)}</small>
              </div>
            </div>
            <div className={'effigy frame' + f}>
              {id === -1 && player?.photo ? (
                <img
                  className="portrait"
                  src={player.photo}
                  alt={tr('Perfil do Telegram')}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Actor i={Math.max(0, id)} l={level} still={still} />
              )}
            </div>
          </>
        )}
        {tab === 0 && (
          <>
            <div className="levelbar">
              {tr('Nível')} {s.level}
              <progress max={100} value={s.xp} />
              {s.xp} / 100
            </div>
            <div className="scrollStrip honors">
              {statistics(s).map(([label, n, k]) => (
                <div key={label}>
                  {art(k, 47)}
                  <strong>{tr(n)}</strong>
                  <small>{tr(label)}</small>
                </div>
              ))}
            </div>
            {s.joined ? (
              <small>
                {tr('Jornada iniciada em')} {new Date(s.joined).toLocaleDateString(locale())}
              </small>
            ) : null}
            {(!s.records || s.records.partial) && (
              <small>{tr('Histórico parcial para viagens, vitórias e nascimentos.')}</small>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <div className="hallgap" />
            <h2>{tr(list[focus].title)}</h2>
            <p>{tr(list[focus].desc)}</p>
            <div className="scrollStrip honors">
              {list.map((a, i) => (
                <button
                  aria-label={tr(a.title)}
                  key={i}
                  aria-pressed={focus === i}
                  onClick={() => setFocus(i)}
                >
                  <img className={a.ok ? '' : 'secret'} src={asset(a.icon)} width={76} height={76} alt="" />
                  {art('stands' + (i % 5), 88)}
                  {tr(a.ok ? 'Obtido' : 'Selado')}
                </button>
              ))}
            </div>
            <button
              className="sealBtn"
              disabled={!list[focus].ok}
              onClick={() => {
                title(focus)
                set(2)
              }}
            >
              {tr('Usar título')}
            </button>
          </>
        )}
        {tab === 2 && (
          <>
            <div className="scrollStrip mini">
              {[...owned, ...(player?.photo ? [-1] : [])].map((i) => (
                <button
                  key={i}
                  aria-label={names[i] || 'Telegram'}
                  aria-pressed={id === i}
                  onClick={() => avatar(i)}
                >
                  {i < 0 ? (
                    <img src={player?.photo} width={62} height={62} alt={tr('Telegram')} />
                  ) : (
                    art(sprite(i, 1), 63)
                  )}
                </button>
              ))}
            </div>
            <div className="scrollStrip mini">
              {list.slice(0, 6).map((a, i) => (
                <button
                  aria-label={tr(a.title)}
                  aria-pressed={i === f}
                  key={i}
                  onClick={() => {
                    changed(a.ok ? a.title : a.title + ' · ' + a.desc)
                    if (a.ok) frame(i)
                  }}
                >
                  <span className={a.ok ? '' : 'secret'}>{art(a.icon, 49)}</span>
                </button>
              ))}
            </div>
            <p>{tr(change || list[f].title)}</p>
            <button
              className="sealBtn"
              disabled={busy}
              onClick={async () => {
                if (await send({ op: 'profile', index: id, frame: f, honor: t })) {
                  sound('magic')
                  set(0)
                }
              }}
            >
              {tr('Equipar')}
            </button>
          </>
        )}
        {tab === 3 && (
          <div className="vellum">
            <h2>
              {tr('Nível')} {s.level} · {(s.level - 1) * 100 + s.xp} XP
            </h2>
            <progress value={s.xp} max={100} />
            <p>
              {100 - s.xp} {tr('XP para o próximo nível. Cada construção ou melhoria rende 5 XP.')}
            </p>
            <div className="row">
              {['b0', 'furniture0', 'furniture1'].map((k, i) => (
                <div key={i} className={s.level > i ? '' : 'secret'}>
                  {art(k, 61)}
                  <small>
                    {tr(['Fazenda', 'Armazém', 'Treinamento'][i])} · {i + 1}
                  </small>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <Tabs
        list={[
          ['Perfil', 'league0'],
          ['Conquistas', 'league2'],
          ['Personalizar', 'act3'],
          ['Jornada', 'u5'],
        ]}
        n={tab}
        set={(i) => {
          if (i !== 2) {
            avatar(s.avatar ?? 0)
            frame(s.frame ?? 0)
            title(s.honor ?? 0)
          }
          set(i)
        }}
      />
    </Realm>
  )
}
