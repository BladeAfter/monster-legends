'use client'
import { tr } from '../game/i18n'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { locales, codes, type Language, languageTag } from '../game/languages'
import { language, preload, activate } from '../game/i18n'
import { journal, settings } from '../game/academy'
import { type Identity, type RealmProps, Actor } from './Realm'
import { art } from './Care'
import { weight } from './Monitor'
import {
  quality as q,
  options as o,
  names,
  networks,
  scale,
  limits,
  rates,
  recommended,
  channels,
  stats,
  configure,
  setProfile,
  tune,
  probeScreen,
  dust,
  profile,
  type Graphics,
  type Options,
} from '../game/quality'
import { cacheReport, canCache, purge, download, bundle, trimImages } from '../game/media'
const tabs = [
  'Gráficos',
  'Desempenho',
  'Internet e dados',
  'Áudio',
  'Controles',
  'Interface',
  'Acessibilidade',
  'Idioma',
  'Conta',
]
const detail = ['Mínima', 'Baixa', 'Média', 'Alta', 'Máxima']
const levels: [keyof Graphics, string, string[]][] = [
  ['resolution', 'Resolução interna', scale.map((v) => v + '%')],
  ['textures', 'Texturas', limits.map((v) => v + ' px')],
  ['models', 'Modelos', ['Leves', 'Articulados', 'Detalhados']],
  ['shadows', 'Sombras', ['Sem', 'Simples', 'Altas', 'Máximas']],
  ['distance', 'Distância dos detalhes', detail],
  ['particles', 'Partículas', ['Sem', 'Poucas', 'Médias', 'Altas', 'Máximas']],
  ['water', 'Água', ['Estática', 'Leve', 'Média', 'Alta', 'Máxima']],
  ['creatures', 'Animação das criaturas', ['Parada', 'Simples', 'Completa']],
  ['battle', 'Efeitos de combate', ['Sem', 'Leves', 'Completos']],
]
const switches: [keyof Graphics, string][] = [
  ['falls', 'Cachoeiras'],
  ['clouds', 'Nuvens'],
  ['leaves', 'Vegetação ao vento'],
  ['play', 'Brincadeiras e interações'],
  ['reflections', 'Reflexos'],
  ['lighting', 'Iluminação dinâmica'],
  ['bloom', 'Brilho mágico'],
  ['aa', 'Suavização de imagens'],
  ['post', 'Pós-processamento'],
  ['weather', 'Clima'],
  ['elements', 'Energia elemental'],
  ['cinema', 'Cinemáticas'],
  ['shake', 'Tremor de câmera'],
  ['animations', 'Animações da interface'],
  ['decor', 'Decorações do cenário'],
  ['damage', 'Dano animado'],
]
function Toggle({
  title,
  on,
  change,
  disabled = false,
}: {
  title: string
  on: boolean
  change: () => void
  disabled?: boolean
}) {
  return (
    <button className="rune" role="switch" aria-checked={on} disabled={disabled} onClick={change}>
      {tr(title)}
      <i />
    </button>
  )
}
function Slider({
  title,
  value,
  change,
  min = 0,
  max = 100,
}: {
  title: string
  value: number
  change: (v: number) => void
  min?: number
  max?: number
}) {
  return (
    <label className="dial">
      {tr(title)}
      <output>{value}%</output>
      <input
        type="range"
        aria-label={tr(title)}
        min={min}
        max={max}
        step={5}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  )
}
function OptionsRow({
  label,
  values,
  current,
  change,
}: {
  label: string
  values: string[]
  current: number
  change: (i: number) => void
}) {
  return (
    <div className="stepper">
      <span>{tr(label)}</span>
      <button disabled={!current} aria-label={tr('Diminuir ' + label)} onClick={() => change(current - 1)}>
        ‹
      </button>
      <b>{tr(values[current])}</b>
      <button
        disabled={current === values.length - 1}
        aria-label={tr('Aumentar ' + label)}
        onClick={() => change(current + 1)}
      >
        ›
      </button>
    </div>
  )
}
function Vault() {
  const [report, set] = useState<Awaited<ReturnType<typeof cacheReport>>>(),
    [status, notify] = useState(''),
    [ask, choose] = useState<number>(),
    [busy, lock] = useState(false)
  const job = useRef<AbortController | null>(null)
  useEffect(() => {
    if (canCache())
      void cacheReport()
        .then(set)
        .catch(() => notify('Armazenamento indisponível.'))
    return () => job.current?.abort()
  }, [])
  if (!report)
    return (
      <p>
        {tr(
          status ||
            (canCache() ? 'Consultando o acervo…' : 'Cache persistente indisponível neste navegador.'),
        )}
      </p>
    )
  const list = [bundle(false), bundle(true)]
  const names = ['Artes da ilha em HD', 'Trilha da incubadora', 'Remover texturas HD', 'Limpar cache de arte']
  async function apply(i: number) {
    const controller = (job.current = new AbortController())
    lock(true)
    choose(undefined)
    try {
      if (i < 2) {
        const entries = list[i].entries
        notify('Baixando…')
        await download(entries, controller.signal, (n) => notify(n + ' de ' + entries.length + ' arquivos'))
      } else {
        await purge(i === 2)
        trimImages(true)
      }
      notify('Acervo atualizado.')
    } catch {
      notify(
        controller.signal.aborted
          ? 'Download interrompido.'
          : 'Não foi possível concluir. Confira sua conexão e o espaço livre.',
      )
    } finally {
      set(await cacheReport().catch(() => undefined))
      lock(false)
    }
  }
  return (
    <>
      <h3>
        {tr('Acervo local ·')} {weight(report.bytes)}
      </h3>
      <p>
        {report.files} {tr('arquivos neste dispositivo. Seu reino fica no servidor.')}
      </p>
      {names.map((title, i) => (
        <button
          className="trade"
          key={title}
          disabled={busy || !(i < 2 ? list[i].bytes : i === 2 ? report.hd : report.bytes)}
          onClick={() => choose(i)}
        >
          {art(['gear0', 'gear3', 'gear5', 'gear2'][i], 31)}
          {tr(title)}
          <b>{weight(i < 2 ? list[i].bytes : i === 2 ? report.hd : report.bytes)}</b>
        </button>
      ))}
      {ask !== undefined && (
        <div className="verify">
          <strong>{tr(names[ask])}</strong>
          <p>
            {tr(
              ask < 2
                ? 'Baixar agora ' + weight(list[ask].bytes) + ' pela conexão atual?'
                : 'Os arquivos poderão ser baixados novamente.',
            )}
          </p>
          <button className="sealBtn" onClick={() => void apply(ask)}>
            {tr('Confirmar')}
          </button>
          <button onClick={() => choose(undefined)}>{tr('Cancelar')}</button>
        </div>
      )}
      <p role="status">{tr(status)}</p>
      {busy && (
        <button className="sealBtn" onClick={() => job.current?.abort()}>
          {tr('Cancelar download')}
        </button>
      )}
    </>
  )
}
function Languages({ send, busy }: Pick<RealmProps, 'send' | 'busy'>) {
  const [pending, set] = useState<Language>(),
    [status, notify] = useState('')
  async function change(code: Language) {
    if (busy || pending || language === code) return
    set(code)
    notify('Aguarde…')
    try {
      await preload(code)
      const result = await send({ op: 'language', language: code })
      if (result && journal(result).language === code) {
        await activate(code)
        notify('O idioma do jogo foi alterado.')
      } else notify('O idioma não está disponível. Tente novamente.')
    } catch {
      notify('O idioma não está disponível. Tente novamente.')
    } finally {
      set(undefined)
    }
  }
  return (
    <>
      <h3>{tr('Idioma do jogo')}</h3>
      <p role="status">{tr(status || 'O idioma será salvo na sua conta.')}</p>
      <div className="talents routes languages">
        {codes.map((code) => (
          <button
            key={code}
            aria-pressed={language === code}
            disabled={!!pending || busy}
            onClick={() => void change(code)}
            lang={languageTag(code)}
            dir="auto"
          >
            {locales[code]}
          </button>
        ))}
      </div>
    </>
  )
}
export default function Settings({ s, player, busy, send, close }: RealmProps & { player?: Identity }) {
  const [tab, go] = useState(() => (new URLSearchParams(location.search).has('idioma') ? 7 : 0)),
    [reset, confirm] = useState(false)
  const j = journal(s)
  const source = o.mode === 5 ? o.custom : profile(q.base)
  const toggle = (key: keyof Options, title: string) => (
    <Toggle key={key} title={title} on={!!o[key]} change={() => configure({ [key]: !o[key] })} />
  )
  const flag = (i: number) => (
    <Toggle
      title={settings[i]}
      on={j.flags[i]}
      disabled={busy}
      change={() => void send({ op: 'setting', index: i, auto: !j.flags[i] })}
    />
  )
  const slider = (key: 'sensitivity' | 'zoom' | 'size', title: string) => (
    <Slider
      title={title}
      value={o[key]}
      min={key === 'size' ? 90 : 40}
      max={key === 'size' ? 135 : 180}
      change={(v) => configure({ [key]: v })}
    />
  )
  useEffect(() => {
    if (tab === 1) probeScreen()
  }, [tab])
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => {
    pane.current?.previousElementSibling
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [])
  const hero = s.animals[0]
  let body: ReactNode
  switch (tab) {
    case 0:
      body = (
        <>
          <h3>{tr('Qualidade gráfica')}</h3>
          <div className="talents">
            {[6, 0, 1, 2, 3, 4, 5].map((i) => (
              <button key={i} aria-pressed={i === o.mode} onClick={() => setProfile(i)}>
                {tr(names[i])}
                {i < 5 && (
                  <small>
                    {scale[i]}% · {recommended[i]} FPS
                  </small>
                )}
              </button>
            ))}
          </div>
          <p>
            {tr(
              o.mode === 6
                ? 'O jogo ajusta os detalhes conforme o desempenho.'
                : 'Ajustes individuais ativam o perfil personalizado.',
            )}
          </p>
          <h3>{tr('Detalhes do mundo')}</h3>
          {levels.map(([key, label, values]) => (
            <OptionsRow
              key={key}
              current={+source[key]}
              values={values}
              label={label}
              change={(v) => tune({ [key]: v })}
            />
          ))}
          <h3>{tr('Ambiente e efeitos')}</h3>
          {switches.map(([key, title]) => (
            <Toggle key={key} title={title} on={!!source[key]} change={() => tune({ [key]: !source[key] })} />
          ))}
        </>
      )
      break
    case 1:
      body = (
        <>
          <h3>{tr('Limite de quadros')}</h3>
          <div className="talents">
            {rates.map((v) => (
              <button
                key={v}
                aria-pressed={o.fps === v}
                disabled={v > 60 && stats.display < v * 0.89}
                onClick={() => configure({ fps: v })}
              >
                {v} FPS
              </button>
            ))}
          </div>
          <p>
            {tr(stats.display ? 'Tela medida em cerca de ' + stats.display + ' Hz.' : 'Medindo a tela…')}{' '}
            {tr('O ritmo do jogo segue o servidor.')}
          </p>
          {toggle('battery', 'Economia de bateria')}
          <p>{tr('Limita a 20 FPS e reduz resolução, vibração e efeitos.')}</p>
          {o.mode === 6 ? (
            <p>{tr('Ajuste adaptativo ativo no modo automático.')}</p>
          ) : (
            toggle('adaptive', 'Ajuste adaptativo')
          )}
          {toggle('meter', 'Monitor de desempenho')}
          <p>
            {tr(
              'O monitor mede o último cenário ativo. Conta operações do Canvas e estima a memória de imagens decodificadas pelo motor.',
            )}
          </p>
        </>
      )
      break
    case 2:
      body = (
        <>
          <h3>{tr('Uso de internet')}</h3>
          <div className="talents routes">
            {[4, 0, 1, 2, 3].map((i) => (
              <button key={i} aria-pressed={o.data === i} onClick={() => configure({ data: i })}>
                {tr(networks[i])}
              </button>
            ))}
          </div>
          <p>
            {tr(networks[q.data])} {tr('· Novas texturas de até')} {limits[q.delivery]} px.{' '}
            {tr(q.data === 0 ? 'Áudio online e destaques pesados ficam suspensos. ' : '')}
            {tr('Artes já salvas podem ter qualidade maior.')}
          </p>
          <Vault />
        </>
      )
      break
    case 3:
      body = (
        <>
          <h3>{tr('Som e vibração')}</h3>
          {flag(0)}
          {flag(1)}
          {flag(2)}
          {q.data === 0 && <p>{tr('Ative outra opção de internet para ouvir áudio online.')}</p>}
          {channels.map((title, i) => (
            <Slider
              key={title}
              title={title}
              value={o.volume[i]}
              change={(v) => configure({ volume: o.volume.map((a, n) => (i === n ? v : a)) })}
            />
          ))}
        </>
      )
      break
    case 4:
      body = (
        <>
          <h3>{tr('Câmera da ilha')}</h3>
          {slider('sensitivity', 'Velocidade ao arrastar')}
          {slider('zoom', 'Sensibilidade do zoom')}
          <button className="sealBtn" onClick={() => configure({ sensitivity: 100, zoom: 100 })}>
            {tr('Restaurar controles')}
          </button>
        </>
      )
      break
    case 5:
      body = (
        <>
          <h3>{tr('Visão da ilha')}</h3>
          {toggle('labels', 'Nomes no menu inferior')}
          {slider('size', 'Tamanho do texto')}
          {toggle('contrast', 'Alto contraste')}
          {toggle('meter', 'Monitor de desempenho')}
        </>
      )
      break
    case 6:
      body = (
        <>
          <h3>{tr('Conforto visual')}</h3>
          {flag(4)}
          {toggle('noFlash', 'Evitar flashes intensos')}
          {toggle('lessDust', 'Reduzir partículas')}
          {toggle('noShake', 'Desativar tremor de câmera')}
          {toggle('colors', 'Cores alternativas de construção')}
          {toggle('noMovie', 'Pular cinematográficas')}
          {toggle('simple', 'Simplificar animações')}
          {toggle('contrast', 'Alto contraste')}
          {slider('size', 'Tamanho do texto')}
        </>
      )
      break
    case 7:
      body = <Languages {...{ send, busy }} />
      break
    default:
      body = (
        <>
          <h3>{player?.name || tr('Guardião do Arquipélago')}</h3>
          <p>
            {s.animals.length} {tr('criaturas ·')} {s.buildings.length} {tr('construções · Treinamento')}{' '}
            {j.best}/15
          </p>
          <button
            className="sealBtn"
            disabled={busy}
            onClick={async () => {
              if (await send({ op: 'pause' })) close()
            }}
          >
            {tr(s.paused ? 'Retomar treinamento' : 'Pular treinamento')}
          </button>
          <button className="trade" disabled={busy} onClick={() => confirm(true)}>
            {art('gear7', 35)}
            {tr('Reiniciar tutorial')}
          </button>
          {reset && (
            <div className="verify">
              <p>{tr('Recomeçar as lições? Suas construções, criaturas e recompensas serão mantidas.')}</p>
              <button
                className="sealBtn"
                disabled={busy}
                onClick={async () => {
                  if (await send({ op: 'restart' })) close()
                }}
              >
                {tr('Reiniciar')}
              </button>
              <button onClick={() => confirm(false)}>{tr('Cancelar')}</button>
            </div>
          )}
          <p>
            {tr('Preferências da conta')} · {tr('Música')} · {tr('Vibração')} · {tr('Idioma')}
          </p>
        </>
      )
  }
  return (
    <section className="observatory" role="dialog" aria-label={tr('Configurações')}>
      <div className="orrery">
        <div className="meridian">
          <button className="medal" aria-label={tr('Voltar à ilha')} onClick={close}>
            {art('act12', 38)}
          </button>
          <h1>{tr('Configurações')}</h1>
        </div>
        <div className="living">
          {hero && <Actor i={hero.species} l={hero.level} move still={q.still} />}
          {Array.from({ length: dust(14) }, (_, i) => (
            <i key={i} style={{ left: ((i * 37) % 98) + '%', animationDelay: -i * 0.48 + 's' }} />
          ))}
        </div>
        <b className="sample">
          {tr(names[q.base])} · {scale[q.resolution]}% · {q.fps} FPS{tr(o.battery ? ' · Bateria' : '')}
        </b>
      </div>
      <div className="codials">
        <div className="gearRail" role="group" aria-label={tr('Categorias')}>
          {tabs.map((v, i) => (
            <button
              key={v}
              aria-pressed={tab === i}
              onClick={(e) => {
                go(i)
                confirm(false)
                pane.current?.scrollTo(0, 0)
                e.currentTarget.scrollIntoView({
                  block: 'nearest',
                  inline: 'center',
                  behavior: q.animations ? 'smooth' : 'instant',
                })
              }}
            >
              {art('gear' + i, 46)}
              {tr(v)}
            </button>
          ))}
        </div>
        <div ref={pane} className="parchment">
          <div key={tab}>
            {!stats.saved && <p role="alert">{tr('Este dispositivo bloqueou o salvamento local.')}</p>}
            {body}
          </div>
        </div>
      </div>
    </section>
  )
}
