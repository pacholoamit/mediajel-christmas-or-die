// A small modelling kit. X is forward, Y is up, Z is the side that faces the player's camera.
// Colours are sRGB hex numbers and are multiplied with the texture layer.

export const LAYER = {
  snow: 0, asphalt: 1, dirtySnow: 2, ice: 3, corrugated: 4, rust: 5, paint: 6, concrete: 7,
  brick: 8, planks: 9, burlap: 10, canvas: 11, needles: 12, plain: 13, rock: 14,
}

export function random(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]

function compose(m, r, t) {
  const o = new Array(12)
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < 3; k++) {
      o[c * 3 + k] = m[k] * r[c * 3] + m[3 + k] * r[c * 3 + 1] + m[6 + k] * r[c * 3 + 2]
    }
  }
  for (let k = 0; k < 3; k++) o[9 + k] = m[k] * t[0] + m[3 + k] * t[1] + m[6 + k] * t[2] + m[9 + k]
  return o
}

/** Rotation from angles about x, then z, then y, with a scale. Positive ry turns +X towards +Z. */
function rotation({ rx = 0, ry = 0, rz = 0, s = 1 }) {
  const scale = Array.isArray(s) ? s : [s, s, s]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
  const turn = (v) => {
    let [x, y, z] = v
    ;[y, z] = [y * cx - z * sx, y * sx + z * cx]
    ;[x, y] = [x * cz - y * sz, x * sz + y * cz]
    ;[x, z] = [x * cy - z * sy, x * sy + z * cy]
    return [x, y, z]
  }
  return [...turn([scale[0], 0, 0]), ...turn([0, scale[1], 0]), ...turn([0, 0, scale[2]])]
}

export class Mesh {
  constructor(seed = 1) {
    this.pos = []
    this.nor = []
    this.col = []
    this.mat = []
    this.idx = []
    this.m = IDENTITY
    this.style = { color: 0xffffff, layer: LAYER.plain, glow: 0, cloth: 0, vary: 0 }
    this.rand = random(seed)
  }

  get verts() { return this.pos.length / 3 }
  get tris() { return this.idx.length / 3 }

  /** Set the ink for what follows. `vary` jitters the brightness of each part. */
  ink(color, layer = 'plain', { glow = 0, cloth = 0, vary = 0.06 } = {}) {
    this.style = { color, layer: LAYER[layer], glow, cloth, vary }
    return this
  }

  /** Draw inside a moved, turned or scaled frame. */
  at(place, draw) {
    const kept = this.m
    this.m = compose(kept, rotation(place), [place.x || 0, place.y || 0, place.z || 0])
    draw(this)
    this.m = kept
    return this
  }

