import worker from './dist/worker.mjs'
import { database } from './scripts/sqlite.mjs'
import { createHmac, randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const token = randomUUID()
const env = { ENABLE_TEST_ISLAND: 'true', TELEGRAM_BOT_TOKEN: token, DB: database() }
const payload = 'auth_date=' + Math.floor(Date.now() / 1000) + '\nuser=' + JSON.stringify({ id: 123 })
const signature = createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest())
  .update(payload)
  .digest('hex')
const auth = new URLSearchParams(payload.replace('\n', '&')).toString() + '&hash=' + signature
const call = (id, data = auth, body) =>
  worker.fetch(
    new Request('https://example.invalid/api/island?id=' + id, {
      headers: { 'x-telegram-init-data': data, 'content-type': 'application/json' },
      method: body ? 'POST' : 'GET',
      body: JSON.stringify(body),
    }),
    env,
  )
assert.equal((await call('vale', '')).status, 401)
assert.equal((await call('vale', auth + 'x')).status, 401)
const read = async (id) => (await (await call(id)).json()).state
const v = await read('vale')
assert.equal(v.buildings.length, 184)
assert.equal(v.animals.length, 12)
assert.equal(v.buildings.filter((b) => b.kind === 2).length, 8)
assert.equal((await read('aurora')).animals.length, 2)
const action = { version: 0, key: randomUUID(), action: { op: 'feed', id: v.animals[0].id } }
for (let i = 0; i < 2; i++) assert.equal((await call('vale', auth, action)).status, 200)
assert.equal((await read('vale')).food, 490)
assert.equal((await read('aurora')).food, 500)
assert.equal((await read('vale')).animals[0].level, 2)
console.log(
  'OK · assinatura, isolamento, vila completa, alimentação, repetição e leitura do banco em memória',
)

const dispatch = async (action, expected = 200) => {
  const version = (await read('vale')).version
  const body = { action, version, key: randomUUID() }
  const r = await call('vale', auth, body)
  assert.equal(r.status, expected, JSON.stringify(action))
  if (expected === 200) {
    const duplicate = await call('vale', auth, body)
    assert.equal(duplicate.status, 200)
    assert.equal((await read('vale')).version, version + 1)
  }
  return read('vale')
}
const parents = v.animals.slice(0, 2).map((a) => a.id)
const breed = { op: 'breed', ids: parents }
await dispatch(breed, 422)
for (const id of parents)
  while ((await read('vale')).animals.find((a) => a.id === id).level < 6) await dispatch({ op: 'feed', id })
const result = await dispatch(breed)
assert.equal(result.gold, v.gold - 60)
assert.equal(result.eggs.length, 1)
assert.equal(result.food, 200)
await dispatch(breed, 422)
const incubator = v.buildings.find((b) => b.kind === 4)
const incubate = { op: 'incubate', id: incubator.id, index: 0 }
await dispatch(incubate, 422)
await dispatch({ op: 'speed', index: 0 })
await dispatch(incubate)
await dispatch(incubate, 422)
await dispatch({ op: 'speed', index: 0 })
const natural = [0, 1, 2, 3, 4, 5, 6, 7, 3, 6, 6, 1][result.eggs[0].species]
const home = v.buildings.find((b) => b.element === natural)
const hatch = { op: 'hatch', id: home.id, index: 0 }
if (v.animals.filter((a) => a.home === home.id).length === 3) {
  await dispatch(hatch, 422)
  assert.equal((await read('vale')).eggs.length, 1)
  await dispatch({ op: 'upgrade', id: home.id })
  await dispatch({ op: 'upgrade', id: home.id })
}
const born = await dispatch(hatch)
assert.equal(born.animals.length, 13)
assert.equal(born.animals.at(-1).species, result.eggs[0].species)
assert.equal(born.eggs.length, 0)
await dispatch(hatch, 422)
console.log('OK · par adulto, saldo, formação, incubação, nascimento e idempotência')
let battle = await dispatch({ op: 'start', index: 0, ids: v.animals.slice(0, 3).map((p) => p.id) })
for (let i = 0; i < 100 && !battle.fight.result; i++) {
  battle = await dispatch({ op: 'turn', auto: true })
  assert.ok([0, 1, 2].includes(battle.fight.skill))
  assert.ok(battle.fight.damage > 0)
}
assert.ok(battle.fight.result)
await dispatch({ op: 'turn', auto: true }, 422)
await dispatch({ op: 'finish' })
assert.equal((await read('vale')).fight, undefined)
assert.equal((await read('aurora')).animals.length, 2)
console.log('OK · turnos, tipos de ataque, encerramento e persistência por ilha')
function session(id) {
  const str = 'auth_date=' + Math.floor(Date.now() / 1000) + '\nuser=' + JSON.stringify({ id })
  return (
    new URLSearchParams(str.replace('\n', '&')).toString() +
    '&hash=' +
    createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest()).update(str).digest('hex')
  )
}
const island = async (a) => (await (await call('vale', a)).json()).state
const board = async (a) => (await (await call('vale&league=1', a)).json()).board
async function fire(a, action, status = 200) {
  const v = await island(a)
  const msg = { key: randomUUID(), version: v.version, action }
  const r = await call('vale', a, msg)
  assert.equal(r.status, status, JSON.stringify(action) + ' ' + JSON.stringify((await r.json()).error))
  if (status === 200) {
    assert.equal((await call('vale', a, msg)).status, 200)
    assert.equal((await island(a)).version, v.version + 1)
  }
  return island(a)
}
const a = session(311),
  b = session(312),
  c = session(313)
