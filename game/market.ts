import { market, names, tier } from './lore.ts'
export const currencies = ['gold', 'food', 'gems', 'essence'] as const
export const currencyNames = ['Ouro', 'Comida', 'Gemas', 'Essência']
export const icons = ['u0', 'u1', 'u2', 'j2']
export const aliases: Record<number, string> = {
  2: 'Aquana',
  4: 'Voltrix',
  7: 'Umbryx',
  8: 'Draconite',
  10: 'Aerion',
}
export const incubation = (i: number) => 20000 + tier[i] * 15000
// The administration source for pricing. Entries are [quantity, cost].
// A habitat stores 250 gold. Basic crops yield 35 food and an expedition grants 1–5 essence.
export const rates = [
  [
    [250, 1],
    [750, 3],
    [1500, 6],
    [3000, 12],
    [6000, 24],
    [12500, 50],
  ],
  [
    [100, 1],
    [300, 3],
    [600, 6],
    [1200, 12],
    [2400, 24],
    [5000, 50],
  ],
  [
    [1, 5],
    [3, 15],
    [6, 30],
    [12, 60],
    [24, 120],
    [50, 250],
  ],
]
const bundles = [
  ['Punhado de ouro', 'Bolsa de moedas', 'Barril de ouro', 'Baú dourado', 'Cofre real', 'Tesouro imperial'],
  [
    'Cesta de frutas',
    'Caixa de alimentos',
    'Barril de frutas',
    'Carruagem de suprimentos',
    'Celeiro abundante',
    'Colheita lendária',
  ],
  [
    'Pequenos cristais',
    'Bolsa de gemas',
    'Caixa cristalina',
    'Baú de gemas',
    'Cofre de cristais',
    'Tesouro celestial',
  ],
]
export const packs = rates.flatMap((row, resource) =>
  row.map(([amount, price], i) => ({
    resource,
    amount,
    price,
    pay: resource === 2 ? 3 : 2,
    art: ['coins', 'fruit', 'jewels'][resource] + i,
    name: bundles[resource][i],
    active: true,
  })),
)
export function offer(now: number) {
  const day = Math.floor(now / 86400000),
    species = day % names.length
  return { day, species, price: market[species] + 50, food: 70 }
}
export const requiredLevel = (kind: number) => (kind === 13 ? 2 : kind === 14 ? 3 : 1)
export const descriptions = [
  'Escolha um cultivo e colha os alimentos quando amadurecerem.',
  'Guarde seus ovos e escolha um lar compatível ao nascerem os filhotes.',
  'Combine duas criaturas adultas para descobrir novos filhotes.',
  'O castelo marca o coração da sua vila.',
  'Um arco de pedra encantado para decorar a entrada da vila.',
  'Flores do arquipélago para colorir os jardins.',
  'Um ponto de luz para marcar os caminhos.',
  'Ligue trechos de caminho para formar trilhas entre as construções.',
  'Um pinheiro das terras altas para decorar a ilha.',
  'Uma cerejeira em flor para decorar a ilha.',
  'Recolha o ouro de todos os habitats de uma só vez.',
  'Organize seus trios de ataque e defesa para a Arena PvP.',
  'Um dragão de ouro protege os jardins dos guardiões.',
  'Uma nascente de águas encantadas para o seu jardim.',
  'Cristais de ametista que surgiram nas encostas do Vale.',
  'Uma pequena ponte sobre um riacho ornamental.',
  'O sol dourado marca a passagem das estações.',
  'As colunas de um templo esquecido da Aurora.',
  'Lanternas e bambus do Festival dos Pandas.',
]
export const quote = (p: (typeof packs)[number]) => [p.art, p.amount, p.price, p.pay].join('/')
export function configurePacks(raw?: string) {
  if (!raw) return packs
  let overrides
  try {
    overrides = JSON.parse(raw)
  } catch {
    return packs.map((p) => ({ ...p, active: false }))
  }
  return packs.map((p) => {
    const v = overrides?.[p.art]
    if (v === undefined) return p
    const amount = v?.amount ?? p.amount,
      price = v?.price ?? p.price
    return {
      ...p,
      amount,
      price,
      active:
        !!v &&
        typeof v === 'object' &&
        [amount, price].every((x) => Number.isSafeInteger(x) && x > 0 && x <= 1e8),
    }
  })
}
