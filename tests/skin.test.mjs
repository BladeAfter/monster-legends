import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { bindSkin, poseSkin } from '../game/skin.ts'
import { rasterize } from '../game/gait.ts'
import { anchor, roam, residentArt } from '../game/motion.ts'
import { names } from '../game/lore.ts'

test('Pele contínua · a malha de cada forma preserva as margens e a ordem dos vértices', async () => {
  // Bamboo has independent standing textures and a dedicated four-paw rig.
  for (let id = 1; id < names.length; id++)
    for (const level of [1, 3, 6]) {
      const key = residentArt(id, level)
      const { width, height } = await sharp('public/art/' + key + '.webp').metadata()
      const aspect = height / width
      for (const n of [12, 20, 32]) {
        const skin = bindSkin(id, level, n)
        let before
        for (const t of [0, 0.73, 2.38, 4.5, 6.55, 7.01, 7.59, 8.02, 10.2, 14.35, 20.93, 22.12]) {
          const r = roam(id, level, 6, 0, 1, t, 0)
          const xy = poseSkin(skin, r, aspect)
          if (!before) before = xy.slice()
          else if (t === 2.38) assert.notDeepEqual(xy, before, key)
          for (let k = 0; k < xy.length; k += 2) {
            const x = xy[k],
              y = xy[k + 1]
            if (!(x > -24 && x < 124 && y * aspect > -33 && (y - 100) * aspect < 33))
              assert.fail(key + ' fora do quadro')
            if ((k / 2) % (n + 1) && y <= xy[k - 1]) assert.fail(key + ' dobra vertical')
            if (k >= 2 * (n + 1) && x <= xy[k - 2 * (n + 1)]) assert.fail(key + ' dobra horizontal')
          }
        }
      }
    }
})

test('O rosto e o tronco continuam unidos durante passos, voo e interação', () => {
  // An opaque test texture makes a single missed scanline observable.
  const surface = (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) })
  const src = surface(80, 80),
    dst = surface(120, 134)
  src.data.fill(255)
  for (const id of [1, 4, 6, 7, 9, 11, 13, 15, 16, 18, 19, 21, 23]) {
    const s = bindSkin(id, 3, 20)
    for (const t of [1.242, 6.78, 9.96, 15.2]) {
      poseSkin(s, roam(id, 3, 6, 0, 1, t, 0), 1)
      rasterize(s, src, dst, new Uint16Array(21))
      for (let y = 43; y < 91; y++)
        for (let x = 37; x < 83; x++) {
          if (dst.data[4 * (y * dst.width + x) + 3] !== 255) assert.fail(names[id] + ' com falha no corpo')
        }
    }
  }
})

test('Nos retratos e na arena as patas em repouso não caminham no lugar', () => {
  for (const id of names.keys()) {
    const r = anchor(roam(id, 6, 6, 0, 1, 1.9, 0))
    assert.equal(r.active, false)
    assert.equal(r.jump, 0)
    assert.ok(r.paws.every((p) => p.planted && !p.lift && !p.slope && !p.x && !p.tilt))
  }
})
