// Bakes soft contact shadows into the vertex colours of a still model.
import { random } from './geo.mjs'

const LEAF = 6

function buildTree(tris) {
  const bounds = (list) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (const t of list) {
      for (let k = 0; k < 9; k++) {
        b[k % 3] = Math.min(b[k % 3], t[k])
        b[3 + (k % 3)] = Math.max(b[3 + (k % 3)], t[k])
      }
    }
    return b
  }
  const grow = (list) => {
    const box = bounds(list)
    if (list.length <= LEAF) return { box, list }
    const size = [box[3] - box[0], box[4] - box[1], box[5] - box[2]]
    const axis = size.indexOf(Math.max(...size))
    const sorted = [...list].sort((a, b) => a[axis] + a[axis + 3] + a[axis + 6] - b[axis] - b[axis + 3] - b[axis + 6])
    const half = sorted.length >> 1
    return { box, left: grow(sorted.slice(0, half)), right: grow(sorted.slice(half)) }
  }
  return grow(tris)
}

function crosses(box, o, inv, reach) {
  let [near, far] = [0, reach]
  for (let k = 0; k < 3; k++) {
    const a = (box[k] - o[k]) * inv[k]
    const b = (box[k + 3] - o[k]) * inv[k]
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
  }
  return near <= far
}

/** Distance along the ray to the triangle, or Infinity. */
function strike(t, o, d) {
  const [e1x, e1y, e1z, e2x, e2y, e2z] = [t[3] - t[0], t[4] - t[1], t[5] - t[2], t[6] - t[0], t[7] - t[1], t[8] - t[2]]
  const [px, py, pz] = [d[1] * e2z - d[2] * e2y, d[2] * e2x - d[0] * e2z, d[0] * e2y - d[1] * e2x]
  const det = e1x * px + e1y * py + e1z * pz
  if (Math.abs(det) < 1e-12) return Infinity
  const [sx, sy, sz] = [o[0] - t[0], o[1] - t[1], o[2] - t[2]]
  const u = (sx * px + sy * py + sz * pz) / det
  if (u < 0 || u > 1) return Infinity
  const [qx, qy, qz] = [sy * e1z - sz * e1y, sz * e1x - sx * e1z, sx * e1y - sy * e1x]
  const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det
  if (v < 0 || u + v > 1) return Infinity
  const dist = (e2x * qx + e2y * qy + e2z * qz) / det
  return dist > 1e-4 ? dist : Infinity
}

function nearest(node, o, d, inv, reach) {
  if (!crosses(node.box, o, inv, reach)) return reach
  if (node.list) return node.list.reduce((best, t) => Math.min(best, strike(t, o, d)), reach)
  const first = nearest(node.left, o, d, inv, reach)
  return nearest(node.right, o, d, inv, first)
}

function hemisphere(count) {
  const rand = random(7)
  return Array.from({ length: count }, (_, i) => {
    const a = i * 2.399963
    const up = Math.sqrt(1 - (i + 0.5) / count)
    const out = Math.sqrt(1 - up * up)
    return [Math.cos(a + rand() * 0.3) * out, up, Math.sin(a + rand() * 0.3) * out]
  })
}

function around(n) {
  const helper = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const t = [n[1] * helper[2] - n[2] * helper[1], n[2] * helper[0] - n[0] * helper[2], n[0] * helper[1] - n[1] * helper[0]]
  const l = Math.hypot(...t)
  const u = t.map((v) => v / l)
  return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]]
}

/** How open each vertex is to the sky and its surroundings, 0 to 1. The ground counts as a surface. */
export function openness(mesh, { rays = 40, reach = 0.9, ground = true } = {}) {
  const tris = []
  for (let i = 0; i < mesh.idx.length; i += 3) tris.push([0, 1, 2].flatMap((k) => mesh.pos.slice(mesh.idx[i + k] * 3, mesh.idx[i + k] * 3 + 3)))
  if (ground) tris.push([-20, 0, -20, -20, 0, 20, 20, 0, -20], [20, 0, 20, 20, 0, -20, -20, 0, 20])
  const tree = buildTree(tris)
  const dirs = hemisphere(rays)
  return Array.from({ length: mesh.pos.length / 3 }, (_, i) => {
    const n = mesh.nor.slice(i * 3, i * 3 + 3)
    const [u, v] = around(n)
    const o = [0, 1, 2].map((k) => mesh.pos[i * 3 + k] + n[k] * 0.012 + (k === 1 ? 0.002 : 0))
    let open = 0
    for (const r of dirs) {
      const d = [0, 1, 2].map((k) => u[k] * r[0] + n[k] * r[1] + v[k] * r[2] || 1e-9)
      open += Math.min(1, nearest(tree, o, d, d.map((x) => 1 / x), reach) / reach)
    }
    return open / rays
  })
}

/** Darken a model's colours where it is closed in. Lights keep their colour. */
export function bakeShadows(mesh, { strength = 0.75, ...rest } = {}) {
  const open = openness(mesh, rest)
  open.forEach((o, i) => {
    if (mesh.col[i * 4 + 3] > 128) return
    const k = 1 - strength * (1 - Math.min(1, o * 1.15))
    for (let c = 0; c < 3; c++) mesh.col[i * 4 + c] *= k
  })
  return mesh
}
