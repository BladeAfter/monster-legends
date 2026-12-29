export const el = 'Natureza Fogo Água Terra Eletricidade Gelo Luz Trevas Metal Espírito Cósmico Vento'.split(
    ' ',
  ),
  names =
    'Bamboo Pyro Aquaris Rockhorn Voltix Frostpaw Solaris Nyx Bronzélio Cosmora Aérion Braseiro Magmoth Abysscale Thornback Stormfang Moonveil Crystalis Ironclaw Sandwyrm Soulhorn Nebulon Venomcrest Chronovar'.split(
      ' ',
    )
export const colors = [
  '#6dff9a',
  '#ff7041',
  '#63e4ff',
  '#ffc286',
  '#fff461',
  '#bcfffc',
  '#ffe381',
  '#b999ff',
  '#c1d2eb',
  '#8dffee',
  '#f695ff',
  '#a7faff',
]
export const rarities = 'Origin Awakened Ascendant Ancient Celestial Primordial Eternal'.split(' ')
export const tier = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 2, 3, 2, 3, 1, 2, 4, 3, 2, 3, 4, 5, 2, 6]
export const elements = [
  [0],
  [1],
  [2],
  [3],
  [4, 11],
  [5],
  [6, 1],
  [7, 9],
  [8, 3],
  [10, 6, 9],
  [11, 6],
  [1, 0, 9],
  [1, 3],
  [2, 7],
  [0, 3],
  [4, 11],
  [9, 6],
  [5, 6],
  [8, 7],
  [3, 1],
  [9, 3],
  [10, 2],
  [0, 7],
  [10, 8, 9],
]
export const family = [
  'Panda espiritual',
  'Salamandra vulcânica',
  'Axolote dos recifes',
  'Rinoceronte mineral',
  'Tigre elétrico',
  'Raposa glacial',
  'Fênix celestial',
  'Quimera abissal',
  'Tatu dracônico',
  'Dragão astral',
  'Grifo espiritual',
  'Leão das raízes de fogo',
  'Mamute vulcânico',
  'Serpente marinha abissal',
  'Tartaruga de espinhos',
  'Lobo das tempestades',
  'Mariposa lunar',
  'Cervo cristalino',
  'Escorpião metálico',
  'Verme dracônico',
  'Cabra espectral',
  'Polvo cósmico',
  'Camaleão venenoso',
  'Dragão temporal',
]
export const skills = [
  ['Punho de Bambu', 'Regeneração Natural'],
  ['Sopro Vulcânico', 'Queimadura'],
  ['Onda Curativa', 'Prisão Aquática'],
  ['Investida Sísmica', 'Armadura Mineral'],
  ['Presas Elétricas', 'Paralisia'],
  ['Tempestade Glacial', 'Congelamento'],
  ['Renascimento Solar', 'Purificação'],
  ['Maldição Abissal', 'Drenagem Espiritual'],
  ['Carapaça de Aço', 'Avalanche Blindada'],
  ['Poeira Estelar', 'Supernova'],
  ['Mergulho Veloz', 'Olho do Ciclone'],
  ['Rugido Incandescente', 'Floresta Flamejante'],
  ['Passo de Magma', 'Caldeira Ancestral'],
  ['Abraço da Fossa', 'Abismo Faminto'],
  ['Barreira de Espinhos', 'Jardim Regenerador'],
  ['Mordida Trovejante', 'Matilha do Trovão'],
  ['Pó de Lua', 'Véu de Prata'],
  ['Chifres de Cristal', 'Luz Refratada'],
  ['Garra de Ferro', 'Ferrão Corrosivo'],
  ['Areia Movediça', 'Espiral do Deserto'],
  ['Salto Etéreo', 'Canto dos Ecos'],
  ['Tentáculos Estelares', 'Vórtice Sideral'],
  ['Saliva Ácida', 'Emboscada Tóxica'],
  ['Pulso Temporal', 'Ampulheta Inversa'],
]
export const effect = [2, 1, 0, 3, 7, 3, 0, 3, 2, 0, 3, 1, 2, 3, 2, 7, 3, 0, 2, 3, 4, 4, 1, 8]
export const ultimate = [0, 1, 3, 2, 3, 8, 5, 4, 7, 7, 5, 6, 1, 4, 0, 8, 5, 2, 1, 7, 5, 3, 4, 9]
export const explain = [
  'Cura o aliado mais ferido em 75% do ataque.',
  'Queima por 2 turnos, tirando 8% da vida máxima por turno.',
  'Reduz em 38% os próximos dois impactos.',
  'Reduz o próximo ataque inimigo em 45%.',
  'Recupera 45% do dano causado.',
  'Remove queimadura e fraqueza de toda a equipe.',
  'Queima o alvo e cura 30% do ataque do lançador.',
  'Atinge os outros inimigos com 15% do dano.',
  'Remove uma carga da habilidade suprema do alvo.',
  'Reduz em um turno a recarga da equipe.',
]
export const stage = (l: number) => (l >= 6 ? 2 : l >= 3 ? 1 : 0),
  form = (l: number) => ['Filhote', 'Jovem', 'Adulto'][stage(l)],
  sprite = (i: number, l: number) => 'm' + i + '-' + stage(l),
  egg = (i: number) => 'm' + i + '-3'
