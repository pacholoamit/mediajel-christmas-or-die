// Measures surfaces for the tests: whether they're closed, how much they hold, and how big they are.
import { cross, dot, sub } from '../../tools/lib/geo.mjs'

const rows = (list, n = 3) => Array.from({ length: list.length / n }, (_, i) => list.slice(i * n, i * n + n))

/** Triangles as three points each, from a Mesh or from anything with `pos` and `idx`. */
export const triangles = ({ pos, idx }) => {
  const points = rows(pos)
  return rows(idx).map((t) => t.map((i) => points[i]))
}

/** Edges that don't have exactly one partner running the other way. A closed, well-wound surface has none. */
export function looseEdges(tris) {
  const name = (p) => p.map((v) => Math.round(v * 1e5) + 0).join()
  const count = new Map()
  for (const t of tris) {
    const [a, b, c] = t.map(name)
    if (a === b || b === c || a === c) continue
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const back = `${to}|${from}`, key = `${from}|${to}`
      if (count.get(back)) count.set(back, count.get(back) - 1)
      else count.set(key, (count.get(key) ?? 0) + 1)
    }
  }
  return [...count.values()].reduce((a, b) => a + b, 0)
}

/** Positive when the triangles face outwards. */
export const volume = (tris) => tris.reduce((sum, [a, b, c]) => sum + dot(a, cross(b, c)) / 6, 0)
export const area = ([a, b, c]) => Math.hypot(...cross(sub(b, a), sub(c, a))) / 2

export function bounds(pos) {
  const points = rows(pos)
  const over = (pick) => [0, 1, 2].map((k) => points.reduce((v, p) => pick(v, p[k]), pick === Math.min ? Infinity : -Infinity))
  return { lo: over(Math.min), hi: over(Math.max) }
}
export const normals = ({ nor }) => rows(nor)
export const near = (a, b, slack = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= slack)
