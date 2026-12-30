import assert from 'node:assert/strict'
import { test } from 'node:test'
import { thin } from '../../tools/lib/decimate.mjs'
import { area, looseEdges, volume } from './surface.mjs'

const SEG = 24, RINGS = 16

/** A ball of radius 1 with shared points. Its upper half is region 1, its lower half region 0. */
function ball() {
  const points = [[0, -1, 0], [0, 1, 0]], faces = []
  const at = (j, i) => 2 + (j - 1) * SEG + (i % SEG)
  for (let j = 1; j < RINGS; j++) {
    const a = -Math.PI / 2 + (j / RINGS) * Math.PI
    for (let i = 0; i < SEG; i++) points.push([Math.cos(a) * Math.cos((i / SEG) * 2 * Math.PI), Math.sin(a), Math.cos(a) * Math.sin((i / SEG) * 2 * Math.PI)])
  }
  for (let i = 0; i < SEG; i++) {
    faces.push([0, at(1, i), at(1, i + 1), 0], [1, at(RINGS - 1, i + 1), at(RINGS - 1, i), 1])
    for (let j = 1; j + 1 < RINGS; j++) faces.push([at(j, i), at(j + 1, i), at(j + 1, i + 1), j < RINGS / 2 ? 0 : 1], [at(j, i), at(j + 1, i + 1), at(j, i + 1), j < RINGS / 2 ? 0 : 1])
  }
  return { points, faces }
}
const shape = (points, faces) => faces.map((f) => f.slice(0, 3).map((i) => points[i]))

test('fewer triangles, still closed, and nearly the same size', () => {
  const { points, faces } = ball(), before = volume(shape(points, faces))
  assert.equal(looseEdges(shape(points, faces)), 0)
  const less = thin({ points, faces }, 200)
  assert.ok(less.length <= 200 && less.length > 150, `${less.length} triangles`)
  assert.equal(looseEdges(shape(points, less)), 0)
  assert.ok(volume(shape(points, less)) / before > 0.93)
})

test('what goes in is left alone', () => {
  const { points, faces } = ball(), copy = structuredClone({ points, faces })
  thin({ points, faces }, 100)
  assert.deepEqual({ points, faces }, copy)
})

test('the line between two regions stays where it is', () => {
  const { points, faces } = ball(), less = thin({ points, faces }, 220)
  const above = new Set(less.filter((f) => f[3] === 1).flatMap((f) => f.slice(0, 3))), below = new Set(less.filter((f) => f[3] === 0).flatMap((f) => f.slice(0, 3)))
  const shared = [...above].filter((i) => below.has(i))
  assert.ok(shared.length >= 3)
  assert.ok(shared.every((i) => Math.abs(points[i][1]) < 1e-9), 'all on the equator')
})

test('dear places keep more of their triangles', () => {
  const { points, faces } = ball()
  const left = (weight) => thin({ points, faces }, 200, { weight }).filter((f) => f[3] === 1).length
  assert.ok(left((i) => (points[i][1] > 0 ? 50 : 1)) > left(() => 1) * 1.3)
})

test('careful keeps the outline and the hole of a flat sheet, loose lets them go', () => {
  const points = [], faces = [], at = (i, j) => j * 9 + i
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) points.push([i, j, 0])
  const isHole = (i, j) => i > 2 && i < 5 && j > 2 && j < 5
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (!isHole(i, j)) faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), 0], [at(i, j), at(i + 1, j + 1), at(i, j + 1), 0])
  const left = (options) => shape(points, thin({ points, faces }, 10, options)).reduce((sum, t) => sum + area(t), 0)
  assert.equal(left({}), 60)
  assert.ok(left({ loose: true, border: 0 }) < 30)
})

test('no two triangles are left back to back', () => {
  const { points, faces } = ball()
  const less = thin({ points, faces }, 12, { loose: true, border: 1 }), names = less.map((f) => f.slice(0, 3).sort((a, b) => a - b).join())
  assert.equal(new Set(names).size, names.length)
})
