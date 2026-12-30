import { type Language, languageTag } from './languages.ts'
import english from './locales/en.ts'
type Dictionary = Record<string, string>
const dictionaries: Partial<Record<Language, () => Promise<{ default: Dictionary }>>> = {
  es: () => import('./locales/es.ts'),
  ru: () => import('./locales/ru.ts'),
  fr: () => import('./locales/fr.ts'),
  de: () => import('./locales/de.ts'),
  it: () => import('./locales/it.ts'),
  tr: () => import('./locales/tr.ts'),
  ar: () => import('./locales/ar.ts'),
  hi: () => import('./locales/hi.ts'),
  id: () => import('./locales/id.ts'),
  vi: () => import('./locales/vi.ts'),
  th: () => import('./locales/th.ts'),
  ja: () => import('./locales/ja.ts'),
  ko: () => import('./locales/ko.ts'),
  zh: () => import('./locales/zh.ts'),
}
const books = new Map<Language, Dictionary>([
  ['en', english],
  ['pt', {}],
])
const subscribers = new Set<() => void>()
export function onLanguageChange(cb: () => void) {
  subscribers.add(cb)
  return () => {
    subscribers.delete(cb)
  }
}
export let language: Language = 'en'
export function currentLanguage() {
  return language
}
export const locale = () => languageTag(language)
export async function preload(language: Language) {
  if (books.has(language)) return
  const mod = await dictionaries[language]!()
  books.set(language, mod.default)
}
let ticket = 0
export async function activate(code: Language) {
  const mine = ++ticket
  await preload(code)
  if (ticket !== mine) return
  language = code
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale()
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr'
    const description = document.querySelector('meta[name="description"]')
    if (description)
      description.setAttribute(
        'content',
        tr('Explore o arquipélago, cuide de seus guardiões e descubra novas espécies.'),
      )
  }
  for (const update of subscribers) update()
}
const escape = (s: string) => s.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&')
// Legacy messages also arrive in compound form, e.g. a combat log with
// an attack name, damage and modifier. Translate complete known segments.
const terms = Object.keys(english).sort((a, b) => b.length - a.length)
const token = new RegExp('(^|[^\\p{L}\\p{M}])(' + terms.map(escape).join('|') + ')(?![\\p{L}\\p{M}])', 'gu')
const lookup = (key: string) => books.get(language)?.[key] ?? english[key] ?? key
const memo = new Map<string, string>()
export function tr<T>(value: T): T {
  if (language === 'pt' || typeof value !== 'string' || !value) return value
  if (Object.hasOwn(english, value)) return lookup(value) as T
  if (!/[A-Za-zÀ-ÿ]/.test(value)) return value
  const id = language + '|' + value
  let result = memo.get(id)
  if (result === undefined) {
    result = value.replace(token, (_, sep, key) => sep + lookup(key))
    if (memo.size >= 512) memo.clear()
    memo.set(id, result)
  }
  return result as T
}
