// Turns skinned characters into the game's posed frames. Everything is kept in one "rest" space: metres scaled to the
// game, facing +X, arms out, feet on the ground.
import { Glb, apply, fromTurn, invert, times } from './glb.mjs'
import { Mesh, add, cross, dot, mul, norm, reach, soften, sub } from './geo.mjs'
import { thin } from './decimate.mjs'
import { openness } from './ao.mjs'

const loaded = new Map()
const load = (file) => {
  if (!loaded.has(file)) loaded.set(file, new Glb(file))
  return loaded.get(file)
}

/** Faces +Z in the source, +X in the game. */
const faceForward = (s) => [0, 0, -s, 0, 0, s, 0, 0, s, 0, 0, 0, 0, 0, 0, 1]

export class Actor {
  constructor({ scale }) {
    this.root = faceForward(scale)
    this.points = []
    this.skin = []
    this.faces = []
    this.regions = []
    this.kits = []
  }

  region(name) {
    if (!this.regions.includes(name)) this.regions.push(name)
    return this.regions.indexOf(name)
  }

  /** Take the parts of a model that `pick(part)` names: it answers a region name, or null to leave the part out. */
  take(file, pick) {
    const glb = load(file)
    const rest = glb.pose(null, 0)
    const seen = new Map()
    for (const part of glb.parts()) {
      if (!part.joints) continue
      const toRest = times(this.root, rest[part.node])
      const back = invert(toRest)
      const at = part.points.map((raw, i) => {
        const p = apply(toRest, raw)
        const key = `${part.name}|${p.map((v) => Math.round(v * 2e4)).join()}`
        if (!seen.has(key)) {
          seen.set(key, this.points.length)
          this.points.push(p)
          this.skin.push({ glb, bind: part.bind, back, joints: part.joints[i], weights: part.weights[i] })
        }
        return seen.get(key)
      })
      for (let i = 0; i < part.tris.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => at[part.tris[i + k]])
        const middle = [0, 1, 2].map((k) => (this.points[a][k] + this.points[b][k] + this.points[c][k]) / 3)
        const uv = part.uv && [0, 1].map((k) => (part.uv[part.tris[i]][k] + part.uv[part.tris[i + 1]][k] + part.uv[part.tris[i + 2]][k]) / 3)
        const name = pick({ name: part.name, material: part.material, middle, uv, bone: this.boneOf(a) })
        if (name && a !== b && b !== c && a !== c) this.faces.push([a, b, c, this.region(name)])
      }
    }
    return this
  }

  /** Name of the bone that pulls hardest at a point. */
  boneOf(i) {
    const s = this.skin[i]
    const most = s.weights.indexOf(Math.max(...s.weights))
    return s.glb.nodes[s.joints[most]].name
  }

  /** Reshape the rest pose: `move(point, bone)` answers the new point. */
  reshape(move) {
    this.points = this.points.map((p, i) => move(p, this.boneOf(i)))
    return this
  }

  /** Swell the surface along its normals: `amount(bone, region names at the point, point)` in game units. */
  puff(amount) {
    const normals = this.smoothNormals()
    const regions = this.points.map(() => new Set())
    for (const f of this.faces) for (const k of [0, 1, 2]) regions[f[k]].add(this.regions[f[3]])
    this.points = this.points.map((p, i) => {
      if (!regions[i].size) return p
      const d = amount(this.boneOf(i), regions[i], p)
      return p.map((v, k) => v + normals[i][k] * d)
    })
    return this
  }

  /** The matrix that carries a rest-pose point on a bone to where it is at `time` of a clip. */
  carry(skin, joint, globals) {
    const key = `${joint}`
    globals.cache ??= new Map()
    const seen = globals.cache.get(skin.bind) ?? globals.cache.set(skin.bind, new Map()).get(skin.bind)
    if (!seen.has(key)) seen.set(key, times(times(this.root, globals[joint]), times(skin.bind.get(joint), skin.back)))
    return seen.get(key)
  }

  /** Any skin that knows a bone, in one source model or the first that has it. */
  skinOf(bone, glb) {
    return this.skin.find((s) => (!glb || s.glb === glb) && s.bind.has(s.glb.byName.get(bone)))
  }

  /** A coat tail or skirt round the hips that swings with the legs. Radii are [along x, along z]. */
  skirt({ top, bottom, wide, flare, region, seg = 10, rows = 2, x = 0.03, open = 0 }) {
    const hips = this.skinOf('Hips')
    const [h, l, r] = ['Hips', 'UpperLeg.L', 'UpperLeg.R'].map((b) => hips.glb.byName.get(b))
    const first = this.points.length
    for (let j = 0; j <= rows; j++) {
      const k = j / rows
      for (let i = 0; i < seg; i++) {
        const a = open + (i / (seg - (open ? 1 : 0))) * (Math.PI * 2 - open * 2)
        const at = [0, 1].map((n) => wide[n] * (1 - k) + flare[n] * k)
        const p = [x + Math.cos(a) * at[0], top + (bottom - top) * k, Math.sin(a) * at[1]]
        const right = Math.min(1, Math.max(0, 0.5 + p[2] / 0.08))
        const hang = Math.min(0.95, Math.sqrt(k) * (Math.cos(a) > 0 ? 1 : 0.8))
        this.points.push(p)
        this.skin.push({ ...hips, joints: [h, l, r], weights: [1 - hang, hang * (1 - right), hang * right] })
      }
    }
    const id = this.region(region)
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < seg - (open ? 1 : 0); i++) {
        const [a, b] = [first + j * seg + i, first + j * seg + ((i + 1) % seg)]
        this.faces.push([a, b, b + seg, id], [a, b + seg, a + seg, id])
      }
    }
    return this
  }

  /** How far forward the body reaches at a height and side of the rest pose, for things that lie on the chest. */
  front(y, z) {
    let best = -Infinity
    for (const f of this.faces) best = Math.max(best, reach(f.slice(0, 3).map((i) => this.points[i]), y, z))
    return best
  }

  /** Gear on one bone. `draw(mesh, front)` works in the rest pose, or where the bone is at `held` { clip, time, bend }.
   * With `also`, points follow that second bone by `share(point)`. `shade` is how much of the baked shadow it takes, and
   * `eyes` says that this gear is the 'open' or the 'shut' eyes: a fallen figure shows the second. Without `low` it's left
   * out far away. */
  wear(bone, draw, { held, also, share, shade = 1, eyes, low = true } = {}) {
    const skin = this.skinOf(bone)
    const joint = skin.glb.byName.get(bone)
    const mesh = new Mesh(this.kits.length + 1)
    if (held) {
      const globals = skin.glb.pose(skin.glb.clip(held.clip), held.time, held.bend)
      const m = invert(this.carry(skin, joint, globals))
      mesh.m = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10], m[12], m[13], m[14]]
    }
    draw(mesh, (y, z) => this.front(y, z))
    if (held) mesh.nor = straighten(mesh)
    const second = also && skin.glb.byName.get(also)
    const weights = (p) => (also ? [1 - share(p), share(p)] : [1])
    this.kits.push({ mesh: soften(mesh), shade, low, skin: (p) => ({ ...skin, eyes, joints: also ? [joint, second] : [joint], weights: weights(p) }) })
    return this
  }

  /** Gear that follows the clip's own `prop` matrix instead of a bone: a gun held in both hands. */
  hold(draw) {
    const mesh = new Mesh(this.kits.length + 1)
    mesh.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, AWAY, 0, 0]
    draw(mesh)
    const skin = { ...this.skin[0], joints: [0], weights: [1], prop: true }
    this.kits.push({ mesh: soften(mesh), skin: () => skin })
    return this
  }

  thin(target, options = {}) {
    this.faces = thin({ points: this.points, faces: this.faces }, target, { ...options, weight: (i) => options.dear?.(this.boneOf(i), this.points[i]) ?? 1 })
    return this
  }

  /** Lay out final vertices: one per point and region, then the gear. `paint(info)` answers { color, layer, glow, cloth }. */
  finish({ paint, lower = [], shade = 0.55 }) {
    const { list, body, lowerFaces } = this.corners(lower)
    const out = { pos: [], nor: [], col: [], mat: [], skin: [], soft: [] }
    this.layBody(out, list, paint)
    const kits = this.kits.map((kit) => ({ low: kit.low !== false, idx: layKit(out, kit) }))
    const near = kits.flatMap((k) => k.idx)
    const far = kits.filter((k) => k.low).flatMap((k) => k.idx)
    out.lods = [[...body, ...near], ...lowerFaces.map((l) => [...l, ...far])]
    this.shadow(out, shade)
    this.out = out
    return this
  }

  /** Which vertices the body needs, and its triangles near and far. */
  corners(lower) {
    const at = new Map()
    const list = []
    const place = (point, region) => {
      const key = `${point}|${region}`
      if (!at.has(key)) at.set(key, list.push({ point, region }) - 1)
      return at.get(key)
    }
    const index = (faces) => faces.flatMap((f) => [0, 1, 2].map((k) => place(f[k], f[3])))
    const body = index(this.faces)
    // Lower levels reuse a point's vertex even when the region differs: far away nobody sees the seam.
    for (const { point, region } of [...list]) for (const r of this.regions.keys()) if (!at.has(`${point}|${r}`)) at.set(`${point}|${r}`, at.get(`${point}|${region}`))
    const lowerFaces = lower.map(({ target, options }) => index(thin({ points: this.points, faces: this.faces }, target, options)))
    return { list, body, lowerFaces }
  }

  layBody(out, list, paint) {
    const normals = this.smoothNormals()
    for (const { point, region } of list) {
      out.pos.push(...this.points[point])
      out.nor.push(...normals[point])
      out.skin.push(this.skin[point])
      const { color, glow = 0, layer = 13, cloth = 0 } = paint({ region: this.regions[region], p: this.points[point], bone: this.boneOf(point), n: normals[point] })
      out.col.push((color >> 16) & 255, (color >> 8) & 255, color & 255, glow)
      out.mat.push(layer, cloth)
    }
  }

  shadow(out, strength) {
    const open = openness({ pos: out.pos, nor: out.nor, idx: out.lods[0] }, { rays: 32, reach: 0.25, ground: false })
    open.forEach((o, i) => {
      if (out.col[i * 4 + 3] > 0) return
      for (let c = 0; c < 3; c++) out.col[i * 4 + c] *= 1 - strength * (out.soft[i] ?? 1) * (1 - Math.min(1, o * 1.2))
    })
  }

  smoothNormals() {
    const sum = this.points.map(() => [0, 0, 0])
    for (const [a, b, c] of this.faces) {
      const n = cross(sub(this.points[b], this.points[a]), sub(this.points[c], this.points[a]))
      for (const v of [a, b, c]) sum[v] = add(sum[v], n)
    }
    // A sliver whose two sides cancel out faces away from the spine instead.
    return sum.map((n, i) => (Math.hypot(...n) > 1e-9 ? norm(n) : norm([this.points[i][0] - 0.035, 0, this.points[i][2] || 0.01])))
  }

  /** Bone matrices of one source model for a moment of a clip, arms already reaching for their targets. */
  globals(glb, { clip, bend, reach }, time, t) {
    const c = glb.clip(clip)
    const g = glb.pose(c, time * c.length, bend && ((name, local) => bend(name, local, t)))
    const at = (bone) => apply(this.root, g[glb.byName.get(bone)].slice(12, 15))
    at.body = (bone) => this.carry(this.skinOf(bone, glb), glb.byName.get(bone), g)
    const goals = reach?.(t, at) ?? {}
    const back = invert(this.root)
    for (const side of ['L', 'R']) {
      if (!goals[side]) continue
      stretch(glb, g, side, apply(back, goals[side]), apply(back, goals.elbows?.[side] ?? [-0.3, -1, side === 'L' ? -0.6 : 0.6], 0))
      if (goals.palms) pointHand(glb, g, side, apply(back, goals.palms[side], 0))
    }
    g.at = at
    return g
  }

  /** One posed frame of the finished model. */
  frame(spec, time, t) {
    const posed = new Map()
    const { pos, nor, skin } = this.out
    const look = spec.once && t > 0.45 ? 'shut' : 'open'
    const f = { pos: new Array(pos.length), nor: new Array(nor.length) }
    const bones = (glb) => {
      if (!posed.has(glb)) posed.set(glb, this.globals(glb, spec, time, t))
      return posed.get(glb)
    }
    const prop = spec.prop && times(spec.prop(t, bones(this.skin[0].glb).at), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -AWAY, 0, 0, 1])
    skin.forEach((s, i) => {
      // Open eyes sink into the head when the figure falls, and closed ones come out
      const p = s.eyes && s.eyes !== look ? add(pos.slice(i * 3, i * 3 + 3), [-0.02, 0, 0]) : pos.slice(i * 3, i * 3 + 3)
      const n = nor.slice(i * 3, i * 3 + 3)
      const pull = s.prop ? [[prop, 1]] : s.joints.map((j, k) => [s.weights[k] && this.carry(s, j, bones(s.glb)), s.weights[k]])
      const total = pull.reduce((a, [, w]) => a + w, 0)
      let [q, m] = [[0, 0, 0], [0, 0, 0]]
      for (const [c, w] of pull) {
        if (!w) continue
        q = add(q, apply(c, p).map((v) => (v * w) / total))
        m = add(m, apply(c, n, 0).map((v) => v * w))
      }
      const done = spec.after ? spec.after(q, t) : q
      const facing = norm(m)
      for (let k = 0; k < 3; k++) {
        f.pos[i * 3 + k] = done[k]
        f.nor[i * 3 + k] = facing[k]
      }
    })
    return f
  }

  /** The finished mesh with its clips, in contract order. Each is { clip, frames, seconds, from, to, once } and, if wanted,
   * bend(bone, local, t), reach(t, at) -> { L, R, elbows, palms }, prop(t, at) -> matrix, after(point, t). A clip the game
   * never plays for a model is { same: other clip, seconds }: it borrows those frames, since each one is expensive. */
  bake(clips) {
    const frames = []
    const own = clips.map((spec) => {
      if (spec.same !== undefined) return null
      const { frames: n, seconds, from = 0, to = 1, once = false } = spec
      const first = frames.length
      for (let i = 0; i < n; i++) {
        const t = i / (once ? n - 1 : n)
        frames.push(this.frame(spec, from + (to - from) * t, t))
      }
      return { first, frames: n, fps: Math.round(((once ? n - 1 : n) / seconds) * 100) / 100 }
    })
    const list = own.map((c, i) => c ?? { ...own[clips[i].same], fps: Math.round((own[clips[i].same].frames / clips[i].seconds) * 100) / 100 })
    const { col, mat, lods } = this.out
    return { pos: frames[0].pos, nor: frames[0].nor, col, mat, lods, anim: { frames, clips: list } }
  }
}

