// Reads a skinned .glb and poses it: just enough of glTF for the characters.
import { readFileSync } from 'node:fs'

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const READERS = { 5121: ['getUint8', 1], 5123: ['getUint16', 2], 5125: ['getUint32', 4], 5126: ['getFloat32', 4] }

/** Column-major 4 x 4 product. */
export function times(a, b) {
  const o = new Array(16)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  }
  return o
}

export const apply = (m, p, w = 1) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * w)

/** Inverse of a matrix that ends in 0 0 0 1. */
export function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]
  const [A, B, C] = [e * i - f * h, f * g - d * i, d * h - e * g]
  const det = a * A + b * B + c * C
  const o = [A, B, C, 0, c * h - b * i, a * i - c * g, b * g - a * h, 0, b * f - c * e, c * d - a * f, a * e - b * d, 0].map((v) => v / det)
  const t = [0, 1, 2].map((r) => -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]))
  return [...o, ...t, 1]
}

export function fromTurn(t, q, s) {
  const [x, y, z, w] = q
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    ...t, 1,
  ]
}

const lerp = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t)
function slerpish(a, b, t) {
  const near = a.reduce((s, v, i) => s + v * b[i], 0) < 0 ? b.map((v) => -v) : b
  const q = lerp(a, near, t)
  const l = Math.hypot(...q)
  return q.map((v) => v / l)
}

export class Glb {
  constructor(file) {
    const data = readFileSync(file)
    const size = data.readUInt32LE(12)
    this.json = JSON.parse(data.subarray(20, 20 + size).toString())
    this.bin = data.subarray(28 + size)
    this.nodes = this.json.nodes
    this.parent = new Map()
    this.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => this.parent.set(c, i)))
    this.byName = new Map(this.nodes.map((n, i) => [n.name, i]))
  }

  /** An accessor as an array of small arrays (or numbers for scalars). */
  read(index) {
    const a = this.json.accessors[index]
    const view = this.json.bufferViews[a.bufferView]
    const n = SIZES[a.type]
    const [get, width] = READERS[a.componentType]
    const step = view.byteStride ?? n * width
    const d = new DataView(this.bin.buffer, this.bin.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0))
    const whole = { 5121: 255, 5123: 65535 }[a.componentType]
    const k = a.normalized ? 1 / whole : 1
    return Array.from({ length: a.count }, (_, i) => {
      const row = Array.from({ length: n }, (_, c) => d[get](i * step + c * width, true) * k)
      return n === 1 ? row[0] : row
    })
  }

  clip(name) {
    const found = this.json.animations.find((a) => a.name === name || a.name.endsWith(`|${name}`))
    if (!found) throw new Error(`no clip ${name}`)
    const tracks = found.channels.map((c) => {
      const s = found.samplers[c.sampler]
      return { node: c.target.node, path: c.target.path, step: s.interpolation === 'STEP', times: this.read(s.input), values: this.read(s.output) }
    })
    return { tracks, length: Math.max(...tracks.map((t) => t.times.at(-1))) }
  }

  /** Global matrices of all nodes at `time` of a clip. `bend(name, local)` may change a node's own turn. */
  pose(clip, time, bend) {
    const local = this.nodes.map((n) => ({ t: n.translation ?? [0, 0, 0], q: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1], m: n.matrix }))
    for (const k of clip?.tracks ?? []) {
      const at = sample(k, time)
      local[k.node][{ translation: 't', rotation: 'q', scale: 's' }[k.path]] = at
    }
    if (bend) this.nodes.forEach((n, i) => bend(n.name, local[i]))
    const done = new Array(this.nodes.length)
    const global = (i) => {
      if (done[i]) return done[i]
      const own = local[i].m ?? fromTurn(local[i].t, local[i].q, local[i].s)
      const up = this.parent.get(i)
      done[i] = up === undefined ? own : times(global(up), own)
      return done[i]
    }
    return this.nodes.map((_, i) => global(i))
  }

  /** Every skinned mesh as parts { name, material, points, joints, weights, tris } plus the skin's inverse bind matrices. */
  parts() {
    return this.nodes.flatMap((n, node) => {
      if (n.mesh === undefined) return []
      const skin = n.skin === undefined ? null : this.json.skins[n.skin]
      const bind = skin && this.read(skin.inverseBindMatrices)
      return this.json.meshes[n.mesh].primitives.map((p) => ({
        name: n.name,
        node,
        material: this.json.materials[p.material].name,
        points: this.read(p.attributes.POSITION),
        uv: p.attributes.TEXCOORD_0 === undefined ? null : this.read(p.attributes.TEXCOORD_0),
        joints: skin && this.read(p.attributes.JOINTS_0).map((j) => j.map((k) => skin.joints[k])),
        weights: skin && this.read(p.attributes.WEIGHTS_0),
        tris: this.read(p.indices),
        bind: skin && new Map(skin.joints.map((j, k) => [j, bind[k]])),
      }))
    })
  }
}

function sample({ times: at, values, path, step }, time) {
  let i = 0
  while (i + 1 < at.length && at[i + 1] <= time) i++
  const stride = values.length / at.length
  const pick = (k) => (stride === 3 ? values[k * 3 + 1] : values[k])
  if (i + 1 >= at.length || time <= at[0] || step) return pick(i)
  const t = (time - at[i]) / (at[i + 1] - at[i])
  return path === 'rotation' ? slerpish(pick(i), pick(i + 1), t) : lerp(pick(i), pick(i + 1), t)
}
