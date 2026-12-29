import { params, names, affinity, effect, ultimate, skills, missions } from './lore.ts'
export function unit(species: number, level: number) {
  const [max, atk, def, speed, crit] = params(species, level)
  return {
    species,
    level,
    max,
    hp: max,
    atk,
    def,
    speed,
    crit,
    cd: 0,
    charge: 0,
    burn: 0,
    ice: 0,
    shield: 0,
  }
}
export type Battle = {
  match?: import('./league.ts').Match
  initiative?: number
  units: ReturnType<typeof unit>[]
  region: number
  actor: number
  order: number[]
  round: number
  turn: number
  source: number
  hit: number
  damage: number
  skill?: number
  critical?: boolean
  result: string
  stars: number
  log: string
  egg?: number
}
function queue(f: Battle) {
  if (!f.order.length) {
    f.round++
    f.order = f.units
      .map((_, i) => i)
      .filter((i) => f.units[i].hp)
      .sort(
        (a, b) =>
          f.units[b].speed - f.units[a].speed ||
          (f.match
            ? ((a + 3 * ((f.initiative! + f.round) % 2)) % 6) -
              ((b + 3 * ((f.initiative! + f.round) % 2)) % 6)
            : 0),
      )
  }
  f.actor = f.order.shift()!
}
export function begin(team: { species: number; level: number }[], region: number) {
  const m = missions[region],
    units = [
      ...team.map((p) => unit(p.species, p.level)),
      ...m.team.map((v, i) => unit(v, m.level + Number(i === 2))),
    ]
  return kickoff(units, region)
}
export function challenge(roster: number[], match: NonNullable<Battle['match']>, initiative: number) {
  return kickoff(
    roster.map((i) => unit(i, 6)),
    -1,
    match,
    initiative,
  )
}
function kickoff(units: Battle['units'], region: number, match?: Battle['match'], initiative?: number) {
  const f: Battle = {
    ...(match ? { match, initiative } : {}),
    units,
    region,
    actor: 0,
    order: [],
    round: 0,
    turn: 0,
    source: -1,
    hit: -1,
    damage: 0,
    result: '',
    stars: 0,
    log: 'Selecione um alvo e uma habilidade.',
  }
  queue(f)
  return f
}
export function turn(f: Battle, target: number, skill: number, auto: boolean, r: number) {
  const a = f.units[f.actor],
    enemy = (i: number) => i < 3 !== f.actor < 3
  if (auto || f.actor >= 3) {
    const score = (i: number) => f.units[i].hp / affinity(a.species, f.units[i].species)
    target = f.units
      .map((_, i) => i)
      .filter((i) => enemy(i) && f.units[i].hp)
      .sort((i, j) => score(i) - score(j))[0]
    skill = a.charge >= 2 ? 2 : !a.cd ? 1 : 0
  }
  const b = f.units[target]
  if (
    !Number.isInteger(target) ||
    !b?.hp ||
    !enemy(target) ||
    ![0, 1, 2].includes(skill) ||
    (skill === 2 && a.charge < 2) ||
    (skill === 1 && a.cd) ||
    f.result
  )
    return false
  const k = affinity(a.species, b.species),
    critical = r * 100 < a.crit
  const dmg = Math.max(
    1,
    Math.round(
      (a.atk *
        [1, 1.28, 1.95][skill] *
        (critical ? 1.55 : 1) *
        k *
        (a.hp < a.max * 0.35 ? 1.17 : 1) *
        (a.ice ? 0.55 : 1) -
        0.44 * b.def) *
        (b.shield ? 0.62 : 1),
    ),
  )
  f.source = f.actor
  f.hit = target
  f.skill = skill
  f.critical = critical
  f.damage = Math.min(dmg, b.hp)
  b.hp -= f.damage
  a.ice = 0
  b.shield = Math.max(0, b.shield - 1)
  a.cd = skill === 1 ? 2 : Math.max(0, a.cd - 1)
  a.charge = skill === 2 ? 0 : Math.min(2, a.charge + 1)
  if (skill)
    switch ((skill === 2 ? ultimate : effect)[a.species]) {
      case 0: {
        const ally = f.units
          .filter((u, i) => !enemy(i) && u.hp)
          .sort((a, b) => a.hp / a.max - b.hp / b.max)[0]
        ally.hp = Math.min(ally.max, ally.hp + Math.round(a.atk * 0.75))
        break
      }
      case 1:
        b.burn = 2
        break
      case 2:
        a.shield = 2
        break
      case 3:
        b.ice = 1
        break
      case 4:
        a.hp = Math.min(a.max, a.hp + Math.ceil(0.45 * f.damage))
        break
      case 5:
        f.units.forEach((u, i) => {
          if (!enemy(i)) u.ice = u.burn = 0
        })
        break
      case 6:
        b.burn = 2
        a.hp = Math.min(a.max, a.hp + Math.round(0.3 * a.atk))
        break
      case 7:
        f.units.forEach((u, i) => {
          if (enemy(i) && i !== target) u.hp = Math.max(0, u.hp - Math.round(f.damage * 0.15))
        })
        break
      case 8:
        b.charge = Math.max(0, b.charge - 1)
        break
      case 9:
        f.units.forEach((u, i) => {
          if (!enemy(i)) u.cd = Math.max(0, u.cd - 1)
        })
        break
    }
  if (a.burn) {
    a.burn--
    a.hp = Math.max(1, a.hp - Math.ceil(0.08 * a.max))
  }
  f.log =
    names[a.species] +
    ' · ' +
    (skills[a.species][skill - 1] || 'Ataque') +
    ' · ' +
    f.damage +
    (critical ? ' crítico!' : k > 1 ? ' eficaz' : '')
  f.order = f.order.filter((i) => f.units[i].hp)
  f.turn++
  const alive = f.units.slice(0, 3).filter((u) => u.hp).length
  if (!alive) f.result = 'loss'
  else if (!f.units.slice(3).some((u) => u.hp)) {
    f.result = 'win'
    f.stars = alive
  } else queue(f)
  return true
}