  point(p) {
    const m = this.m
    return [
      m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9],
      m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10],
      m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11],
    ]
  }

  shade() {
    const { color, vary } = this.style
    const k = 1 + (this.rand() - 0.5) * 2 * vary
    return [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((c) => Math.min(255, Math.max(0, c * k)))
  }

  vertex(p, n, c) {
    this.pos.push(...this.point(p))
    this.nor.push(...n)
    this.col.push(c[0], c[1], c[2], this.style.glow)
    this.mat.push(this.style.layer, this.style.cloth)
    return this.verts - 1
  }

  /** A flat polygon, counter-clockwise seen from outside, split as a fan. */
  face(points, color = this.shade()) {
    const w = points.map((p) => this.point(p))
    const n = norm(cross(sub(w[1], w[0]), sub(w[2], w[0])))
    const first = this.verts
    points.forEach((p) => this.vertex(p, n, color))
    for (let i = 2; i < points.length; i++) this.idx.push(first, first + i - 1, first + i)
    return this
  }

  /** A rectangular patch a, b, c, d split in u (a to b) and v (a to d) so that shading has room to vary. */
  patch(a, b, c, d, u = 1, v = 1, color = this.shade()) {
    const w = [a, b, d].map((p) => this.point(p))
    const n = norm(cross(sub(w[1], w[0]), sub(w[2], w[0])))
    const first = this.verts
    for (let j = 0; j <= v; j++) {
      for (let i = 0; i <= u; i++) {
        const [s, t] = [i / u, j / v]
        const lo = add(mul(a, 1 - s), mul(b, s))
        const hi = add(mul(d, 1 - s), mul(c, s))
        this.vertex(add(mul(lo, 1 - t), mul(hi, t)), n, color)
      }
    }
    for (let j = 0; j < v; j++) {
      for (let i = 0; i < u; i++) {
        const k = first + j * (u + 1) + i
        this.idx.push(k, k + 1, k + u + 2, k, k + u + 2, k + u + 1)
      }
    }
  }

  /** A box standing on y0, centred on cx and cz. `skip` names faces to leave out: x X y Y z Z (capital = positive). */
  box(cx, y0, cz, w, h, d, { skip = 'y', taper = 1, split = 0 } = {}) {
    const [x0, x1, z0, z1, y1] = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, y0 + h]
    const [tx0, tx1, tz0, tz1] = [cx - w * taper / 2, cx + w * taper / 2, cz - d * taper / 2, cz + d * taper / 2]
    const cuts = (len) => (split ? Math.max(1, Math.round(len / split)) : 1)
    const [nu, nv, nw] = [cuts(w), cuts(h), cuts(d)]
    const color = this.shade()
    const has = (f) => !skip.includes(f)
    if (has('X')) this.patch([x1, y0, z1], [x1, y0, z0], [tx1, y1, tz0], [tx1, y1, tz1], nw, nv, color)
    if (has('x')) this.patch([x0, y0, z0], [x0, y0, z1], [tx0, y1, tz1], [tx0, y1, tz0], nw, nv, color)
    if (has('Z')) this.patch([x0, y0, z1], [x1, y0, z1], [tx1, y1, tz1], [tx0, y1, tz1], nu, nv, color)
    if (has('z')) this.patch([x1, y0, z0], [x0, y0, z0], [tx0, y1, tz0], [tx1, y1, tz0], nu, nv, color)
    if (has('Y')) this.patch([tx0, y1, tz1], [tx1, y1, tz1], [tx1, y1, tz0], [tx0, y1, tz0], nu, nw, color)
    if (has('y')) this.patch([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], nu, nw, color)
    return this
  }

  /** A box given by two corners. */
  slab(a, b, opts = {}) {
    return this.box((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, b[0] - a[0], b[1] - a[1], b[2] - a[2], opts)
  }

  /** Rings of points joined by smooth sides: [{ y, r }] about the y axis. */
  lathe(profile, seg = 8, { cap = true, base = false, phase = 0, smooth = true } = {}) {
    const color = this.shade()
    const ring = (r, y) => Array.from({ length: seg }, (_, i) => {
      const a = phase + (i / seg) * Math.PI * 2
      return [Math.cos(a) * r, y, Math.sin(a) * r]
    })
    for (let k = 0; k + 1 < profile.length; k++) this.belt(ring(profile[k].r, profile[k].y), ring(profile[k + 1].r, profile[k + 1].y), color, smooth)
    const top = profile[profile.length - 1]
    if (cap && top.r > 0.001) this.face(ring(top.r, top.y).reverse(), color)
    if (base) this.face(ring(profile[0].r, profile[0].y), color)
    return this
  }

  belt(lo, hi, color, smooth) {
    const n = lo.length
    if (!smooth) {
      for (let i = 0; i < n; i++) this.face([lo[(i + 1) % n], lo[i], hi[i], hi[(i + 1) % n]], color)
      return
    }
    const first = this.verts
    for (let i = 0; i < n; i++) {
      const [p, q, r] = [lo[i], lo[(i + 1) % n], lo[(i + n - 1) % n]]
      const around = sub(this.point(q), this.point(r))
      const up = sub(this.point(hi[i]), this.point(p))
      const wide = Math.hypot(...around) > 1e-6 ? around : sub(this.point(hi[(i + 1) % n]), this.point(hi[(i + n - 1) % n]))
      const normal = norm(cross(up, wide))
      this.vertex(p, normal, color)
      this.vertex(hi[i], normal, color)
    }
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [first + i * 2, first + ((i + 1) % n) * 2, first + ((i + 1) % n) * 2 + 1, first + i * 2 + 1]
      this.idx.push(b, a, d, b, d, c)
    }
  }

  /** An upright cylinder or cone. */
  cyl(cx, y0, cz, r, h, seg = 8, { r2 = r, ...opts } = {}) {
    return this.at({ x: cx, y: y0, z: cz }, () => this.lathe([{ y: 0, r }, { y: h, r: r2 }], seg, opts))
  }

  /** A cylinder from a to b. */
  rod(a, b, r, seg = 5, { r2 = r, cap = false } = {}) {
    const dir = sub(b, a)
    const flat = Math.hypot(dir[0], dir[2])
    const place = { x: a[0], y: a[1], z: a[2], ry: Math.atan2(dir[2], dir[0]), rz: -Math.atan2(flat, dir[1]) }
    return this.at(place, () => this.lathe([{ y: 0, r }, { y: Math.hypot(...dir), r: r2 }], seg, { cap, base: cap }))
  }

  /** Straight rods along a list of points: pipes, cables, wire. */
  line(points, r, seg = 4) {
    for (let i = 0; i + 1 < points.length; i++) this.rod(points[i], points[i + 1], r, seg)
    return this
  }

  /** A tube through a list of points with a radius at each, its rings shared: horns, flues, hoses. */
  tube(points, radii, seg = 6) {
    const color = this.shade()
    const first = this.verts
    points.forEach((p, i) => {
      const dir = norm(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]))
      const u = norm(cross(Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], dir))
      const v = cross(dir, u)
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2
        const n = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)))
        this.vertex(add(p, mul(n, radii[i])), n, color)
      }
    })
    this.turnNormals(first)
    for (let i = 0; i + 1 < points.length; i++) {
      for (let k = 0; k < seg; k++) {
        const [a, b] = [first + i * seg + k, first + i * seg + ((k + 1) % seg)]
        this.idx.push(a, b, b + seg, a, b + seg, a + seg)
      }
    }
    return this
  }

  /** A round lump: `squash` flattens it, `rough` disturbs the surface. */
  lump(cx, cy, cz, r, { squash = 1, rough = 0, seg = 7, rings = 4, half = false, long = 1 } = {}) {
    const color = this.shade()
    const first = this.verts
    const from = half ? 0 : -Math.PI / 2
    const points = []
    for (let j = 0; j <= rings; j++) {
      const a = from + ((Math.PI / 2 - from) * j) / rings
      for (let i = 0; i < seg; i++) {
        const b = (i / seg) * Math.PI * 2
        const k = r * (1 + (j === rings || (!half && j === 0) ? 0 : (this.rand() - 0.5) * 2 * rough))
        points.push([cx + Math.cos(a) * Math.cos(b) * k * long, cy + Math.sin(a) * k * squash, cz + Math.cos(a) * Math.sin(b) * k])
      }
    }
    points.forEach((p) => this.vertex(p, norm([(p[0] - cx) / long, (p[1] - cy) / squash, p[2] - cz]), color))
    this.turnNormals(first)
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const [a, b] = [first + j * seg + i, first + j * seg + ((i + 1) % seg)]
        this.idx.push(b, a, a + seg)
        if (j + 1 < rings) this.idx.push(b, a + seg, b + seg)
      }
    }
    return this
  }

  /** Bring normals written in local space from `first` on into the current frame. */
  turnNormals(first) {
    const m = this.m
    for (let i = first; i < this.verts; i++) {
      const n = this.nor.slice(i * 3, i * 3 + 3)
      const w = norm([m[0] * n[0] + m[3] * n[1] + m[6] * n[2], m[1] * n[0] + m[4] * n[1] + m[7] * n[2], m[2] * n[0] + m[5] * n[1] + m[8] * n[2]])
      this.nor.splice(i * 3, 3, ...w)
    }
  }

  /** A closed outline in x and y, pushed out along z from 0 to depth. */
  extrude(outline, depth, { back = false } = {}) {
    const color = this.shade()
    const area = outline.reduce((s, p, i) => s + p[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * p[1], 0)
    const loop = area > 0 ? outline : [...outline].reverse()
    const flat = (z, tris) => tris.forEach((t) => this.face(t.map((i) => [loop[i][0], loop[i][1], z]), color))
    const tris = earcut(loop)
    flat(depth, tris)
    if (back) flat(0, tris.map((t) => [...t].reverse()))
    loop.forEach((p, i) => {
      const q = loop[(i + 1) % loop.length]
      this.face([[p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], depth], [p[0], p[1], depth]], color)
    })
    return this
  }

  /** Copy another mesh in, through the current frame. */
  stamp(other) {
    const first = this.verts
    for (let i = 0; i < other.verts; i++) {
      this.pos.push(...this.point(other.pos.slice(i * 3, i * 3 + 3)))
      this.nor.push(...other.nor.slice(i * 3, i * 3 + 3))
    }
    this.col.push(...other.col)
    this.mat.push(...other.mat)
    this.idx.push(...other.idx.map((i) => i + first))
    this.turnNormals(first)
    return this
  }
}

