import { apply, type Action, openIsland } from './commands.ts'
import { village } from './island.ts'
import { unit, turn, begin } from './combat.ts'
import { crops, names, sprite, affinity } from './lore.ts'

// Ephemeral, self-contained exercises. Never accept a player island or a network callback.
const epoch = 1000000
export function exercise(c: number) {
  let island = openIsland('aurora', epoch)
  island.paused = true
  if (c === 4) {
    island = apply(island, { op: 'build', piece: village[13] }, epoch)
    island.animals.forEach((a) => {
      a.level = 6
    })
  }
  return { island, c, n: 0, choice: -1, result: '', pic: '', t: epoch }
}
export type Exercise = ReturnType<typeof exercise>
export function attempt(input: Exercise, choice = 0): Exercise {
  const { c, n, island: s, t } = input
  if (input.result) return input
  const next = { ...input, n: n + 1 }
  const act = (a: Action, now = t) => {
    next.island = apply(s, a, now)
    next.t = now
    return next.island
  }
  const finish = (result: string, pic: string) => Object.assign(next, { result, pic })
  const [bamboo] = s.animals,
    farm = s.buildings.find((b) => b.kind === 3)!,
    nest = s.buildings.find((b) => b.kind === 4)!
  switch (c) {
    case 0:
      if (n === 3) {
        const a = act({ op: 'collect', id: bamboo.home })
        finish('+' + (a.gold - s.gold) + ' ouro recolhido no bosque', 'u0')
      }
      break
    case 1:
      if (n === 0) return { ...input, choice, n: 1 }
      act({ op: 'build', piece: village[input.choice] })
      finish('O terreno livre agora abriga o Santuário.', 'b2')
      break
    case 2:
      if (!n) act({ op: 'plant', id: farm.id, index: choice })
      else if (n === 1) next.t = farm.since + 1000 * crops[farm.crop!].seconds
      else {
        const a = act({ op: 'collect', id: farm.id })
        finish('+' + (a.food - s.food) + ' alimentos na colheita', 'crop' + farm.lastCrop + '-4')
      }
      break
    case 3: {
      const a = act({ op: 'feed', id: bamboo.id }).animals[0]
      if (a.level === 3) finish('Bamboo evoluiu para a forma jovem!', sprite(0, 3))
      break
    }
    case 4:
      if (n === 0) next.choice = choice
      else if (n === 1) {
        const a = act({ op: 'breed', ids: [s.animals[input.choice]?.id, s.animals[choice]?.id] })
        next.t = a.eggs[0].ready
      } else if (n === 2) {
        const a = act({ op: 'incubate', id: nest.id, index: 0, nest: 0 })
        next.t = a.eggs[0].end!
      } else {
        const a = act({ op: 'birth', id: nest.id, index: 0, nest: 0 }).animals.at(-1)!
        finish(
          names[a.species] + ' nasceu! Na ilha, procure um lar compatível após o nascimento.',
          sprite(a.species, 1),
        )
      }
      break
    case 5: {
      if (!n) return { ...next, choice }
      const f = begin(
        [2, 0, 1].map((species) => ({ species, level: 3 })),
        0,
      )
      f.units[3] = unit(0, 3)
      f.units[4] = unit(1, 3)
      f.actor = 0
      if (!turn(f, input.choice + 3, choice, false, 0.99)) throw Error('Escolha outra habilidade.')
      const strong = affinity(2, f.units[f.hit].species) > 1
      finish(
        f.damage +
          ' de dano. ' +
          (strong ? 'Água vence Fogo!' : 'Natureza resiste à Água. Tente atingir Pyro.'),
        sprite(2, 3),
      )
      break
    }
    case 6:
      if (!n) {
        const a = act({ op: 'trip', index: 0, id: s.animals[choice].id })
        next.t = a.trip!.until
      } else {
        const a = act({ op: 'return' })
        finish('+' + (a.gold - s.gold) + ' ouro, +' + (a.food - s.food) + ' alimentos e +1 essência.', 'u5')
      }
      break
    case 7:
      if (!n) return { ...next, choice }
      if (choice !== 2) throw Error('Encontre a forma adulta. Procure as características mais desenvolvidas.')
      finish(names[input.choice] + ' atinge a fase adulta no nível 6.', sprite(input.choice, 6))
      break
    case 8:
      if (!n) return { ...next, choice }
      act({ op: 'unlock', index: input.choice })
      finish('Setor liberado. Agora você pode construir nele.', 'isle')
  }
  return next
}
