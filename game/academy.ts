import type { Island } from './island.ts'
import type { Action } from './commands.ts'
export const lessons = [
  'Sou Aurelion! Arraste a ilha para explorar o vale.',
  'Aproxime e afaste com dois dedos ou com + e −.',
  'Toque em Bamboo no bosque ou em Monstros.',
  'Toque na moeda dourada sobre um habitat.',
  'Construa um habitat de Água para receber um axolote.',
  'Em Construir, abra Edifícios e erga uma fazenda.',
  'Plante frutas solares e colha quando amadurecerem.',
  'Abra Monstros e alimente Bamboo.',
  'Alimente um filhote até evoluir no nível 3.',
  'Compre o ovo de Aquaris no Mercado de Ovos.',
  'Incube o ovo, espere o nascimento e escolha um lar.',
  'Em Batalhas, entre no Vale das Origens e ataque.',
  'Envie uma criatura ao Bosque Esmeralda.',
  'Abra o Codex Mythica e veja sua coleção.',
  'Toque no mapa e libere um setor da Aurora.',
]
export const chapters = [
  ['Primeiros Passos', 'u6', 'world0', 'Arraste para explorar. Faça uma pinça para ajustar o zoom.'],
  [
    'Mestre Construtor',
    'b3',
    'isle',
    'Arraste a construção para o terreno livre. Confirme apenas se o contorno for verde.',
  ],
  [
    'Guardião da Natureza',
    'act6',
    'farm',
    'Escolha uma semente, plante e colha quando o canteiro estiver maduro.',
  ],
  ['Domador de Criaturas', 'm0-1', 'world1', 'Dê comida aos filhotes. Eles mudam de forma nos níveis 3 e 6.'],
  [
    'Segredos da Vida',
    'act7',
    'dawn',
    'Cruze dois adultos diferentes de nível 6 no Santuário. Incube o ovo e encontre um lar.',
  ],
  [
    'Mestre de Batalhas',
    'j0',
    'arena',
    'Escolha o alvo e use uma habilidade. Água tem vantagem contra Fogo.',
  ],
  [
    'Explorador dos Reinos',
    'u5',
    'voyages',
    'Envie um morador. Ele fica fora da arena e do santuário até a coleta.',
  ],
  ['Conhecimento Ancestral', 'u8', 'library', 'Abra o selo e descubra as formas de uma espécie no Codex.'],
  [
    'Senhor do Arquipélago',
    'b6',
    'archipelago',
    'Selecione uma névoa e confirme a expansão. Cada setor custa 120 de ouro.',
  ],
]
export const ends = [4, 6, 7, 9, 11, 12, 13, 14, 15]
export const settings = [
  'Música',
  'Efeitos sonoros',
  'Vibração',
  'Alta resolução',
  'Reduzir movimento',
  'Partículas intensas',
]
export const defaults = [true, true, true, true, false, true]
export type Training = {
  step: number
  best: number
  claims: number[]
  seen: number[]
  flags: boolean[]
  zoom?: number
  planted?: boolean
  incubated?: boolean
  language?: import('./languages.ts').Language
  english?: boolean
}
export function journal(s: Island): Training {
  if (s.academy) return s.academy
  // Preserve progress at the closest equivalent objective from the previous ten lessons.
  const step = [0, 2, 4, 3, 6, 7, 11, 12, 12, 14, 15][s.guide] ?? 0
  return { step, best: step, claims: [], seen: [], flags: [...defaults] }
}
export function record(before: Island, s: Island, a: Action) {
  const j = (s.academy ??= structuredClone(journal(before)))
  if (s.paused || j.step >= 15) return
  const b = before.buildings.find((t) => t.id === a.id),
    p = before.animals.find((t) => t.id === a.id)
  const gesture = a.op === 'lesson' ? a.index : -1
  if (j.step === 1 && (gesture === 1 || gesture === 2)) j.zoom = (j.zoom || 0) | gesture
  if (j.step === 6 && ['plant', 'sow'].includes(a.op)) j.planted = true
  if (j.step === 10 && a.op === 'incubate') j.incubated = true
  const success = [
    gesture === 0,
    j.zoom === 3,
    gesture === 3 && p?.species === 0,
    (a.op === 'collect' && b && b.kind < 3) || a.op === 'warehouse',
    a.op === 'build' && a.piece!.kind < 3,
    a.op === 'build' && a.piece!.kind === 3,
    j.planted && ((a.op === 'collect' && b?.kind === 3) || a.op === 'harvest'),
    a.op === 'feed',
    a.op === 'feed' &&
      p &&
      [3, 6].some((l) => p.level < l && s.animals.find((t) => t.id === p.id)!.level >= l),
    a.op === 'buy' || a.op === 'offer',
    j.incubated && ['birth', 'hatch'].includes(a.op),
    a.op === 'turn' && (before.fight?.actor ?? 6) < 3,
    a.op === 'trip',
    gesture === 4,
    a.op === 'unlock' || (gesture === 5 && s.unlocked.length === 4),
  ][j.step]
  if (success) {
    j.step++
    j.best = Math.max(j.best, j.step)
  }
}
export const chapterAt = (step: number) => ends.findIndex((v) => v > step)

const guidance = [
  'I’m Aurelion! Drag the island to explore the valley.',
  'Pinch to zoom in and out, or tap + and −.',
  'Meet Bamboo in the grove or under Monstros.',
  'Tap the gold coin above a habitat.',
  'Build a Water habitat for an axolotl.',
  'Choose Edifícios under Construir and build a farm.',
  'Plant solar fruits. Harvest them when they ripen.',
  'Open Monstros and feed Bamboo.',
  'Feed a hatchling until it evolves at level 3.',
  'Buy an Aquaris egg in Mercado de Ovos.',
  'Incubate your egg, hatch it and find a home.',
  'In Batalhas, enter Vale das Origens and attack.',
  'Send a resident to Bosque Esmeralda.',
  'Open Codex Mythica to see your collection.',
  'Tap the map and unlock a sector of Aurora.',
]
const tips = [
  'Drag to explore. Pinch to change the zoom.',
  'Drag your building onto open land. Confirm when the outline turns green.',
  'Pick a seed, plant it and harvest the ripe crop.',
  'Feed hatchlings. They evolve at levels 3 and 6.',
  'Breed two different adult species at level 6 or higher. Hatch the egg and choose a home.',
  'Pick a target, then a skill. Water is strong against Fire.',
  'Send a resident. It stays out of the arena and sanctuary until you collect your rewards.',
  'Open the seal to study the forms of a species in your Codex.',
  'Choose a misty sector and confirm. Each sector costs 120 gold.',
]
export const tip = (j: Training, c: number) => (j.english ? tips[c] : chapters[c][3])
export function instruction(j: Training) {
  if (j.step === 1 && j.zoom)
    return j.zoom === 1
      ? j.english
        ? 'Now zoom out.'
        : 'Agora afaste a câmera.'
      : j.english
        ? 'Now zoom in.'
        : 'Agora aproxime a câmera.'
  if (j.step === 6 && j.planted)
    return j.english ? 'Collect your harvest on the farm.' : 'Colha o alimento na fazenda.'
  return (j.english ? guidance : lessons)[j.step]
}