/** Share the corners of small hard-edged parts, for models that must stay light. Opposite faces stay apart. */
export function soften(mesh) {
  const groups = new Map()
  const at = []
  for (let i = 0; i < mesh.verts; i++) {
    const n = mesh.nor.slice(i * 3, i * 3 + 3)
    const p = mesh.pos.slice(i * 3, i * 3 + 3)
    const key = [...p.map((v) => Math.round(v * 1e4)), ...mesh.col.slice(i * 4, i * 4 + 4).map(Math.round), mesh.mat[i * 2]].join()
    const near = groups.get(key) ?? groups.set(key, []).get(key)
    let g = near.find((o) => dot(norm(o.n), n) > -0.3)
    if (!g) near.push((g = { n: [0, 0, 0], from: i, order: 0 }))
    g.n = add(g.n, n)
    at.push(g)
  }
  const out = Object.assign(new Mesh(), { pos: [], nor: [], col: [], mat: [], idx: [] })
  const kept = new Map()
  at.forEach((g) => {
    if (kept.has(g)) return
    kept.set(g, kept.size)
    out.pos.push(...mesh.pos.slice(g.from * 3, g.from * 3 + 3))
    out.nor.push(...norm(g.n))
    out.col.push(...mesh.col.slice(g.from * 4, g.from * 4 + 4))
    out.mat.push(...mesh.mat.slice(g.from * 2, g.from * 2 + 2))
  })
  out.idx = mesh.idx.map((i) => kept.get(at[i]))
  return out
}

