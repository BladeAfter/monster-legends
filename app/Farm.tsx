'use client'
import { tr } from '../game/i18n'
import { quality, dust } from '../game/quality'
import { url as asset } from '../game/media'
import { useState } from 'react'
import { Realm, type RealmProps, Actor } from './Realm'
import { art } from './Care'
import { pending, type Building } from '../game/island'
import { crops, secs } from '../game/lore'
import { sound } from '../game/care'
import { phase } from '../game/architect'
export function Farm(p: RealmProps & { locate: (b: Building) => void }) {
  const { s, b, busy, still, now, send, locate, close, open } = p,
    farms = s.buildings.filter((t) => t.kind === 3)
  const [id, choose] = useState(b?.id),
    [seed, select] = useState(-1),
    [all, batch] = useState(false),
    [loot, harvest] = useState(0),
    [fruit, keep] = useState(0)
  const field = farms.find((t) => t.id === id) ?? farms[0],
    crop = field.crop ?? seed,
    c = crops[crop],
    vacant = farms.filter((t) => t.crop === undefined),
    ready = farms.reduce((v, t) => v + pending(t, now), 0)
  const pick = field.crop !== undefined,
    group = all ? vacant : [field],
    n = pick ? phase(field, now) : 4,
    price = c?.price * group.length
  const pet = s.animals.find(
    (a) => a.species === (crop === 1 ? 0 : crop === 3 ? 2 : 1) && s.trip?.id !== a.id,
  )
  async function collect(many: boolean) {
    const t = await send(many ? { op: 'harvest' } : { op: 'collect', id: field.id })
    if (!t) return
    keep(field.crop ?? farms.find((b) => pending(b, now))?.crop ?? 0)
    harvest(t.food - s.food)
    select(-1)
    sound('loot', 0.85 + crop * 0.065)
    setTimeout(() => harvest(0), 1750)
  }
  return (
    <Realm
      {...p}
      title={tr('Fazenda Encantada')}
      bg="farm"
      back={close}
      right={
        <button aria-label={tr('Guia da fazenda')} className="medal" onClick={() => open('Academia')}>
          {art('u8', 31)}
        </button>
      }
    >
      <div className="scrollStrip fields">
        {farms.map((t, i) => (
          <button
            key={t.id}
            aria-pressed={field.id === t.id}
            onClick={() => {
              choose(t.id)
              select(-1)
              batch(false)
            }}
          >
            {art(t.crop === undefined ? 'b0' : 'crop' + t.crop + '-' + phase(t, now), 46)}
            <span>
              {tr('Fazenda')} {i + 1}
              <small>
                {tr(
                  t.crop === undefined
                    ? 'Livre'
                    : pending(t, now)
                      ? 'Colher'
                      : secs(t.since + crops[t.crop].seconds * 1000 - now),
                )}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="fieldarea">
        {c && (
          <div className={'plants crop' + crop} key={crop + '-' + n}>
            {[0, 1, 2].map((i) => (
              <img
                alt={tr(i === 1 ? c.name : '')}
                key={i}
                src={asset('crop' + crop + '-' + n)}
                style={{ width: [15, 21, 24, 27, 32][n] + '%', animationDelay: i * 0.37 + 's' }}
              />
            ))}
            {n === 0 && <div className="water" />}
          </div>
        )}
        {quality.play && pet && (
          <div className="curious">
            <Actor i={pet.species} l={pet.level} move still={still} />
          </div>
        )}
        {loot > 0 && (
          <div className="yield">
            {art('crop' + fruit + '-4', 96)}+{loot}
            {Array.from({ length: dust(7) }, (_, i) => (
              <i style={{ animationDelay: i * 0.09 + 's', left: i * 14 + '%' }} key={i}>
                {art('u1', 37)}
              </i>
            ))}
          </div>
        )}
      </div>
      <div className="drawer harvest">
        <div className="row">
          <button aria-label={tr('Localizar fazenda')} onClick={() => locate(field)}>
            {art('u5', 39)}
          </button>
          <b>
            {tr('Nv.')} {field.level} · {tr(pick ? c.name : 'Escolher sementes')}
          </b>
          {ready > 0 && (
            <button aria-label={tr('Colher todas')} disabled={busy} onClick={() => collect(true)}>
              {art('act5', 37)}
              {tr('Todas')}
            </button>
          )}
        </div>
        {c ? (
          <>
            <h2>
              {tr(
                pick
                  ? ['Plantio', 'Germinação', 'Desenvolvimento', 'Maturação', 'Hora da colheita'][n]
                  : c.name,
              )}
            </h2>
            <div className="row">
              {art('act9', 29)}
              {tr(pick ? secs(field.since + c.seconds * 1000 - now) : secs(c.seconds * 1000))}
              {art('u1', 29)}+{c.yield * group.reduce((a, b) => a + b.level, 0)}
            </div>
            {pick ? (
              <button className="sealBtn" disabled={busy || n !== 4} onClick={() => collect(false)}>
                {art('act5', 37)}
                {tr(n === 4 ? 'Colher' : 'Crescendo')}
              </button>
            ) : (
              <>
                {vacant.length > 1 && (
                  <button className="batch" onClick={() => batch(!all)} aria-pressed={all}>
                    {tr(all ? 'Todas as livres · ' + vacant.length : 'Só nesta fazenda')} {tr('· Alterar')}
                  </button>
                )}
                <div className="row">
                  <button aria-label={tr('Trocar sementes')} onClick={() => select(-1)}>
                    {art('act13', 39)}
                  </button>
                  <button
                    className="sealBtn"
                    disabled={busy || s.gold < price}
                    onClick={async () => {
                      if (
                        await send({
                          op: all ? 'sow' : 'plant',
                          id: field.id,
                          index: seed,
                          nest: group.length,
                        })
                      ) {
                        sound('magic', 0.8 + seed * 0.12)
                        select(-1)
                        batch(false)
                      }
                    }}
                  >
                    {art('act6', 37)}
                    {tr('Plantar')} {art('u0', 25)}
                    {price}
                  </button>
                </div>
                {s.gold < price && (
                  <b>
                    {tr('Faltam')} {price - s.gold} {tr('de ouro')}
                  </b>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {field.lastCrop !== undefined && (
              <button className="batch" onClick={() => select(field.lastCrop!)}>
                {tr('Replantar')} {tr(crops[field.lastCrop].name)}
              </button>
            )}
            <div className="seeds">
              {crops.map((v, i) => (
                <button key={i} onClick={() => select(i)}>
                  {art('crop' + i + '-4', 101)}
                  <strong>{tr(v.name)}</strong>
                  <small>
                    {tr(secs(v.seconds * 1000))} {art('u1', 21)}
                    {v.yield * field.level} {art('u0', 21)}
                    {v.price}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </Realm>
  )
}
