import type { Island } from './island.ts'
import { params, elements, names, stage, tier } from './lore.ts'
export const regions = [
  {
    name: 'Bosque Esmeralda',
    x: 25,
    y: 72,
    likes: [0, 2],
    egg: 14,
    story: [
      'As copas escondem a trilha.',
      'Um riacho corta a mata.',
      'Vagalumes iluminam o caminho de volta.',
    ],
  },
  {
    name: 'Cavernas de Cristal',
    x: 75,
    y: 68,
    likes: [3, 8, 2],
    egg: 17,
    story: ['Ecoam passos na pedra.', 'Uma galeria de quartzo se ilumina.', 'A saída reflete o céu.'],
  },
  {
    name: 'Vale Vulcânico',
    x: 50,
    y: 47,
    likes: [1, 4],
    egg: 12,
    story: ['A cinza cobre a encosta.', 'Um rio de lava divide o vale.', 'A fumaça ficou para trás.'],
  },
  {
    name: 'Montanhas Eternas',
    x: 23,
    y: 26,
    likes: [5, 11],
    egg: 15,
    story: [
      'A neve apaga as pegadas.',
      'O vento sopra entre dois picos.',
      'Os sinos do templo anunciam o retorno.',
    ],
  },
  {
    name: 'Santuário Perdido',
    x: 77,
    y: 24,
    likes: [9, 10, 6, 7],
    egg: 16,
    story: ['O portal desperta.', 'As runas revelam uma passagem.', 'A última estrela indica a saída.'],
  },
]
export const milestones = [
  [1, 150],
  [5, 300],
  [12, 1000],
  [18, 1350],
  [24, 2000],
]
export const eggChance = [0.01, 0.015, 0.02, 0.025, 0.03]
export const resonance = (species: number, r: number) =>
  elements[species].some((e) => regions[r].likes.includes(e))
export const discoveries = (s: Island) => [...new Set(s.animals.map((a) => a.species))]
export function achievements(s: Island) {
  const seen = discoveries(s),
    won = s.stars.filter(Boolean).length,
    total = seen.length
  return [
    ['Guardião da Natureza', 'Descubra Bamboo', seen.includes(0), 'r0'],
    [
      'Mestre das Chamas',
      'Evolua Pyro até adulto',
      s.animals.some((a) => a.species === 1 && a.level >= 6),
      'r1',
    ],
    ['Explorador Ancestral', 'Libere os quatro setores', s.unlocked.length === 4, 'u6'],
    [
      'Domador Celestial',
      'Descubra uma espécie Celestial ou superior',
      seen.some((i) => tier[i] >= 4),
      'r10',
    ],
    ['Campeão da Arena', 'Receba uma recompensa de temporada', !!s.awards?.length, 'league2'],
    ['Soberano Mythica', 'Complete o Codex', total === names.length, 'b3'],
    ['Pioneiro da Aurora', 'Conclua a primeira região', won > 0, 'u5'],
    ['Viajante dos confins', 'Retorne de cinco expedições', (s.records?.trips || 0) >= 5, 'j0'],
    ['Criador de lendas', 'Descubra um híbrido', seen.some((i) => elements[i].length > 1), 'act7'],
    ['Guardião do Arquipélago', 'Conclua a Academia', s.academy?.best === 15, 'u8'],
    ['Vínculo ancestral', 'Crie uma espécie no santuário', s.genes.length > 0, 'b2'],
  ].map(([title, desc, ok, icon]) => ({
    title: String(title),
    desc: String(desc),
    ok: !!ok,
    icon: String(icon),
  }))
}
export function statistics(s: Island) {
  const known = discoveries(s).length,
    wins = s.stars.filter(Boolean).length
  return [
    ['Espécies', known + ' / ' + names.length, 'u8'],
    ['Criaturas', s.animals.length, 'act4'],
    ['Evoluídas', s.animals.filter((a) => stage(a.level)).length, 'r6'],
    ['Vitórias na campanha', s.records?.wins ?? wins + ' ou mais', 'j0'],
    ['Chefes vencidos', wins, 'league1'],
    ['Expedições', s.records?.trips ?? '—', 'u6'],
    ['Nascimentos', s.records?.births ?? '—', 'b1'],
    ['Habitats', s.buildings.filter((b) => b.kind < 3).length, 'b6'],
    ['Setores', s.unlocked.length + ' / 4', 'u5'],
    [
      'Poder total',
      s.animals.reduce((n, a) => n + params(a.species, a.level).reduce((v, x) => v + x), 0),
      'act1',
    ],
  ] as const
}
export const themes = [
  ['Guardiões da Natureza', 0],
  ['Senhores das Chamas', 1],
  ['Criaturas Abissais', 7],
  ['Espíritos Ancestrais', 9],
  ['Dragões Celestiais', 6],
  ['Bestas das Tempestades', 4],
  ['Herdeiros do Cosmos', 10],
] as const
export const lives = [
  'Guarda nascentes entre bambuzais. Divide seus brotos com viajantes perdidos.',
  'Nasceu sobre basalto quente. Ao amanhecer aquece as pedras com a cauda.',
  'Vive em lagos rasos. As guelras de coral sentem o menor tremor na água.',
  'Abre trilhas nas serras. Afia seu chifre contra veios de quartzo.',
  'Persegue a tempestade nas planícies. Cada passada carrega suas presas.',
  'Marca caminhos nas geleiras com pequenos cristais de neve.',
  'Dorme entre as colunas do templo solar e desperta ao primeiro clarão.',
  'Patrulha cavernas sem luz. Localiza intrusos pelo eco das asas.',
  'Escava minas antigas. Enrola as placas do dorso ao pressentir perigo.',
  'Nasceu na cauda de um cometa. Segue o curso das constelações.',
  'Constrói ninhos nos picos. Suas penas anunciam a mudança dos ventos.',
  'Protege bosques queimados. Flores nascem da cinza que solta da juba.',
  'Cruza rios de lava. A manada se orienta pelo calor de suas presas.',
  'Patrulha fossas profundas. Sua lanterna imita a luz da superfície.',
  'Leva um jardim sobre o casco. Abre as flores quando vem a chuva.',
  'Uiva nos cumes antes dos raios. Corre sempre a favor do vento.',
  'Dança à luz da lua. As manchas nas asas confundem predadores noturnos.',
  'Bebe nas grutas de gelo. Seus galhos soam como sinos no inverno.',
  'Habita forjas abandonadas. Mede a força de cada pinça ao partir o minério.',
  'Escava dunas como se fossem ondas. Segue as vibrações da areia.',
  'Salta entre ruínas na névoa. Os chifres guardam a memória da montanha.',
  'Flutua nos mares de estrelas. Desenha mapas com os tentáculos.',
  'Vigia as folhas do mangue. A crista muda de cor antes de uma emboscada.',
  'Dorme na torre do tempo. As engrenagens das asas contam cada eclipse.',
]
