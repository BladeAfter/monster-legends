import type { Island, Pet } from './island.ts'
import { secs } from './lore.ts'
export const adultLevel = 6,
  breedCost = 60,
  formTime = 15000,
  eggLimit = 4
export function availableParents(s: Island) {
  return s.animals.filter(
    (p) => p.id !== s.trip?.id && p.home && s.buildings.some((b) => b.kind < 3 && b.id === p.home),
  )
}
export const formingEgg = (s: Island, now: number) => s.eggs.find((e) => e.ready > now)
export function breedingReason(s: Island, pair: Pet[], now: number) {
  if (!s.buildings.some((b) => b.kind === 5)) return 'Construa o Santuário da Origem.'
  if (s.eggs.length >= eggLimit) return 'Fila cheia. Choque um ovo para liberar espaço.'
  const forming = formingEgg(s, now)
  if (forming) return 'Ovo em formação · ' + secs(forming.ready - now)
  if (pair.length !== 2 || pair[0].id === pair[1].id)
    return 'Escolha duas criaturas de espécies diferentes.'
  if (pair[0].species === pair[1].species) return 'Escolha espécies diferentes.'
  if (pair.some((p) => p.level < adultLevel)) return 'Alimente as duas criaturas até o nível 6.'
  if (s.gold < breedCost) return 'Faltam ' + (breedCost - s.gold) + ' de ouro.'
  return ''
}