/** Adds one piece of gear and answers its triangles. */
function layKit(out, { mesh, skin, shade = 1 }) {
  const first = out.pos.length / 3
  for (const key of ['pos', 'nor', 'col', 'mat']) for (const v of mesh[key]) out[key].push(v)
  for (let i = 0; i < mesh.verts; i++) {
    out.skin.push(skin(mesh.pos.slice(i * 3, i * 3 + 3)))
    out.soft[first + i] = shade
  }
  return mesh.idx.map((i) => i + first)
}

/** Held gear is drawn out of the way of the body, so that the shadow bake doesn't see it at the feet. */
const AWAY = 9

/** Turn a node and everything below it about a point. */
function swing(glb, g, node, pivot, from, to) {
  const [a, b] = [norm(from), norm(to)]
  const axis = cross(a, b)
  const s = Math.hypot(...axis)
  if (s < 1e-6) return
  const turn = fromTurn([0, 0, 0], turned([0, 0, 0, 1], norm(axis), Math.atan2(s, dot(a, b))), [1, 1, 1])
  const p = apply(turn, pivot)
  for (let k = 0; k < 3; k++) turn[12 + k] = pivot[k] - p[k]
  const spread = (i) => {
    g[i] = times(turn, g[i])
    for (const c of glb.nodes[i].children ?? []) spread(c)
  }
  spread(node)
}

