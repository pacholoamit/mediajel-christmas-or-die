import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAYER, Mesh, dot, random, reach, soften } from '../../tools/lib/geo.mjs'
import { bounds, looseEdges, near, normals, triangles, volume } from './surface.mjs'

const built = (draw) => {
  const m = new Mesh(3)
  draw(m)
  return m
}
const CLOSED = {
  box: [(m) => m.box(1, 0, 2, 2, 3, 4, { skip: '' }), 24],
  'box, split and tapered': [(m) => m.box(0, 0, 0, 2, 3, 2, { skip: '', split: 0.5, taper: 0.5 }), 7],
  slab: [(m) => m.slab([0, 0, 0], [1, 2, 3], { skip: '' }), 6],
  'smooth lathe': [(m) => m.lathe([{ y: 0, r: 1 }, { y: 2, r: 1 }], 64, { base: true }), 2 * Math.PI],
  'hard-edged cone': [(m) => m.cyl(4, 0, 1, 1, 3, 64, { r2: 0, smooth: false, base: true }), Math.PI],
  rod: [(m) => m.rod([0, 0, 0], [3, 4, 0], 0.5, 48, { cap: true }), 5 * Math.PI * 0.25],
  lump: [(m) => m.lump(1, 2, 3, 1, { seg: 40, rings: 30 }), (4 / 3) * Math.PI],
  'long, flat lump': [(m) => m.lump(0, 0, 0, 1, { seg: 40, rings: 30, squash: 0.5, long: 2 }), (4 / 3) * Math.PI],
  'L pushed out': [(m) => m.extrude([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], 2, { back: true }), 6],
  'L drawn clockwise': [(m) => m.extrude([[0, 2], [1, 2], [1, 1], [2, 1], [2, 0], [0, 0]], 2, { back: true }), 6],
}

for (const [name, [draw, holds]] of Object.entries(CLOSED)) {
  test(`${name}: closed, facing outwards, and as large as it should be`, () => {
    const m = built(draw), tris = triangles(m)
    assert.equal(looseEdges(tris), 0)
    assert.ok(Math.abs(volume(tris) / holds - 1) < 0.02, `holds ${volume(tris)}, not ${holds}`)
    assert.ok(normals(m).every((n) => Math.abs(Math.hypot(...n) - 1) < 1e-6), 'normals of length 1')
  })
}

test('a rough lump stays closed, and the same seed gives the same one', () => {
  const rough = () => built((m) => m.lump(0, 0, 0, 1, { rough: 0.3, seg: 9, rings: 5 }))
  assert.equal(looseEdges(triangles(rough())), 0)
  assert.deepEqual(rough().pos, rough().pos)
  assert.notDeepEqual(rough().pos, built((m) => m.lump(0, 0, 0, 1, { seg: 9, rings: 5 })).pos)
})

test('half a lump lies on its middle', () => {
  const { lo, hi } = bounds(built((m) => m.lump(0, 1, 0, 0.5, { half: true })).pos)
  assert.ok(near([lo[1], hi[1]], [1, 1.5]))
})

test('a box leaves out the sides it is told to', () => {
  const whole = built((m) => m.box(0, 0, 0, 1, 1, 1, { skip: '' }))
  assert.equal(whole.tris, 12)
  for (const side of 'xXyYzZ') {
    const m = built((k) => k.box(0, 0, 0, 1, 1, 1, { skip: side })), axis = 'xyz'.indexOf(side.toLowerCase()), sign = side === side.toLowerCase() ? -1 : 1
    assert.equal(m.tris, 10)
    assert.ok(normals(m).every((n) => n[axis] * sign < 0.5), `nothing faces ${side}`)
  }
})