export const params = (i: number, l: number) => [
  104 + ((i * 17) % 38) + l * 15 + stage(l) * 15,
  25 + ((i * 7) % 10) + l * 5 + stage(l) * 5,
  7 + ((i * 5) % 9) + l * 2,
  15 + ((i * 7) % 15) + l,
  8 + ((i * 3) % 9),
]
export const crops = [
  'Frutas solares',
  'Bambu energético',
  'Cogumelos lunares',
  'Bagas cristalinas',
  'Sementes ancestrais',
  'Frutos cósmicos',
].map((name, i) => ({
  name,
  price: [15, 40, 70, 150, 300, 550][i],
  seconds: [15, 60, 300, 1800, 7200, 28800][i],
  yield: [35, 95, 190, 445, 1000, 2050][i],
}))
export const market = [
    125, 125, 150, 225, 275, 300, 480, 500, 860, 1100, 640, 925, 610, 860, 300, 620, 1250, 870, 550, 915,
    1300, 2400, 650, 4500,
  ],
  durations = [30, 120, 240, 480, 720]
export const secs = (ms: number) =>
  ms > 3600000
    ? Math.ceil(ms / 360000) / 10 + ' h'
    : ms > 60000
      ? Math.ceil(ms / 60000) + ' min'
      : Math.ceil(Math.max(0, ms) / 1000) + ' s'
export const missions = ['Vale das Origens', 'Floresta dos Pandas', 'Montanhas Vulcânicas'].map(
  (name, i) => ({
    name,
    story: [
      'Ajude os guardiões a reabrir a passagem junto à nascente.',
      'Um trovão silenciou o bosque. Descubra a origem das faíscas.',
      'Vença Braseiro e restaure as pontes da montanha.',
    ][i],
    team: [
      [0, 1, 2],
      [3, 4, 0],
      [6, 1, 11],
    ][i],
    egg: [3, 4, 7][i],
    level: 2 * i + 1,
  }),
)
export const guide = [
  'Arraste a ilha para conhecer o vale.',
  'Toque em Bamboo ou Pyro.',
  'Construa um habitat de Água.',
  'Toque numa moeda acima do habitat.',
  'Plante frutas na fazenda.',
  'Abra Monstros e alimente um companheiro.',
  'Vença a primeira batalha com Aquaris.',
  'Construa o santuário e cruze dois adultos de nível 6.',
  'Incube o ovo e escolha um lar para o filhote.',
  'Em Explorar, libere um setor da ilha.',
]
export function odds(a: number, b: number, l: number) {
  const rare = (
    {
      '0-1': 11,
      '2-4': 10,
      '6-7': 9,
      '2-3': 8,
      '0-3': 5,
      '1-4': 6,
      '3-5': 7,
      '0-2': 4,
      '1-2': 3,
      '1-3': 12,
      '2-7': 13,
      '0-8': 14,
      '4-10': 15,
      '6-10': 16,
      '5-6': 17,
      '7-8': 18,
      '3-12': 19,
      '3-7': 20,
      '2-9': 21,
      '0-7': 22,
      '8-9': 23,
    } as Record<string, number>
  )[[a, b].sort((x, y) => x - y).join('-')]
  const w = names.map((_, i) =>
    i === rare
      ? (17 + Math.min(l, 30)) / (1 + tier[i])
      : (i === a || i === b
          ? 38
          : elements[i].some((t) => elements[a].includes(t) || elements[b].includes(t))
            ? 14
            : 3) /
        (1 + tier[i] ** 2),
  )
  return w.map((v, i) => ({ i, p: v / w.reduce((n, j) => n + j) })).sort((a, b) => b.p - a.p)
}
const advantage = [
  [2, 3],
  [0, 5],
  [1, 3],
  [4, 8],
  [2, 11],
  [0, 11],
  [7, 9],
  [9, 10],
  [5, 6],
  [3, 8],
  [6, 4],
  [1, 10],
]
export function affinity(i: number, j: number) {
  const e = elements[i][0]
  return (
    elements[j]
      .map((t) => (advantage[e].includes(t) ? 1.32 : advantage[t].includes(e) ? 0.77 : e === t ? 0.9 : 1))
      .reduce((n, v) => n + v, 0) / elements[j].length
  )
}
