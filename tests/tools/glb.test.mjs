import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { Glb, apply, fromTurn, invert, times } from '../../tools/lib/glb.mjs'
import { GlbWriter } from './glb-writer.mjs'
import { near } from './surface.mjs'

const folder = mkdtempSync(join(tmpdir(), 'glb-test-'))
after(() => rmSync(folder, { recursive: true }))

const QUARTER = [0, 0, Math.SQRT1_2, Math.SQRT1_2]
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const LEAF = [[0, 1, 0], [0, 2, 0], [1, 2, 0]]
const PULLS = [[255, 0, 0, 0], [51, 204, 0, 0], [0, 255, 0, 0]]

/** Two bones, one on top of the other, a leaf that they pull at, a lamp that nothing pulls at, and four clips. */
function sample() {
  const glb = new GlbWriter(), { json } = glb
  json.nodes = [{ name: 'Root', children: [1] }, { name: 'Tip', translation: [0, 1, 0] }]
  json.skins.push({ joints: [1, 0], inverseBindMatrices: glb.store([[...IDENTITY.slice(0, 13), -1, 0, 1], IDENTITY], 'MAT4') })
  const tris = glb.store([0, 1, 2], 'SCALAR', Uint16Array)
  const leaf = {
    POSITION: glb.store(LEAF, 'VEC3'), TEXCOORD_0: glb.store([[0, 0], [0, 1], [1, 1]], 'VEC2'),
    JOINTS_0: glb.store([[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]], 'VEC4', Uint8Array), WEIGHTS_0: glb.store(PULLS, 'VEC4', Uint8Array, { normalized: true }),
  }
  // Positions with four other bytes after each, as some programs write them
  const mixed = Buffer.from(Float32Array.from(LEAF.flatMap((p) => [...p, 99])).buffer)
  const lamp = json.accessors.push({ bufferView: glb.view(mixed, { byteStride: 16 }), componentType: 5126, count: 3, type: 'VEC3' }) - 1
  json.meshes.push({ primitives: [{ attributes: leaf, indices: tris, material: glb.material('Green') }] }, { primitives: [{ attributes: { POSITION: lamp }, indices: tris, material: glb.material('Glass') }] })
  json.nodes.push({ name: 'Leaf', mesh: 0, skin: 0 }, { name: 'Lamp', mesh: 1, matrix: [...IDENTITY.slice(0, 12), 5, 0, 0, 1] })

  const clip = (name, path, keys, type, interpolation) => {
    const sampler = { input: glb.store(keys.map((_, i) => i * 2), 'SCALAR'), output: glb.store(keys.flat(interpolation === 'CUBICSPLINE' ? 1 : 0), type), interpolation }
    json.animations.push({ name, samplers: [sampler], channels: [{ sampler: 0, target: { node: 1, path } }] })
  }
  clip('Rig|Bend', 'rotation', [[0, 0, 0, 1], QUARTER], 'VEC4')
  clip('Rise', 'translation', [[0, 1, 0], [0, 3, 0]], 'VEC3')
  clip('Jump', 'translation', [[0, 1, 0], [0, 3, 0]], 'VEC3', 'STEP')
  clip('Swell', 'scale', [[[9, 9, 9], [1, 1, 1], [9, 9, 9]], [[9, 9, 9], [2, 2, 2], [9, 9, 9]]], 'VEC3', 'CUBICSPLINE')
  return glb.bytes()
}
writeFileSync(join(folder, 'sample.glb'), sample())
const glb = new Glb(join(folder, 'sample.glb'))
const tip = (name, time, bend) => apply(glb.pose(name && glb.clip(name), time, bend)[1], [1, 0, 0])

test('the skeleton is read back as it was written', () => {
  assert.deepEqual(glb.nodes.map((n) => n.name), ['Root', 'Tip', 'Leaf', 'Lamp'])
  assert.equal(glb.parent.get(glb.byName.get('Tip')), glb.byName.get('Root'))
  assert.deepEqual(tip(null, 0), [1, 1, 0])
})

test('parts come with their bones, weights that add up to 1, and their materials', () => {
  const [leaf, lamp] = glb.parts()
  assert.deepEqual([leaf.name, leaf.material, leaf.tris], ['Leaf', 'Green', [0, 1, 2]])
  assert.deepEqual(leaf.points, LEAF)
  assert.deepEqual(leaf.uv, [[0, 0], [0, 1], [1, 1]])
  assert.deepEqual(leaf.joints[0].slice(0, 2), [1, 0], 'joints are numbers of nodes')
  assert.ok(leaf.weights.every((w) => Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9))
  assert.ok(near(leaf.weights[1], [0.2, 0.8, 0, 0]))
  assert.deepEqual(apply(leaf.bind.get(1), [0, 1, 0]), [0, 0, 0])
  assert.deepEqual([lamp.points, lamp.joints, lamp.uv], [LEAF, null, null])
  assert.deepEqual(apply(glb.pose(null, 0)[lamp.node], [0, 0, 0]), [5, 0, 0])
})

test('clips turn, move and scale, evenly between their keys', () => {
  assert.equal(glb.clip('Bend').length, 2)
  assert.ok(near(tip('Bend', 2), [0, 2, 0]))
  assert.ok(near(tip('Bend', 1), [Math.SQRT1_2, 1 + Math.SQRT1_2, 0]))
  assert.ok(near(tip('Rise', 0.5), [1, 1.5, 0]))
  assert.ok(near(tip('Rise', 99), [1, 3, 0]), 'and stay at the last key')
  assert.ok(near(tip('Jump', 1.9), [1, 1, 0]) && near(tip('Jump', 2), [1, 3, 0]), 'steps have nothing between')
  assert.ok(near(tip('Swell', 1), [1.5, 1, 0]), 'curves use their middle values')
  assert.throws(() => glb.clip('Fly'), /no clip Fly/)
})

test('a pose can be bent on the way', () => {
  const bend = (name, local) => { if (name === 'Root') local.q = QUARTER }
  assert.ok(near(tip(null, 0, bend), [-1, 1, 0]))
})

test('a matrix times its inverse does nothing', () => {
  const m = times(fromTurn([1, 2, 3], [0.5, 0.5, 0.5, 0.5], [2, 3, 0.5]), fromTurn([4, 0, -1], QUARTER, [1, 1, 1]))
  assert.ok(near(times(m, invert(m)), IDENTITY, 1e-9))
})
