import test from 'node:test'
import assert from 'node:assert/strict'
import { residentSlot, roam } from '../game/motion.ts'

test('Bamboo em dupla ou trio · quatro apoios, pausas e giros sem deslizamento', () => {
  const toe = (p, k) => [p.x + p.face * p.sz * p.paws[k].x, p.y + p.sz * p.paws[k].slope]
  for (const count of [2, 3])
    for (let i = 0; i < count; i++) {
      for (const side of [4, 5, 6])
        for (const level of [1, 3, 6]) {
          const at = (t, still = false) => roam(0, level, side, i, count, t, 9.52, still)
          assert.deepEqual(at(7, true), at(25, true))
          let last = at(0)
          const steps = new Set()
          for (let frame = 1; frame <= 15 * 23; frame++) {
            const p = at(frame / 15)
            if (!last.walk && !p.walk) assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 1e-6)
            if (last.face !== p.face) {
              assert.equal(p.walk, 0)
              assert.ok(p.turning > 0.8)
            }
            assert.ok((p.x - last.x) * p.face > -1e-6)
            for (const [k, paw] of p.paws.entries()) {
              if (paw.lift > 0.035) steps.add(k)
              if (p.walk === 1 && last.walk === 1 && paw.planted && last.paws[k].planted) {
                const [x, y] = toe(last, k)
                const [u, v] = toe(p, k)
                assert.ok(Math.hypot(x - u, y - v) < 1e-6)
              }
            }
            last = p
          }
          assert.equal(steps.size, 4)
        }
    }
})

test('vizinhos de ritmos diferentes se cumprimentam aos pares e mantêm a posição ao mudar o zoom', () => {
  for (const ids of [
    [0, 11],
    [14, 0, 22],
    [0, 11, 14],
    [22, 14, 0],
    [6, 1, 12],
  ]) {
    const met = new Set()
    for (let f = 0; f < 22 * 30; f++) {
      const poses = ids.map((id, i) => {
        const at = (extras) => roam(id, 6, 6, i, ids.length, f / 30, 2.79, false, extras)
        const p = at(true),
          far = at(false)
        assert.equal(p.x, far.x)
        assert.equal(p.y, far.y)
        assert.equal(p.face, far.face)
        assert.equal(far.social, 0)
        return p
      })
      for (let i = 1; i < poses.length; i++) {
        const a = poses[i - 1],
          b = poses[i]
        assert.ok(b.x - a.x >= (a.sz + b.sz) / 2)
      }
      const pair = poses.filter((p) => p.social > 0.95)
      if (!pair.length) continue
      assert.equal(pair.length, 2)
      assert.equal(pair[0].face, 1)
      assert.equal(pair[1].face, -1)
      for (const p of pair) {
        assert.ok(!p.walk && !p.flight && !p.turning)
        met.add(poses.indexOf(p))
      }
    }
    assert.equal(met.size, ids.length)
  }
})

test('quarto e quinto moradores · só uma posição troca por vez, sem duplicar ou ocultar os demais', () => {
  for (const total of [3, 4, 5]) {
    const slots = (t) => [0, 1, 2].map((i) => residentSlot(total, i, t))
    const seen = new Set()
    for (let turn = 1; turn <= 15; turn++) {
      const t = 24 * turn
      const before = slots(t - 1),
        after = slots(t + 1)
      assert.equal(new Set(after.map((p) => p.index)).size, 3)
      assert.equal(after.filter((p, i) => p.index !== before[i].index).length, total > 3 ? 1 : 0)
      for (const [i, p] of after.entries()) {
        seen.add(p.index)
        if (before[i].index === p.index) assert.equal(slots(t)[i].opacity, 1)
        else {
          assert.equal(slots(t)[i].opacity, 0)
          for (const dt of [-0.2, 0.2]) assert.ok(Math.abs(slots(t + dt)[i].opacity - 0.5) < 1e-6)
        }
      }
    }
    assert.equal(seen.size, total)
  }
})
