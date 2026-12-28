export const el =
    'Natureza Fogo Água Terra Eletricidade Gelo Luz Trevas Metal Espírito Cósmico Vento'.split(' '),
  names =
    'Bamboo Pyro Aquaris Rockhorn Voltix Frostpaw Solaris Nyx Bronzélio Cosmora Aérion Braseiro'.split(' ')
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
export const tier = [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 2, 3]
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
]
export const family = [
  'Panda da Natureza',
  'Dragão das Chamas',
  'Dragão Oceânico',
  'Rinoceronte de Quartzo',
  'Raposa Elétrica',
  'Panda Glacial',
  'Tigre Solar',
  'Lobo Abissal',
  'Tartaruga de Metal',
  'Fênix Cósmica',
  'Grifo dos Ventos',
  'Panda Vulcânico',
]
export const skills = [
  ['Bambu vital', 'Coração da floresta'],
  ['Rajada ígnea', 'Erupção'],
  ['Onda viva', 'Maré alta'],
  ['Investida', 'Ruptura sísmica'],
  ['Arco em cadeia', 'Supercélula'],
  ['Abraço gelado', 'Nevasca'],
  ['Garra solar', 'Sol do meio-dia'],
  ['Presa vazia', 'Eclipse'],
  ['Casco de bronze', 'Muralha viva'],
  ['Poeira estelar', 'Supernova'],
  ['Mergulho veloz', 'Olho do ciclone'],
  ['Punho de cinzas', 'Chuva de brasas'],
]
export const effect = [0, 1, 0, 2, 3, 3, 1, 4, 2, 0, 3, 1],
  explain = [
    'Cura o aliado mais ferido em 75% do ataque.',
    'Queima por 2 turnos e tira 8% da vida máxima por turno.',
    'Reduz em 38% os próximos dois impactos.',
    'Reduz o próximo ataque inimigo em 45%.',
    'Recupera 45% do dano causado.',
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
export const market = [125, 125, 150, 225, 275, 300, 480, 500, 860, 1100, 640, 925],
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
