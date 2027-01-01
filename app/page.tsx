'use client'
import { tr, locale } from '../game/i18n'
import './realms.css'
import { onLanguageChange, currentLanguage, activate } from '../game/i18n'
import { savedLanguage } from '../game/languages'
import { Academy, Owl, Profile, type Identity } from './Realm'
const Architect = lazy(() => import('./Architect').then((v) => ({ default: v.Architect })))
const Atlas = lazy(() => import('./Atlas').then((v) => ({ default: v.Atlas })))
const Codex = lazy(() => import('./Atlas').then((v) => ({ default: v.Codex })))
const Farm = lazy(() => import('./Farm').then((v) => ({ default: v.Farm })))
import { journal, lessons, tip, instruction } from '../game/academy'
import { prefs } from '../game/care'
import { full, kingdom } from '../game/architect'
import { project, cells } from '../game/island'
import { useMemo, useState, useRef, useLayoutEffect, useEffect } from 'react'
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
import { names, el, elements, sprite } from '../game/lore'
import { img, sound } from '../game/care'
import { loadIsland } from '../game/painting'
import { BuildingDock, Amount } from './BuildingDock'
import { Scene, type Draft, type Hit } from '../game/scene'
import { type Action } from '../game/commands'
import { Care, art } from './Care'
const Hatchery = lazy(() => import('./Hatchery').then((v) => ({ default: v.Hatchery })))
const Market = lazy(() => import('./Market').then((v) => ({ default: v.Market })))
import { packs } from '../game/market'
const League = lazy(() => import('./League').then((v) => ({ default: v.League })))
const Adventure = lazy(() => import('./Adventure').then((v) => ({ default: v.Adventure })))
const Arena = lazy(() => import('./Adventure').then((v) => ({ default: v.Arena })))
import { headers, telegramPresence } from './boot'
import { lazy, Suspense, useSyncExternalStore, type CSSProperties } from 'react'
import {
  options,
  quality,
  watch,
  version,
  curtain,
  setSuspended,
  accountMotion,
  stats,
  probeScreen,
  configure,
} from '../game/quality'
import { request } from '../game/link'
import { startMedia, trimImages, observeTraffic, skin } from '../game/media'
import { Monitor } from './Monitor'
import './settings.css'
const Settings = lazy(() => import('./Settings'))
const fmt = (n: number) => n.toLocaleString(locale())
const price = (n: number) => (
  <span className="price">
    {art('u0', 23)}
    {fmt(n)}
  </span>
)
const coord = (p: Piece) => '(' + p.x + ', ' + p.y + ')'
const menus = ['Monstros', 'Construções']
const worlds = [
  'Perfil',
  'Academia',
  'Configurações',
  'Codex Mythica',
  'Arquipélago',
  'Expedições',
  'Fazenda',
  'Construir',
  'Expansão',
  'Explorar',
]
const themes = [
  '',
  'Construir',
  'Fazenda',
  '',
  'Incubadora',
  'Mapa',
  'Expedições',
  'Codex Mythica',
  'Expansão',
]
export default function Page() {
  useSyncExternalStore(watch, version, () => 0)
  const lang = useSyncExternalStore(onLanguageChange, currentLanguage, () => 'en' as const)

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
  const [graduated, graduate] = useState(false),
    [, tick] = useState(0),
    [player, identify] = useState<Identity>(),
    [pins, plan] = useState<Piece[]>([]),
    [vision, show] = useState(false),
    [zone, Zn] = useState(-1),
    [topic, lesson] = useState<number>(),
    [first, born] = useState<number>(),
    [intro, hint] = useState(-1)
  const arch = view === 'Construir' || view === 'Expansão'
  const projections = useMemo(
    () => (s && arch ? kingdom(s, pins) : { plans: [], paths: [] }),
    [s, arch, pins],
  )
  const j = s && journal(s),
    step = s?.paused ? -1 : (j?.step ?? -1)
  const preferred = j ? savedLanguage(j) : 'en'
  useEffect(() => {
    if (!s || lang === preferred) return
    void activate(preferred).catch(() => Y('O idioma não está disponível. Tente novamente.'))
  }, [preferred, !!s])
  const guideId = s?.buildings.find((t) =>
    step === 6
      ? t.kind === 3 && (!j?.planted || t.crop !== undefined)
      : [2, 3].includes(step)
        ? t.kind < 3
        : step === 10
          ? t.kind === 4
          : false,
  )?.id
  useEffect(() => {
    if (!guideId || step === 10 || !engine.current || view || petId || draft || clean || s?.fight) return
    const focus = s?.buildings.find((t) => t.id === guideId)
    if (focus) engine.current.frame(focus as Building, 172, 100)
  }, [step, guideId, view, petId, clean, !!draft, !!s?.fight])
  const incompat = !!(draft && s && !draft.id && arch && full(s, draft.piece.kind))
  const canvas = useRef<HTMLCanvasElement>(null),
    stocks = useRef<HTMLDivElement>(null),
    engine = useRef<Scene | null>(null),
    lock = useRef(false),
    clock = useRef(0),
    timer = useRef(0)
  const close = () => {
    V('')
    hint(-1)
    born(undefined)
    lesson(undefined)
    Zn(-1)
    B('')
    P('')
    C(-1)
    D(undefined)
  }
  const open = (v: string) => {
    const topic = view === 'Santuário da Origem' ? 4 : themes.indexOf(view)
    if (arch) engine.current?.focus()
    close()
    if (v === 'Academia' && topic > 0) lesson(topic)
    if (v === 'Construir') {
      show(false)
      Zn(-1)
    }
    if (v === 'Expansão') Zn(-1)
    V(v)
    if (v === 'Codex Mythica' && view === 'Incubadora') born(first)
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
    guideId: view || draft || sel || clean || s?.fight || petId ? undefined : guideId,
    arch: arch
      ? {
          plans: vision && view === 'Construir' ? projections.plans : [],
          paths: vision && view === 'Construir' ? projections.paths : [],
          zone: view === 'Expansão' ? zone : undefined,
          error: incompat ? 10 : draft ? reject(s!, draft.piece, draft.id) : 0,
        }
      : undefined,
    focus: sel,
    still,
    clean,
    off: !!(
      petId ||
      (worlds.includes(view) && !arch) ||
      view === 'Mapa' ||
      ['Incubadora', 'Mercado de Ovos', 'Mercado', 'Arena PvP'].includes(view) ||
      s?.fight
    ),
    clock: clock.current + performance.now() - Date.now(),
    hit: (h: Hit) => hit.current(h),
    move: (pos: { x: number; y: number }) =>
      D((d) => (d && !lock.current ? { ...d, piece: { ...d.piece, ...pos } } : d)),
  })
  useEffect(() => {
    void startMedia()
    probeScreen()
    img('isle')
    img('sky')
    const url = new URL(location.href)
    if (url.searchParams.has('leve')) {
      configure({ mode: 0, fps: 15, data: 0 })
      url.searchParams.delete('leve')
      history.replaceState(history.state, '', url)
    }
    if (
      process.env.NODE_ENV === 'development' &&
      slot !== 'vale' &&
      url.searchParams.get('ilha') === 'vale'
    ) {
      slotTo('vale')
      return
    }
    const c = new AbortController()
    L('Abrindo a ilha…')
    headers()
      .then((h) => request('/api/island?id=' + slot, { headers: h, signal: c.signal, cache: 'no-store' }))
      .then(async (r) => {
        const a = (await r.json()) as {
          clock: number
          state: Island
          player?: Identity
          catalog?: typeof packs
          error?: string
        }
        if (!a.state) throw Error(a.error || 'Ilha indisponível.')
        const offset = a.clock - performance.now()
        await Promise.all([
          loadIsland(a.state),
          activate(savedLanguage(journal(a.state))).catch(() => activate('en')),
        ])
        if (!c.signal.aborted) {
          clock.current = offset
          accountMotion(journal(a.state).flags[4])
          S(a.state)
          identify(a.player)
          U(journal(a.state).flags[4])
          if (a.catalog) prices(a.catalog)
          if (!a.state.fight) {
            const dst = ['arquiteto', 'perfil', 'arquipelago', 'expedicoes', 'codex', 'academia'].findIndex(
              (v) => url.searchParams.has(v),
            )
            if (url.searchParams.has('configuracoes') || url.searchParams.has('idioma')) V('Configurações')
            else if (dst >= 0)
              V(['Construir', 'Perfil', 'Arquipélago', 'Expedições', 'Codex Mythica', 'Academia'][dst])
            else if (url.searchParams.has('incubadora')) V('Incubadora')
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
    const stop = observeTraffic(),
      controller = new AbortController()
    let pending = false,
      retry = 0,
      last = 0
    const resume = async () => {
      if (curtain() || pending || lock.current || controller.signal.aborted) return
      pending = true
      try {
        const r = await request('/api/island?id=' + slot, {
          headers: await headers(),
          signal: controller.signal,
          cache: 'no-store',
        })
        const a = (await r.json()) as { clock: number; state?: Island; catalog?: typeof packs }
        if (r.ok && !controller.signal.aborted && !lock.current && a.state && Number.isFinite(a.clock)) {
          clock.current = a.clock - performance.now()
          if (a.catalog) prices(a.catalog)
          S((old) => (old && a.state!.version >= old.version ? a.state! : old))
        }
      } catch {
        retry = performance.now() + 12000
      } finally {
        pending = false
      }
    }
    const h = setInterval(() => {
      if (curtain()) return
      const now = performance.now()
      tick(now)
      if (now - last > 9000) {
        last = now
        trimImages()
      }
      if (stats.lost && navigator.onLine && now > retry) void resume()
    }, 500)
    const failed = () => {
      stats.lost = true
    }
    const detach = telegramPresence((v) => {
      setSuspended(v)
      if (!v) void resume()
    })
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('online', resume)
    window.addEventListener('offline', failed)
    window.addEventListener('pageshow', resume)
    const key = (e: KeyboardEvent) => {
      if (process.env.NODE_ENV === 'development' && e.shiftKey && e.code === 'KeyD') Z((v) => !v)
    }
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(h)
      stop()
      detach()
      window.removeEventListener('online', resume)
      window.removeEventListener('offline', failed)
      window.removeEventListener('pageshow', resume)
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
    // Deep link to the player's actual habitat. No test pets or progress changes.
    if (new URLSearchParams(location.search).has('bamboo') && !s.fight) {
      const pet = s.animals.find((a) => a.species === 0 && a.home && a.id !== s.trip?.id)
      const home = pet && s.buildings.find((b) => b.id === pet.home)
      if (home) {
        const z = Math.min(5.2, o.w / (size[home.kind] * 29), o.h / 130)
        const p = center(home)
        o.focus({ x: p.x, y: p.y - 14 }, Math.max(o.normal(), z))
      }
    }
    return () => {
      o.dispose()
      engine.current = null
    }
  }, [loaded, slot])
  useLayoutEffect(() => {
    if (engine.current && s) engine.current.d = model()
  })
  useEffect(() => {
    if (!s) return
    const f = journal(s).flags
    Object.assign(prefs, { music: f[0], fx: f[1], hd: f[3], still: f[4], particles: f[5] })
    accountMotion(f[4])
    U(f[4])
  }, [s])
  useEffect(() => {
    if (!s || !arch || draft) return
    const o = engine.current
    if (view === 'Expansão' && zone >= 0) {
      const a = [
        [18, -5],
        [45, 18],
        [21, 45],
        [-5, 21],
      ][zone]
      o?.focus(project(a[0], a[1]), Math.min(o.w / 905, o.h / 730))
    } else if (vision || view === 'Expansão') o?.design(view === 'Expansão')
    else if (o) o.focus({ x: 768, y: 451 + 72 / o.normal() }, o.normal())
  }, [arch, view, vision, zone, !!draft, loaded])
  useEffect(() => {
    if (!s || s.paused || s.fight) return
    const k = themes.indexOf(view)
    if (view === 'Codex Mythica' && journal(s).step === 13 && !lock.current) {
      void send({ op: 'lesson', index: 4 })
      return
    }
    if (k > 0 && !journal(s).seen.includes(k) && !lock.current) {
      hint(k)
      void send({ op: 'present', index: k })
      const t = setTimeout(() => hint(-1), 4800)
      return () => clearTimeout(t)
    }
  }, [view, loaded])
  const maskMemo = useMemo(() => (s ? grid(s) : []), [s])
  const remaining = useMemo(() => (s && arch ? roads(s).length : 0), [s, arch])
  const style = { ...skin(), '--reader': options.size / 100 } as CSSProperties
  if (!s)
    return (
      <main className="loading" style={style}>
        {art('b1', 123)}
        <h2>Mythic Origins</h2>
        {tr(loading)}
        {options.mode !== 0 && (
          <button
            className="sealBtn"
            onClick={() => {
              const u = new URL(location.href)
              u.searchParams.set('leve', '1')
              location.replace(u)
            }}
          >
            {tr('Usar modo leve')}
          </button>
        )}
        {!loading.includes('…') && (
          <button className="cta" onClick={() => location.reload()}>
            {tr('Tentar novamente')}
          </button>
        )}
      </main>
    )
  const state = s,
    mask = maskMemo,
    count = s.buildings.filter((b) => b.kind < 3).length,
    occupied = mask.filter((c) => c.state === 1).length,
    free = mask.filter((c) => !c.state).length
  const b = s.buildings.find((t) => t.id === sel),
    pet = s.animals.find((a) => a.id === petId)
  const now = performance.now() + clock.current,
    err = incompat ? 10 : draft ? reject(s, draft.piece, draft.id) : 0,
    side = tile >= 0 ? sector(mask[tile].x, mask[tile].y) : -1
  const title = slot === 'vale' ? 'Vale dos Ventos' : 'Ilha da Aurora'
  async function send(action: Action) {
    if (lock.current) return null
    lock.current = true
    Q(true)
    try {
      const r = await request('/api/island?id=' + slot, {
        method: 'POST',
        headers: { ...(await headers()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, version: state.version, key: crypto.randomUUID() }),
      })
      const a = (await r.json()) as { state?: Island; catalog?: typeof packs; error?: string; clock: number }
      if (a.catalog) prices(a.catalog)
      if (a.state) {
        clock.current = a.clock - performance.now()
        S(a.state)
        if (!a.error) {
          if (journal(a.state).best === 15 && journal(state).best < 15) graduate(true)
          if (journal(a.state).step > journal(state).step) {
            sound('magic')
            if (!options.battery && journal(a.state).flags[2]) navigator.vibrate?.(18)
            toast(
              journal(a.state).step === 15
                ? 'Guardião do Arquipélago!'
                : 'Etapa concluída · ' + journal(a.state).step + '/15',
            )
          }
          if (action.op === 'birth' || action.op === 'hatch') {
            const added = a.state.animals.at(-1)
            if (added && !state.animals.some((t) => t.species === added.species)) born(added.species)
          }
          if (
            action.op === 'feed' &&
            !state.animals.some((t) => t.level >= 6) &&
            a.state.animals.some((t) => t.level >= 6) &&
            !state.paused
          )
            toast('Primeiro adulto! Com dois adultos de espécies diferentes, visite o Santuário.')
          if (action.op === 'build' && engine.current)
            engine.current.reveal = { id: a.state.buildings.at(-1)?.id, when: performance.now() }
        }
      }
      if (a.error) {
        toast(a.error)
        return null
      }
      return a.state ?? null
    } catch {
      stats.lost = true
      toast('Conexão instável. Conferindo a ação no servidor…')
      return null
    } finally {
      Q(false)
      lock.current = false
    }
  }
  function care(id: string) {
    close()
    P(id)
    if (step === 2 && state.animals.find((p) => p.id === id)?.species === 0)
      void send({ op: 'lesson', index: 3, id })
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
    if (arch && !draft && !lock.current) {
      if (h.zone !== undefined) {
        Zn(h.zone)
        return
      }
      if (h.plot !== undefined) {
        stage({ piece: projections.plans[h.plot] })
        return
      }
      const t = state.buildings.find((b) => b.id === h.id)
      if (t && view === 'Construir') stage({ piece: t, id: t.id })
      else if (h.pos && mask[key(h.pos.x, h.pos.y)]?.state === 3) {
        Zn(sector(h.pos.x, h.pos.y))
        V('Expansão')
      }
      return
    }
    if (view || pet || lock.current || clean || draft || state.fight) return
    if (h.zoom) {
      if (step === 1) void send({ op: 'lesson', index: h.zoom > 0 ? 1 : 2 })
      return
    }
    if (h.pan) {
      if (step === 0) void send({ op: 'lesson', index: 0 })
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
    if (!arch) close()
    else hint(-1)
    D({
      ...d,
      original:
        d.original ?? pins.find((t) => t.x === d.piece.x && t.y === d.piece.y && t.kind === d.piece.kind),
    })
    const o = engine.current!
    if (arch) {
      o.frame(d.piece as Building, 195, 90)
      return
    }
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
  function recommend(piece: Piece, alt = false) {
    const pos =
      projections.plans.find((t) => t.kind === piece.kind && t.element === piece.element) ||
      projections.plans.find((t) => t.kind === piece.kind)
    const spot = alt ? { x: piece.x > 18 ? 8 : 27, y: piece.y > 18 ? 7 : 28 } : pos || piece
    stage({
      piece: suggest(state, { ...piece, x: spot.x, y: spot.y }),
      original: alt ? draft?.original : undefined,
    })
  }
  function pin() {
    if (!draft || draft.id) return
    const piece = draft.piece
    const active = pins.filter((t) => t !== draft.original)
    if (full(state, piece.kind, active)) {
      toast('O plano já inclui todas as vagas deste tipo.')
      return
    }
    const here = new Set(cells(piece).map((t) => key(t.x, t.y)))
    if (active.some((t) => cells(t).some((v) => here.has(key(v.x, v.y))))) {
      toast('Outro plano ocupa esse espaço.')
      return
    }
    plan([...active, piece])
    show(true)
    D(undefined)
    toast('Planejado nesta sessão · Sem custo')
  }
  async function confirm() {
    const o = engine.current!
    if (view === 'Expansão' && zone >= 0) {
      if (await send({ op: 'unlock', index: zone })) {
        o.reveal = { zone, when: performance.now() }
        sound('magic')
        Zn(-1)
      }
      return
    }
    if (!draft || err) return
    const n = await send({
      op: draft.id ? 'move' : 'build',
      piece: draft.piece,
      id: draft.id,
      architect: arch,
    })
    if (!n) return
    sound('magic')
    D(undefined)
    if (arch) {
      plan(
        pins.filter(
          (t) =>
            !full(n, t.kind) && [0, 8].includes(reject({ ...n, gold: Infinity }, t)) && t !== draft.original,
        ),
      )
      toast(label(draft.piece) + ' na ilha.')
      return
    }
    close()
    o.focus(center(draft.piece))
    if (draft.returnTo) V(draft.returnTo)
    else toast(label(draft.piece) + ' na ilha.')
  }
  const common = { s, now, still, busy, send, open, close, b }

  return (
    <main
      style={style}
      lang={locale()}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={[
        still || !quality.animations ? 'reduced' : '',
        options.contrast ? 'contrast' : '',
        options.colors ? 'altColors' : '',
        !quality.particles ? 'noDust' : '',
        !quality.elements ? 'noElement' : '',
        options.noFlash ? 'gentle' : '',
        !options.labels ? 'iconsOnly' : '',
      ].join(' ')}
    >
      {options.meter && <Monitor />}
      {stats.lost && (
        <div role="status" className="relaying">
          {tr('Reconectando ao reino…')}
        </div>
      )}
      <canvas
        ref={canvas}
        aria-label={
          tr('Território de') +
          ' ' +
          tr(title) +
          '. ' +
          tr('Arraste para explorar. Faça uma pinça para ajustar o zoom.')
        }
      />
      <Suspense
        fallback={
          <div className="relaying" role="status">
            {tr('Abrindo cenário…')}
          </div>
        }
      >
        {arch ? (
          <Architect
            {...common}
            mode={view}
            plans={projections.plans}
            paths={remaining}
            kingdom={vision}
            toggle={() => show(!vision)}
            sectorId={zone}
            chooseSector={Zn}
            {...{ err, draft, confirm, pin, stage, recommend }}
            close={() => {
              close()
              engine.current?.focus()
            }}
            cancel={() => D(undefined)}
            step={(x, y) => {
              if (draft)
                D({ ...draft, piece: { ...draft.piece, x: draft.piece.x + x, y: draft.piece.y + y } })
            }}
            zoom={(f) => engine.current?.zoom(f)}
          />
        ) : clean ? (
          <button aria-label={tr('Voltar ao jogo')} className="orb leave" onClick={() => H(false)}>
            <Eye />
          </button>
        ) : (
          <div className={b ? 'hud choosing' : 'hud'} inert={!!(pet || s.fight || view)}>
            <header>
              <button
                className={'player frame' + (s.frame || 0)}
                aria-label={tr('Perfil do jogador')}
                onClick={() => open('Perfil')}
              >
                <span key={s.level} style={{ background: 'conic-gradient(#8bffbb ' + s.xp + '%,#593528 0)' }}>
                  {s.avatar === -1 && player?.photo ? (
                    <img alt="" src={player.photo} width={53} height={53} />
                  ) : (
                    art(sprite(Math.max(s.avatar ?? 0, 0), 1), 53)
                  )}
                  <b>{s.level}</b>
                </span>
                <strong>
                  {tr(title)}
                  <i>
                    <b style={{ width: s.xp + '%' }} />
                  </i>
                </strong>
              </button>
              <div className="stocks" ref={stocks}>
                {[s.gold, s.food, s.gems, s.essence].map((n, i) => (
                  <div key={i} aria-label={tr(['Ouro', 'Alimentos', 'Cristais Astrais', 'Essência'][i])}>
                    {art(['u0', 'u1', 'u2', 'j2'][i], 40)}
                    <Amount value={n} still={still} />
                  </div>
                ))}
              </div>
              <button
                className="orb"
                aria-label={tr('Academia de Guardiões')}
                onClick={() => open('Academia')}
              >
                {art('aurel0', 41)}
              </button>
            </header>
            <div className="tools">
              {!draft && (
                <button
                  aria-label={tr('Configurações')}
                  className="orb"
                  onClick={() => open('Configurações')}
                >
                  {art('gear1', 32)}
                </button>
              )}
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
                    className={step === 1 && i < 2 && !(j?.zoom! & (i + 1)) ? 'orb lit' : 'orb'}
                    aria-label={tr(
                      ['Aproximar', 'Afastar', 'Centralizar', 'Visão geral', 'Ver sem comandos'][i],
                    )}
                    onClick={() => {
                      const o = engine.current!
                      if (i < 2) {
                        o.zoom(i ? 0.81 : 1.24)
                        hit.current({ zoom: i ? -1 : 1 })
                      } else if (i === 2) o.focus()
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
                    <span>
                      {count} {tr('habitats')}
                    </span>
                  </button>
                  <button className={step === 14 ? 'lit' : ''} onClick={() => open('Arquipélago')}>
                    {art('u5', 56)}
                    <span>{tr('Arquipélago')}</span>
                  </button>
                  <button onClick={() => open('Arena PvP')}>
                    {art('league2', 60)}
                    <span>{tr('Arena PvP')}</span>
                  </button>
                </div>
                {lessons[step] && (
                  <div className="mentor aurel">
                    <button aria-label={tr('Abrir Academia')} onClick={() => open('Academia')}>
                      <Owl still={still} />
                    </button>
                    <button
                      className="nextLesson"
                      onClick={() => {
                        const home = state.animals.find((a) => a.species === 0)
                        if ([2, 7, 8].includes(step) && home) return care(home.id)
                        if ([3, 6].includes(step) && guideId) {
                          B(guideId)
                          if (step === 6) V('Fazenda')
                          return
                        }
                        const v = [
                          '',
                          '',
                          '',
                          '',
                          'Construir',
                          'Construir',
                          '',
                          '',
                          '',
                          'Mercado de Ovos',
                          'Incubadora',
                          'Mapa',
                          'Expedições',
                          'Codex Mythica',
                          'Arquipélago',
                        ][step]
                        if (v) open(v)
                        else open('Academia')
                      }}
                    >
                      <small>Aurelion · {step + 1}/15</small>
                      {tr(instruction({ ...j!, english: false }))}
                    </button>
                    <button aria-label={tr('Pular treinamento')} onClick={() => send({ op: 'pause' })}>
                      {tr('Pular')}
                    </button>
                  </div>
                )}
                <nav>
                  {['Construir', 'Monstros', 'Batalhas', 'Explorar', 'Mercado'].map((v, i) => (
                    <button
                      className={
                        ([2, 7, 8, 10, 13].includes(step) && i === 1) ||
                        ([4, 5].includes(step) && i === 0) ||
                        (step === 9 && i === 4) ||
                        (step === 11 && i === 2) ||
                        (step === 12 && i === 3)
                          ? 'lit'
                          : ''
                      }
                      key={v}
                      aria-label={tr(v)}
                      onClick={() => open(i === 3 ? 'Expedições' : i === 2 ? 'Mapa' : v)}
                    >
                      {art(['u4', 'u8', 'j0', 'u6', 'j1'][i], i === 2 ? 68 : 53)}
                      {tr(v)}
                    </button>
                  ))}
                </nav>
              </>
            )}
            {draft && (
              <section className="tray">
                <div role="status" className={'warning ' + (err ? 'bad' : '')}>
                  {tr(reasons[err])}
                </div>
                <strong>{tr(label(draft.piece))}</strong>
                <div className="arrows">
                  {[
                    [0, -1],
                    [-1, 0],
                    [1, 0],
                    [0, 1],
                  ].map(([x, y], i) => (
                    <button
                      aria-label={tr(['Cima', 'Esquerda', 'Direita', 'Baixo'][i])}
                      key={i}
                      onClick={() =>
                        D({ ...draft, piece: { ...draft.piece, x: draft.piece.x + x, y: draft.piece.y + y } })
                      }
                    >
                      {art(i === 1 ? 'act13' : 'act15', 30)}
                    </button>
                  ))}
                </div>
                <button aria-label={tr('Cancelar')} onClick={close}>
                  <X />
                </button>
                <button
                  className="cta"
                  aria-label={tr('Confirmar')}
                  disabled={!!err || busy}
                  onClick={confirm}
                >
                  {art('act14', 26)}
                  {tr('Confirmar')} {!draft.id && price(cost[draft.piece.kind])}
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
                  {tr(mask[tile].state === 2 ? 'Remover rocha' : 'Liberar ' + sectors[side])}{' '}
                  {price(mask[tile].state === 2 ? 15 : 120)}
                </button>
                <button onClick={close}>{art('act12', 32)}</button>
              </section>
            )}
          </div>
        )}
        {!s.fight && (
          <>
            {view === 'Perfil' && <Profile {...common} player={player} />}
            {view === 'Configurações' && <Settings {...common} player={player} />}
            {view === 'Academia' && <Academy {...common} topic={topic} />}
            {['Explorar', 'Expedições', 'Arquipélago'].includes(view) && (
              <Atlas
                {...common}
                travel={view !== 'Arquipélago'}
                expand={() => {
                  open('Expansão')
                  if (step === 14 && s.unlocked.length === 4) void send({ op: 'lesson', index: 5 })
                }}
                visit={() => {
                  close()
                  engine.current?.design()
                }}
              />
            )}
            {view === 'Fazenda' && (
              <Farm
                {...common}
                locate={(t) => {
                  close()
                  B(t.id)
                }}
              />
            )}
            {view === 'Codex Mythica' && <Codex {...common} first={first} />}
            {graduated && (
              <div className="graduation" role="dialog" aria-label={tr('Graduação')}>
                <Owl still={still} />
                <h1>{tr('Guardião do Arquipélago')}</h1>
                <b>{tr('Você concluiu os nove capítulos!')}</b>
                <p>{tr('Seu novo título está no Salão de conquistas.')}</p>
                <button
                  className="sealBtn"
                  onClick={() => {
                    graduate(false)
                    open('Perfil')
                  }}
                >
                  {tr('Ver perfil')}
                </button>
                <button
                  className="bronze sealBtn"
                  onClick={() => {
                    graduate(false)
                    open('Academia')
                  }}
                >
                  {tr('Ver recompensas')}
                </button>
              </div>
            )}
            {intro >= 0 && (
              <button className="coach" onClick={() => hint(-1)}>
                <Owl still={still} />
                {tr(tip({ ...j!, english: false }, intro))}
              </button>
            )}
          </>
        )}
        {menus.includes(view) && (
          <div
            className="veil"
            onClick={(e) => {
              if (e.target === e.currentTarget) close()
            }}
          >
            <section className="sheet" role="dialog" aria-label={tr(view)}>
              <div className="head">
                <h1>{tr(view)}</h1>
                <button aria-label={tr('Fechar')} onClick={close}>
                  <X />
                </button>
              </div>
              <div className="body">
                {view === 'Monstros' && (
                  <>
                    <div className="tabs">
                      <button onClick={() => open('Codex Mythica')}>Codex Mythica</button>
                      <button onClick={() => V('Santuário da Origem')}>{tr('Cruzar')}</button>
                      <button onClick={() => V('Incubadora')}>
                        {tr('Ovos ·')} {s.eggs.length}
                      </button>
                    </div>
                    <div className="inventory">
                      {s.animals
                        .slice()
                        .sort((a, b) => +!!b.favorite - +!!a.favorite)
                        .map((a) => (
                          <button className="slot" key={a.id} onClick={() => care(a.id)}>
                            {art(sprite(a.species, a.level), 105)}
                            <strong>
                              {a.nickname || names[a.species]} {tr('· Nv.')} {a.level}
                            </strong>
                            <small>
                              {tr(el[elements[a.species][0]])} · {tr(a.home ? 'Alojado' : 'Reserva')}
                            </small>
                          </button>
                        ))}
                    </div>
                  </>
                )}
                {view === 'Construções' && (
                  <>
                    <p>
                      {count} {tr('habitats ·')} {s.animals.length} {tr('criaturas')}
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
                          <strong>{tr(label(t))}</strong>
                          <small>
                            {tr('Nv.')} {t.level}
                          </small>
                        </button>
                      ))}
                    {tr('Caminhos ·')} {s.buildings.filter((t) => t.kind === 10).length}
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
          !worlds.includes(view) &&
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
      </Suspense>
      {process.env.NODE_ENV === 'development' && debug && (
        <aside>
          Núcleo 40 × 40 · Com setores 60 × 60
          <br />
          Total {mask.length} · Interior 1.600
          <br />
          Livres {free} · Ocupadas {occupied} · Bloqueadas {mask.length - free - occupied}
          <br />
          {tr('Habitats')} {count}/{limit} · Rev. {s.version}
          <br />
          {tr(draft ? coord(draft.piece) + ' ' + reasons[err] : b ? coord(b) : 'Sem seleção')}
          {types.map((n, i) => (
            <div key={i}>
              {tr(n)} {size[i]} × {size[i]}
            </div>
          ))}
        </aside>
      )}
      {msg && (
        <div className="toast" role="status">
          {tr(msg)}
        </div>
      )}
    </main>
  )
}
