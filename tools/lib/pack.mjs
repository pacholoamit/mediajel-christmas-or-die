// Writes meshes into web/pack.bin and web/pack.json, in the layout the renderer reads.
import { renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const STRIDE = 24
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const snorm = (v) => clamp(Math.round(v * 127), -127, 127)

/** One 24-byte vertex: position, normal, colour with glow, texture layer, cloth. */
function vertexBytes(mesh, i) {
  const out = Buffer.alloc(STRIDE)
  for (let k = 0; k < 3; k++) {
    out.writeFloatLE(Math.fround(Math.round(mesh.pos[i * 3 + k] * 4096) / 4096), k * 4)
    out.writeInt8(snorm(mesh.nor[i * 3 + k]), 12 + k)
  }
  for (let k = 0; k < 4; k++) out.writeUInt8(clamp(Math.round(mesh.col[i * 4 + k]), 0, 255), 16 + k)
  out.writeUInt8(mesh.mat[i * 2], 20)
  out.writeUInt8(mesh.mat[i * 2 + 1], 21)
  return out
}

/** Merge vertices that came out equal. */
function weld(mesh) {
  const seen = new Map()
  const vertices = []
  const at = []
  for (let i = 0; i < mesh.pos.length / 3; i++) {
    const bytes = vertexBytes(mesh, i)
    const key = bytes.toString('latin1')
    if (!seen.has(key)) {
      seen.set(key, vertices.length)
      vertices.push(bytes)
    }
    at.push(seen.get(key))
  }
  return { vertices, lods: mesh.lods.map((l) => l.map((i) => at[i])) }
}

const plain = (mesh) => ({
  vertices: Array.from({ length: mesh.pos.length / 3 }, (_, i) => vertexBytes(mesh, i)),
  lods: mesh.lods,
})

/** A unit normal as two signed bytes: octahedral, z is the pole, x in the high byte. */
function octahedral(x, y, z) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1
  let [u, v] = [x / l, y / l]
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]
  return ((snorm(u) & 255) << 8) | (snorm(v) & 255)
}

function animationBytes(anim, verts) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (const f of anim.frames) {
    for (let i = 0; i < f.pos.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], f.pos[i])
      hi[i % 3] = Math.max(hi[i % 3], f.pos[i])
    }
  }
  const scale = lo.map((v, k) => Math.max(1e-4, (hi[k] - v) / 2))
  const bias = lo.map((v, k) => (hi[k] + v) / 2)
  const out = Buffer.alloc(anim.frames.length * verts * 8)
  anim.frames.forEach((f, frame) => {
    for (let i = 0; i < verts; i++) {
      const at = (frame * verts + i) * 8
      for (let k = 0; k < 3; k++) out.writeInt16LE(clamp(Math.round(((f.pos[i * 3 + k] - bias[k]) / scale[k]) * 32767), -32767, 32767), at + k * 2)
      out.writeUInt16LE(octahedral(f.nor[i * 3], f.nor[i * 3 + 1], f.nor[i * 3 + 2]), at + 6)
    }
  })
  return { bytes: out, scale, bias }
}

/** Collects meshes, then writes both files in one go. */
export class Pack {
  constructor() {
    this.meshes = {}
    this.vertices = []
    this.indices = []
    this.anims = []
    this.animBytes = 0
  }

  /** mesh: { pos, nor, col, mat, lods: [indices, fewer indices...], anim }. `id` is the number the game knows it by. */
  add(name, mesh, id) {
    const { vertices, lods } = mesh.anim ? plain(mesh) : weld(mesh)
    const base = this.vertices.length
    for (const v of vertices) this.vertices.push(v)
    const ranges = lods.map((l) => {
      const first = this.indices.length
      for (const i of l) this.indices.push(i + base)
      return { first, count: l.length }
    })
    const entry = { id, ...ranges[0], lod: ranges.slice(1), base, verts: vertices.length, anim: null }
    if (mesh.anim) {
      const { bytes, scale, bias } = animationBytes(mesh.anim, vertices.length)
      entry.anim = { offset: this.animBytes, scale, bias, clips: mesh.anim.clips }
      this.anims.push(bytes)
      this.animBytes += bytes.length
    }
    this.meshes[name] = entry
  }

  write(folder) {
    const vertices = Buffer.concat(this.vertices)
    const indices = Buffer.from(new Uint32Array(this.indices).buffer)
    const animAt = vertices.length + indices.length
    for (const m of Object.values(this.meshes)) if (m.anim) m.anim.offset += animAt
    const json = {
      meshes: this.meshes,
      vertices: { offset: 0, count: this.vertices.length },
      indices: { offset: vertices.length, count: this.indices.length, type: 'u32' },
    }
    const put = (name, data) => {
      writeFileSync(join(folder, `${name}.new`), data)
      renameSync(join(folder, `${name}.new`), join(folder, name))
    }
    const bin = Buffer.concat([vertices, indices, ...this.anims])
    put('pack.bin', bin)
    put('pack.json', JSON.stringify(json))
    return bin.length
  }
}
