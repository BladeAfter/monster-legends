export const divisions = ['Bronze', 'Prata', 'Ouro', 'Esmeralda', 'Diamante', 'Mítica']
export const floors = [0, 1050, 1150, 1300, 1500, 1700]
export const division = (points: number) => Math.max(0, floors.filter((v) => v <= points).length - 1)
export const seasonKey = (now: number) => new Date(now).toISOString().slice(0, 7)
export const seasonEnd = (now: number) => {
  const d = new Date(now)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
}
export const waitBetween = 15 * 60000
export const formatSeason = (s: string, locale = 'pt-BR') =>
  new Date(s + '-01T00:00Z').toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const delta = (a: number, b: number, win: boolean) => {
  const expected = 1 / (1 + 10 ** ((b - a) / 400))
  return (win ? 1 : -1) * Math.max(1, Math.round(32 * (win ? 1 - expected : expected)))
}
export type Player = {
  tag: string
  points: number
  wins: number
  losses: number
  active: number
  team: number[]
  place: number
  badge?: number
}
export type Past = {
  tag: string
  change: number
  stamp: number
  resigned: number
  attack: boolean
  season: string
}
export type Board = {
  me: (Player & { attacks: number }) | null
  season: string
  leaders: Player[]
  rivals: Player[]
  total: number
  played: Past[]
  prize?: { season: string; points: number }
  retry?: number
}
export type Match = {
  duel: string
  season: string
  attacker: string
  defender: string
  mine: number
  theirs: number
  change?: number
  resigned?: boolean
}
