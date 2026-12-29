// Thins a triangle mesh by collapsing edges onto one of their ends, so what is left uses only original vertices.
// mesh: { points: [[x, y, z]], faces: [[a, b, c, region]] }. `weight(vertex)` makes places dear or cheap.
import { cross, dot, norm, sub } from './geo.mjs'

const plane = (n, p, w) => {
  const d = -dot(n, p)
  const [a, b, c] = n
  return [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d].map((v) => v * w)
}
const cost = (q, [x, y, z]) =>
  q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]
const edgeKey = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)

class Thinner {
  constructor({ points, faces }, { weight = () => 1, border = 6, loose = false }) {
    this.p = points
    this.f = faces.map((f) => [...f])
    this.alive = faces.map(() => true)
    this.count = faces.length
    this.at = points.map(() => new Set())
    this.f.forEach((f, i) => [0, 1, 2].forEach((k) => this.at[f[k]].add(i)))
    this.weight = points.map((_, i) => weight(i))
    this.loose = loose
    this.q = points.map(() => new Array(10).fill(0))
    this.f.forEach((f) => this.addPlane(f))
    this.addBorders(border)
    this.gone = points.map(() => false)
    this.stamp = points.map(() => 0)
  }

  area(f) { return cross(sub(this.p[f[1]], this.p[f[0]]), sub(this.p[f[2]], this.p[f[0]])) }

  addPlane(f) {
    const n = this.area(f)
    const q = plane(norm(n), this.p[f[0]], Math.hypot(...n) / 2)
    for (const k of [0, 1, 2]) this.q[f[k]] = this.q[f[k]].map((v, i) => v + q[i])
  }

  edges() {
    const out = new Map()
    this.f.forEach((f, i) => {
      if (!this.alive[i]) return
      for (const k of [0, 1, 2]) {
        const key = edgeKey(f[k], f[(k + 1) % 3])
        if (!out.has(key)) out.set(key, { a: f[k], b: f[(k + 1) % 3], faces: [] })
        out.get(key).faces.push(i)
      }
    })
    return out
  }

  /** Open edges and edges between two regions hold their line. */
  addBorders(strength) {
    this.edge = new Set()
    this.onEdge = this.p.map(() => false)
    for (const [key, e] of this.edges()) {
      const regions = new Set(e.faces.map((i) => this.f[i][3]))
      if (e.faces.length === 2 && regions.size === 1) continue
      this.edge.add(key)
      this.onEdge[e.a] = this.onEdge[e.b] = true
      const along = sub(this.p[e.b], this.p[e.a])
      const q = plane(norm(cross(along, this.area(this.f[e.faces[0]]))), this.p[e.a], dot(along, along) * strength)
      for (const v of [e.a, e.b]) this.q[v] = this.q[v].map((x, i) => x + q[i])
    }
  }

  around(v) {
    const out = new Set()
    for (const i of this.at[v]) for (const k of [0, 1, 2]) if (this.f[i][k] !== v) out.add(this.f[i][k])
    return out
  }

  /** Price of moving u onto v, or Infinity if it would tear or fold the surface. */
  price(u, v) {
    if (!this.loose && this.onEdge[u] && !this.edge.has(edgeKey(u, v))) return Infinity
    const near = this.around(v)
    if ([...this.around(u)].filter((x) => near.has(x)).length > 2) return Infinity
    for (const i of this.at[u]) {
      const f = this.f[i]
      if (f.slice(0, 3).includes(v)) continue
      const before = norm(this.area(f))
      const after = this.area(f.map((x, k) => (k < 3 && x === u ? v : x)))
      if (dot(before, norm(after)) < (this.loose ? -0.2 : 0.15) || Math.hypot(...after) < 1e-12) return Infinity
    }
    const reach = sub(this.p[u], this.p[v])
    return (cost(this.q[u], this.p[v]) + cost(this.q[v], this.p[v]) + dot(reach, reach) * 1e-6) * this.weight[u]
  }

  collapse(u, v) {
    for (const i of [...this.at[u]]) {
      const f = this.f[i]
      if (f.slice(0, 3).includes(v)) {
        this.alive[i] = false
        this.count--
        for (const k of [0, 1, 2]) this.at[f[k]].delete(i)
        continue
      }
      for (const k of [0, 1, 2]) if (f[k] === u) f[k] = v
      this.at[v].add(i)
    }
    for (const x of this.around(v)) {
      if (this.edge.has(edgeKey(u, x)) && x !== v) this.edge.add(edgeKey(v, x))
    }
    this.onEdge[v] ||= this.onEdge[u]
    this.q[v] = this.q[v].map((x, i) => x + this.q[u][i])
    this.gone[u] = true
  }

  best(u) {
    let found = { price: Infinity }
    for (const v of this.around(u)) {
      const price = this.price(u, v)
      if (price < found.price) found = { price, u, v }
    }
    return found
  }

  run(target) {
    const queue = this.p.map((_, u) => (this.at[u].size ? this.best(u) : { price: Infinity }))
    while (this.count > target) {
      let next = { price: Infinity }
      for (const c of queue) if (c.price < next.price) next = c
      if (next.price === Infinity) break
      const touched = new Set([...this.around(next.u), next.v])
      this.collapse(next.u, next.v)
      queue[next.u] = { price: Infinity }
      for (const x of touched) if (!this.gone[x]) queue[x] = this.best(x)
    }
    return this.f.filter((_, i) => this.alive[i])
  }
}

/** Drop pairs of triangles that ended up back to back on the same three points. */
function withoutFins(faces) {
  const key = (f) => f.slice(0, 3).sort((a, b) => a - b).join()
  const seen = new Map()
  for (const f of faces) seen.set(key(f), (seen.get(key(f)) ?? 0) + 1)
  return faces.filter((f) => seen.get(key(f)) === 1)
}

export const thin = (mesh, target, options = {}) => withoutFins(new Thinner(mesh, options).run(target))
