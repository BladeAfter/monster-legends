export const locales = {
  en: 'English',
  pt: 'Português (Brasil)',
  es: 'Español',
  ru: 'Русский',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  tr: 'Türkçe',
  ar: 'العربية',
  hi: 'हिन्दी',
  id: 'Bahasa Indonesia',
  vi: 'Tiếng Việt',
  th: 'ไทย',
  ja: '日本語',
  ko: '한국어',
  zh: '简体中文',
} as const
export type Language = keyof typeof locales
export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(locales, value)
export const codes = Object.keys(locales) as Language[]
export const languageTag = (language: Language) =>
  language === 'pt' ? 'pt-BR' : language === 'zh' ? 'zh-Hans' : language
export function savedLanguage(p: { language?: Language; english?: boolean }): Language {
  return isLanguage(p.language) ? p.language : p.english === false ? 'pt' : 'en'
}
