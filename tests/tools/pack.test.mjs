import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { Mesh, norm, random } from '../../tools/lib/geo.mjs'
import { Pack } from '../../tools/lib/pack.mjs'
import { near } from './surface.mjs'

const folder = mkdtempSync(join(tmpdir(), 'pack-test-'))
after(() => rmSync(folder, { recursive: true }))

const rand = random(11)
const some = (n, size = 1) => Array.from({ length: n }, () => (rand() - 0.5) * 2 * size)
const directions = (n) => Array.from({ length: n }, () => norm(some(3))).flat()
const still = (() => {
  const m = new Mesh()
  m.ink(0x4080c0, 'rust', { glow: 7, cloth: 9 }).box(0, 0, 0, 1, 1, 1, { skip: '' })
  // The first side once more: the same corners a second time
  const { pos, nor, col, mat } = Object.fromEntries(Object.entries({ pos: 12, nor: 12, col: 16, mat: 8 }).map(([k, n]) => [k, [...m[k], ...m[k].slice(0, n)]]))
  return { pos, nor, col, mat, lods: [[...m.idx, 24, 25, 27], m.idx.slice(0, 6)], anim: null }
})()
const VERTS = 200
const moving = {
  pos: some(VERTS * 3), nor: directions(VERTS), col: new Array(VERTS * 4).fill(300), mat: new Array(VERTS * 2).fill(1), lods: [[0, 1, 2]],
  anim: { frames: Array.from({ length: 3 }, () => ({ pos: some(VERTS * 3, 4), nor: directions(VERTS) })), clips: [{ first: 0, frames: 3, fps: 5 }] },
}

const pack = new Pack()
pack.add('box', still, 5)
pack.add('dancer', moving, 30)
const size = pack.write(folder), bin = readFileSync(join(folder, 'pack.bin')), json = JSON.parse(readFileSync(join(folder, 'pack.json'), 'utf8'))
const vertex = (i) => {
  const at = json.vertices.offset + i * 24
  return { p: [0, 4, 8].map((k) => bin.readFloatLE(at + k)), n: [12, 13, 14].map((k) => bin.readInt8(at + k) / 127), rest: [...bin.subarray(at + 16, at + 22)] }
}
const indices = ({ first, count }) => Array.from({ length: count }, (_, i) => bin.readUInt32LE(json.indices.offset + (first + i) * 4))

test('both files are written whole, and nothing else is left behind', () => {
  assert.equal(bin.length, size)
  assert.deepEqual(readdirSync(folder).sort(), ['pack.bin', 'pack.json'])
  assert.equal(json.indices.offset, json.vertices.count * 24)
})

test('every mesh carries the number the game knows it by', () => {
  assert.deepEqual([json.meshes.box.id, json.meshes.dancer.id], [5, 30])
})

test('a still mesh comes back the same, with equal corners stored once', () => {
  const m = json.meshes.box
  assert.deepEqual([m.verts, m.count, m.lod.map((l) => l.count), m.anim], [24, 39, [6], null])
  const came = indices(m).map(vertex), sent = still.lods[0].map((i) => ({ p: still.pos.slice(i * 3, i * 3 + 3), n: still.nor.slice(i * 3, i * 3 + 3) }))
  assert.ok(came.every((v, i) => near(v.p, sent[i].p, 1 / 4096) && near(v.n, sent[i].n, 0.01)))
  assert.ok(came.every((v) => v.rest[3] === 7 && v.rest[4] === 5 && v.rest[5] === 9))
})

test('colours too bright for a byte are capped', () => {
  assert.deepEqual(vertex(json.meshes.dancer.base).rest.slice(0, 4), [255, 255, 255, 255])
})

test('frames come back within a hair, positions and normals', () => {
  const { anim, verts } = json.meshes.dancer
  assert.equal(verts, VERTS, 'moving vertices are never merged')
  moving.anim.frames.forEach((frame, f) => {
    for (let i = 0; i < verts; i++) {
      const at = anim.offset + (f * verts + i) * 8
      const p = [0, 1, 2].map((k) => (bin.readInt16LE(at + k * 2) / 32767) * anim.scale[k] + anim.bias[k])
      assert.ok(near(p, frame.pos.slice(i * 3, i * 3 + 3), 1e-3))
      assert.ok(near(unfold(bin.readInt8(at + 7) / 127, bin.readInt8(at + 6) / 127), frame.nor.slice(i * 3, i * 3 + 3), 0.03))
    }
  })
})

/** The renderer's way back from two numbers to a direction. */
function unfold(u, v) {
  const z = 1 - Math.abs(u) - Math.abs(v)
  return norm(z < 0 ? [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1), z] : [u, v, z])
}