/** Two-bone reach: put the wrist on `goal`, with the elbow pulled towards `pole`. */
function stretch(glb, g, side, goal, pole) {
  const [upper, lower, wrist] = ['UpperArm', 'LowerArm', 'Wrist'].map((n) => glb.byName.get(`${n}.${side}`))
  const at = (i) => g[i].slice(12, 15)
  const [s, e, w] = [upper, lower, wrist].map(at)
  const [a, b] = [Math.hypot(...sub(e, s)), Math.hypot(...sub(w, e))]
  const line = sub(goal, s)
  const far = Math.min(Math.hypot(...line), (a + b) * 0.995)
  const dir = norm(line)
  const along = (a * a - b * b + far * far) / (2 * far)
  const off = Math.sqrt(Math.max(0, a * a - along * along))
  const side2 = norm(sub(pole, mul(dir, dot(pole, dir))))
  const elbow = add(add(s, mul(dir, along)), mul(side2, off))
  swing(glb, g, upper, s, sub(e, s), sub(elbow, s))
  swing(glb, g, lower, elbow, sub(at(wrist), elbow), sub(add(s, mul(dir, far)), elbow))
}

/** Turn a hand so that its fingers point along `dir`. */
function pointHand(glb, g, side, dir) {
  const [wrist, finger] = [`Wrist.${side}`, `Middle1.${side}`].map((n) => glb.byName.get(n))
  const at = g[wrist].slice(12, 15)
  swing(glb, g, wrist, at, sub(g[finger].slice(12, 15), at), dir)
}

/** Unit normals after drawing through a scaled frame. */
function straighten(mesh) {
  const out = []
  for (let i = 0; i < mesh.verts; i++) out.push(...norm(mesh.nor.slice(i * 3, i * 3 + 3)))
  return out
}

/** Quaternion product a then b in b's parent space: turn(axis, angle) * q. */
export function turned(q, axis, angle) {
  const [s, c] = [Math.sin(angle / 2), Math.cos(angle / 2)]
  const [ax, ay, az] = axis.map((v) => v * s)
  const [bx, by, bz, bw] = q
  return [c * bx + ax * bw + ay * bz - az * by, c * by - ax * bz + ay * bw + az * bx, c * bz + ax * by - ay * bx + az * bw, c * bw - ax * bx - ay * by - az * bz]
}
