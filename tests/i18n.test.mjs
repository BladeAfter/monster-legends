import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { activate, tr, locale } from '../game/i18n.ts'
import english from '../game/locales/en.ts'
import { codes, languageTag, savedLanguage, isLanguage } from '../game/languages.ts'
import { initial } from '../game/island.ts'
import { apply } from '../game/commands.ts'
import { journal } from '../game/academy.ts'

const numeric = (s) => s.match(/\d+(?:[.,]\d+)?/g)?.sort() ?? []
test('every locale has all messages and preserves the numbers in rules', async () => {
  assert.equal(codes.length, 16)
  assert.ok(Object.keys(english).length >= 1045)
  for (const code of codes) {
    await activate(code)
    assert.equal(locale(), languageTag(code))
    if (code === 'pt') continue
    const book = (await import('../game/locales/' + code + '.ts')).default
    assert.deepEqual(Object.keys(book), Object.keys(english), code)
    for (const [key, value] of Object.entries(book)) {
      assert.ok(value.trim() && !value.includes('undefined'), code + ' ' + key)
      assert.equal(tr(key), value)
      assert.deepEqual(numeric(value), numeric(key), code + ' ' + key)
    }
    assert.equal(
      tr('Bamboo · Punho de Bambu · 17 crítico!'),
      'Bamboo · ' + book['Punho de Bambu'] + ' · 17 ' + book['crítico!'],
    )
    assert.equal(tr('Habitat de Água'), book['Habitat de'] + ' ' + book['Água'])
  }
})
test('saved language is validated by the game and survives serialization with no economy change', async () => {
  const now = 1750000000000
  let s = initial(false, now)
  const before = structuredClone(s)
  assert.equal(savedLanguage({}), 'en')
  assert.equal(savedLanguage({ english: false }), 'pt')
  for (const code of codes) {
    s = JSON.parse(JSON.stringify(apply(s, { op: 'language', language: code }, now)))
    assert.equal(savedLanguage(journal(s)), code)
    for (const field of [
      'animals',
      'buildings',
      'eggs',
      'gold',
      'food',
      'essence',
      'gems',
      'level',
      'xp',
      'stars',
    ])
      assert.deepEqual(s[field], before[field])
  }
  for (const code of ['__proto__', 'constructor', '../ru', 'pt-BR', 'invalid', {}, false, 27]) {
    assert.equal(isLanguage(code), false)
    assert.throws(() => apply(s, { op: 'language', language: code }, now))
  }
})
test('late loads cannot override more recent choices', async () => {
  await Promise.all([activate('es'), activate('ru'), activate('en')])
  assert.equal(tr('Construir'), 'Build')
  await activate('pt')
  assert.equal(tr('Construir'), 'Construir')
})

test('translate accessible labels and slot counts as well as visible buttons', async () => {
  for (const file of readdirSync('app').filter((f) => f.endsWith('.tsx'))) {
    const source = readFileSync('app/' + file, 'utf8')
    assert.doesNotMatch(source, /aria-label=["'][^"']*[A-Za-z]/, file)
  }
  await activate('en')
  assert.equal(tr('vaga'), 'slot')
  assert.equal(tr('vagas'), 'slots')
  assert.equal(tr('Configurações'), 'Settings')
  assert.equal(
    tr('Arraste para explorar. Faça uma pinça para ajustar o zoom.'),
    'Drag to explore. Pinch to zoom.',
  )
})