const defense = { op: 'defense', ids: ['pet-0', 'pet-1', 'pet-2'] }
await fire(a, { ...defense, ids: ['pet-1', 'pet-1', 'pet-2'] }, 422)
await fire(a, defense)
assert.equal((await board(a)).rivals.length, 0)
await fire(b, defense)
const rival = (await board(a)).rivals[0]
await fire(a, { op: 'duel', id: rival.tag })
await fire(a, { op: 'resign' })
await fire(a, { op: 'finish' })
assert.equal((await board(a)).rivals.length, 0)
assert.equal((await board(b)).me.wins, 1)
assert.equal((await board(a)).leaders.length, 2)
assert.equal((await board(b)).played.length, 1)
assert.equal((await board(c)).me, null)
console.log('OK · PvP entre contas assinadas, defesa, placar, histórico e intervalo')
const costBefore = await island(c)
const cash = await fire(c, { op: 'exchange', index: 0, id: 'coins0/250/1/2', amount: 1000000 })
assert.equal(cash.gold, costBefore.gold + 250)
env.MARKET_RATES = '{"coins0":{"amount":301,"price":2},"fruit0":false}'
await fire(c, { op: 'exchange', index: 0, id: 'coins0/250/1/2' }, 409)
await fire(c, { op: 'exchange', index: 6 }, 422)
await fire(c, { op: 'exchange', index: 0, id: 'coins0/301/2/2' })
console.log('OK · troca, cotação atualizada e pacote inativo')
const tower = cash.buildings.find((t) => t.kind === 4)
const log = (act) => fire(c, act)
await log({ op: 'buy', index: 1 })
const place = { op: 'incubate', id: tower.id, index: 0, nest: 1 }
await fire(c, place, 422)
await log({ op: 'upgrade', id: tower.id })
await fire(c, { ...place, id: incubator.id }, 422)
const assigned = await log(place)
assert.equal(assigned.eggs[0].end - assigned.eggs[0].started, 20000)
const hatchAction = { op: 'birth', index: 0, nest: 1, id: tower.id, now: Date.now() + 900000 }
await fire(c, hatchAction, 422)
const hurried = await log({ op: 'speed', index: 0, price: 0 })
assert.equal(hurried.gems, assigned.gems - 1)
await fire(c, { op: 'speed', index: 0 }, 422)
const saved = await log(hatchAction)
const baby = saved.animals.at(-1)
assert.equal(saved.eggs.length, 0)
assert.equal(saved.animals.length, cash.animals.length + 1)
assert.equal(baby.home, undefined)
await fire(c, hatchAction, 422)
await fire(c, { op: 'relocate', id: baby.id, home: cash.buildings.find((b) => b.element === 0).id }, 422)
const house = cash.buildings.find((b) => b.element === 1)
const moved = await log({ op: 'relocate', id: baby.id, home: house.id })
assert.equal(moved.animals.at(-1).home, house.id)
console.log('OK · incubadora, titularidade, relógio, custo, reserva, lar e entrega única')

const trainee2 = session(315)
const aurora = async () => (await (await call('aurora', trainee2)).json()).state
async function classAction(action, status = 200) {
  const { version } = await aurora()
  const msg = { action, version, key: randomUUID() }
  assert.equal((await call('aurora', trainee2, msg)).status, status)
  if (status === 200) assert.equal((await call('aurora', trainee2, msg)).status, 200)
  return aurora()
}
await classAction({ op: 'learn', index: 0 }, 422)
for (const index of [0, 1, 2, 3]) await classAction({ op: 'lesson', index, id: 'pet-0' })
const collection = await classAction({ op: 'collect', id: 'origin-0' })
assert.equal(collection.academy.step, 4)
const reward = await classAction({ op: 'learn', index: 0 })
assert.equal(reward.food, collection.food + 10)
await classAction({ op: 'setting', index: 4, auto: true })
await classAction({ op: 'restart' })
await classAction({ op: 'learn', index: 0 }, 422)
const reconnect = await aurora()
assert.equal(reconnect.food, reward.food)
assert.equal(reconnect.academy.step, 0)
assert.equal(reconnect.academy.best, 4)
assert.equal(reconnect.academy.flags[4], true)
assert.deepEqual(reconnect.academy.claims, [0])
console.log('OK · Academia, preferências, sessão renovada e resgate único')

const original = await aurora()
for (const language of 'en pt es ru fr de it tr ar hi id vi th ja ko zh'.split(' ')) {
  const updated = await classAction({ op: 'language', language })
  assert.equal(updated.academy.language, language)
  const savedAgain = (await (await call('aurora', session(315))).json()).state
  assert.equal(savedAgain.academy.language, language)
  for (const field of ['gold', 'food', 'eggs', 'animals', 'buildings', 'essence', 'gems', 'xp', 'level']) {
    assert.deepEqual(savedAgain[field], original[field])
  }
  assert.deepEqual(savedAgain.academy.claims, original.academy.claims)
}
await classAction({ op: 'language', language: '../en' }, 422)
assert.equal((await aurora()).academy.language, 'zh')
console.log('OK · 16 idiomas no banco, validação, nova sessão e preservação da conta')
