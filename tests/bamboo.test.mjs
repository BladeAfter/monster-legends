import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { skeleton } from '../game/anatomy.ts'
import { residentArt, roam } from '../game/motion.ts'
import { sprite, stage } from '../game/lore.ts'
import { portrait } from '../game/bamboo.ts'

test('Bamboo · quatro patas na postura de marcha e retrato inteiro em cada idade', () => {
  for (const level of [1, 2, 3, 5, 6, 12]) {
    const key = residentArt(0, level)
    assert.equal(key, 'pose0-' + stage(level) * 3)
    assert.notEqual(key, sprite(0, level))
    assert.ok(existsSync('public/art/' + key + '.webp'))
    const legs = skeleton(0, level).legs
    assert.deepEqual(
      legs.map(([id]) => id),
      [0, 1, 2, 3],
    )
    assert.equal(new Set(legs.map((v) => v[3])).size, 4)
    for (const [, x, shoulder, toe, pad] of legs) {
      assert.ok(shoulder < pad && pad <= 100 && x > 0 && toe < 100)
    }
    const calls = []
    const image = {}
    const context = {
      save() {},
      restore() {},
      transform() {},
      drawImage: (...args) => calls.push(args),
    }
    portrait(context, image, 0, stage(level), 200, 217, 0, false)
    assert.deepEqual(calls, [[image, -100, -217, 200, 217]])
  }
})

test('Bamboo · quatro tempos, apoio estável nas curvas e movimento reduzido', () => {
  for (const level of [1, 3, 6]) {
    const landings = new Set()
    let last
    for (let f = 0; f < 1600; f++) {
      const r = roam(0, level, 6, 0, 1, f / 60, 0)
      assert.equal(r.pose, residentArt(0, level))
      assert.equal(r.jump, 0)
      assert.ok(r.paws.filter((p) => p.planted).length >= 2)
      if (r.walk === 1 && last?.walk === 1) {
        let landed = 0
        for (let i = 0; i < 4; i++) {
          if (!r.paws[i].planted) continue
          if (!last.paws[i].planted) {
            landings.add(r.face + '/' + i)
            landed++
            continue
          }
          const x = (p) => p.x + p.face * p.sz * p.paws[i].x
          const y = (p) => p.y + p.sz * p.paws[i].slope
          assert.ok(Math.hypot(x(last) - x(r), y(last) - y(r)) < 1e-6)
        }
        assert.ok(landed < 2)
      }
      last = r
    }
    assert.equal(landings.size, 8)
    const still = (t) => roam(0, level, 6, 0, 1, t, 0, true)
    assert.deepEqual(still(1), still(9))
    assert.ok(still(1).paws.every((p) => !p.lift && !p.tilt && !p.x))
  }
})

test('Bamboo · uma textura econômica ausente volta à mesma pose em resolução original', async (t) => {
  const { quality } = await import('../game/quality.ts')
  const { img, variant, trimImages, ready } = await import('../game/media.ts')
  const { delivery, textures } = quality
  const original = globalThis.Image
  t.after(() => {
    trimImages(true)
    Object.assign(quality, { delivery, textures })
    if (original) globalThis.Image = original
    else delete globalThis.Image
  })
  Object.assign(quality, { delivery: 0, textures: 0 })
  globalThis.Image = class {
    complete = true
    naturalWidth = 256
    naturalHeight = 255
  }
  for (const level of [1, 3, 6]) {
    const key = residentArt(0, level)
    const image = img(key)
    assert.equal(image.src, variant(key, 0))
    assert.equal(ready(image), false)
    if (image.src !== variant(key, 4)) image.onerror()
    assert.equal(image.src, variant(key, 4))
    assert.equal(ready(image), false)
    image.onload()
    assert.equal(ready(image), true)
    assert.equal(img(key), image)
    assert.doesNotMatch(image.src, /\/art\/m0-/)
  }
})

test('Bamboo · o ciclo das patas permanece legível a 15 FPS sem arrastar os pés', () => {
  for (const level of [1, 3, 6]) {
    for (const side of [4, 5, 6]) {
      let last,
        fastest = 0
      const raised = new Set()
      for (let frame = 0; frame < 15 * 32; frame++) {
        const p = roam(0, level, side, 0, 1, frame / 15, 0)
        if (last?.walk === 1 && p.walk === 1) {
          const cycles = (1 + p.beat - last.beat) % 1
          fastest = Math.max(fastest, cycles * 15)
          p.paws.forEach((paw, i) => {
            if (paw.lift > 0.035) raised.add(i)
            if (!paw.planted || !last.paws[i].planted) return
            const toe = (r) => r.x + r.face * r.sz * r.paws[i].x
            assert.ok(Math.abs(toe(last) - toe(p)) < 1e-6)
          })
        }
        last = p
      }
      assert.ok(fastest > 1 && fastest <= 2.5, String(fastest))
      assert.equal(raised.size, 4)
    }
  }
})