/** Ear clipping for a counter-clockwise simple outline. */
function earcut(loop) {
  const left = loop.map((_, i) => i)
  const out = []
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const inside = (p, a, b, c) => side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0
  const isEar = (i) => {
    const n = left.length
    const [a, b, c] = [left[(i + n - 1) % n], left[i], left[(i + 1) % n]]
    if (side(loop[a], loop[b], loop[c]) <= 0) return false
    return !left.some((k) => k !== a && k !== b && k !== c && inside(loop[k], loop[a], loop[b], loop[c]))
  }
  while (left.length > 3) {
    const i = left.findIndex((_, k) => isEar(k))
    if (i < 0) break
    const n = left.length
    out.push([left[(i + n - 1) % n], left[i], left[(i + 1) % n]])
    left.splice(i, 1)
  }
  out.push([...left])
  return out
}

/** How far along +X the triangle a, b, c lies at height y and side z, or -Infinity when it is not there. */
export function reach([a, b, c], y, z, slack = 0) {
  const area = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2])
  if (Math.abs(area) < 1e-12) return -Infinity
  const u = ((y - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (z - a[2])) / area
  const v = ((b[1] - a[1]) * (z - a[2]) - (y - a[1]) * (b[2] - a[2])) / area
  return u >= -slack && v >= -slack && u + v <= 1 + slack ? a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]) : -Infinity
}