test('a tube follows its points with the radii it was given', () => {
  const m = built((k) => k.tube([[0, 0, 0], [0, 2, 0], [0, 4, 0]], [1, 0.5, 0.25], 16))
  const wide = (y) => bounds(m.pos.flatMap((_, i) => (i % 3 === 0 && m.pos[i + 1] === y ? m.pos.slice(i, i + 3) : []))).hi
  assert.ok(near([0, 2, 4].map((y) => Math.max(wide(y)[0], wide(y)[2])), [1, 0.5, 0.25]))
  assert.equal(m.tris, 2 * 2 * 16)
  assert.equal(built((k) => k.line([[0, 0, 0], [1, 0, 0], [1, 1, 0]], 0.1, 4)).tris, 2 * 2 * 4)
})

test('frames move, turn and scale what is drawn in them, normals too', () => {
  const m = built((k) => k.at({ x: 10, ry: Math.PI / 2, s: 2 }, () => k.face([[1, 0, 0], [1, 1, 0], [1, 1, 1]])))
  assert.ok(near(m.pos.slice(0, 3), [10, 0, 2]))
  assert.ok(near(normals(m)[0], [0, 0, 1]))
  assert.ok(near(m.at({}, () => m.face([[0, 0, 0], [1, 0, 0], [0, 1, 0]])).pos.slice(9, 12), [0, 0, 0]), 'and the frame is gone afterwards')
})

test('ink reaches every vertex, and stays within a byte', () => {
  const m = built((k) => k.ink(0xff8000, 'ice', { glow: 77, cloth: 5, vary: 0.5 }).box(0, 0, 0, 1, 1, 1).lump(0, 0, 0, 1))
  assert.ok(m.col.every((c) => c >= 0 && c <= 255))
  for (let i = 0; i < m.verts; i++) {
    assert.equal(m.col[i * 4 + 2], 0)
    assert.deepEqual([m.col[i * 4 + 3], ...m.mat.slice(i * 2, i * 2 + 2)], [77, LAYER.ice, 5])
  }
})

test('a stamped copy is the same shape somewhere else', () => {
  const lump = built((k) => k.lump(0, 0, 0, 1, { rough: 0.2 }))
  const m = built((k) => k.at({ y: 5 }, () => k.stamp(lump)))
  assert.ok(near(m.pos, lump.pos.map((v, i) => (i % 3 === 1 ? v + 5 : v))))
  assert.ok(near(m.nor, lump.nor))
  assert.deepEqual(m.idx, lump.idx)
})

test('softening shares corners without moving them, and keeps opposite faces apart', () => {
  const box = built((k) => k.ink(0x808080, 'plain', { vary: 0 }).box(0, 0, 0, 1, 1, 1, { skip: '' })), soft = soften(box)
  assert.equal(soft.verts, 8)
  assert.deepEqual(triangles(soft), triangles(box))
  const leaf = [[0, 0, 0], [1, 0, 0], [0, 1, 0]]
  const both = soften(built((k) => k.ink(0x808080, 'plain', { vary: 0 }).face(leaf).face([...leaf].reverse())))
  assert.equal(both.verts, 6)
  assert.ok(dot(normals(both)[0], normals(both)[3]) < -0.99)
})

test('random numbers repeat for a seed and fill 0 to 1', () => {
  const list = (seed) => Array.from({ length: 500 }, random(seed))
  assert.deepEqual(list(4), list(4))
  assert.notDeepEqual(list(4), list(5))
  assert.ok(list(4).every((v) => v >= 0 && v < 1) && Math.max(...list(4)) > 0.95 && Math.min(...list(4)) < 0.05)
})

test('reach finds how far forward a triangle lies, and says so when it misses', () => {
  const t = [[1, 0, 0], [3, 2, 0], [1, 0, 2]]
  assert.equal(reach(t, 1, 0.5), 2)
  assert.equal(reach(t, 5, 5), -Infinity)
  assert.equal(reach([[0, 0, 0], [1, 0, 0], [2, 0, 0]], 0, 0), -Infinity, 'seen from its edge')
})
