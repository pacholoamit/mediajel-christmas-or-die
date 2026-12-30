import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bakeShadows, openness } from '../../tools/lib/ao.mjs'
import { Mesh } from '../../tools/lib/geo.mjs'

const LAMP = 200
/** A floor of tiles with a wall along x = 0. The last face is a lamp in the corner. */
function corner() {
  const m = new Mesh()
  m.ink(0xffffff, 'plain', { vary: 0 })
  m.patch([0, 0, 2], [4, 0, 2], [4, 0, -2], [0, 0, -2], 16, 8)
  m.patch([0, 0, 2], [0, 0, -2], [0, 3, -2], [0, 3, 2], 6, 6)
  return m.ink(0xffffff, 'plain', { vary: 0, glow: LAMP }).face([[0.1, 0.1, 0.1], [0.2, 0.1, 0.1], [0.1, 0.1, 0]])
}
const at = (m, x, y, z) => Array.from({ length: m.verts }, (_, i) => i).find((i) => Math.hypot(m.pos[i * 3] - x, m.pos[i * 3 + 1] - y, m.pos[i * 3 + 2] - z) < 0.01 && m.nor[i * 3 + 1] > 0.5)

test('open ground is open, and a corner is closed in', () => {
  const m = corner(), open = openness(m, { ground: false })
  assert.ok(open.every((o) => o >= 0 && o <= 1))
  assert.equal(open[at(m, 4, 0, 0)], 1)
  assert.ok(open[at(m, 0.25, 0, 0)] < 0.95)
  assert.ok(open[at(m, 0.25, 0, 0)] < open[at(m, 2, 0, 0)])
})

test('the ground closes in what stands on it', () => {
  const box = new Mesh()
  box.box(0, 0, 0, 1, 1, 1)
  const [on, off] = [true, false].map((ground) => openness(box, { ground }))
  const foot = Array.from({ length: box.verts }, (_, i) => i).filter((i) => box.pos[i * 3 + 1] === 0)
  assert.ok(foot.every((i) => on[i] < 0.8 && off[i] === 1))
})

test('shadows darken corners and leave lamps alone', () => {
  const m = corner(), lamp = m.verts - 1, before = [...m.col]
  bakeShadows(m, { ground: false })
  assert.ok(m.col.every((c, i) => c <= before[i] && c >= 0))
  assert.deepEqual(m.col.slice(lamp * 4), [255, 255, 255, LAMP])
  assert.ok(m.col[at(m, 0.25, 0, 0) * 4] < 254)
  assert.equal(m.col[at(m, 4, 0, 0) * 4], 255)
})
