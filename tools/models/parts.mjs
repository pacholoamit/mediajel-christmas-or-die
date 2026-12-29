// Building blocks shared by the town and the valley. Every function draws at the current place of the mesh `m`,
// with Y up. Buildings are drawn as the player sees them: X to the right, Z towards the camera.
import { cross, norm, sub } from '../lib/geo.mjs'

export const PAINT = { red: 0x9c3a2c, blue: 0x46647a, green: 0x55694f, yellow: 0xd0a02c, grey: 0x8d9296, cream: 0xd6cdb6, teal: 0x4c7470, orange: 0xb8622c, dark: 0x3c4146 }
export const LAMP = 0xffd9a0
export const BULBS = [0xff4030, 0x50e070, 0xffc040, 0x50a0ff, 0xff70c0]
const GLOW = { glow: 255, vary: 0 }

/** A smooth sheet: `at(u, v)` answers a point, u runs along X and v along Z. */
export function grid(m, nu, nv, at) {
  const color = m.shade()
  const p = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(at(i / nu, j / nv))
  const k = (i, j) => p[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))]
  const first = m.verts
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) m.vertex(k(i, j), norm(cross(sub(k(i, j + 1), k(i, j - 1)), sub(k(i + 1, j), k(i - 1, j)))), color)
  }
  m.turnNormals(first)
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = first + j * (nu + 1) + i
      m.idx.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1)
    }
  }
}

const SNOW = 0xe2e8ee
/** Snow lying on a flat place: thick in the middle, ragged at the rim. */
export function drift(m, cx, y, cz, w, d, h = 0.07, { nu = 4, nv = 3, color = SNOW } = {}) {
  const lumps = Array.from({ length: (nu + 1) * (nv + 1) }, () => m.rand())
  m.ink(color, 'snow', { vary: 0.02 })
  grid(m, nu, nv, (u, v) => {
    const r = lumps[Math.round(v * nv) * (nu + 1) + Math.round(u * nu)]
    const rim = u === 0 || u === 1 || v === 0 || v === 1
    // Corners are cut and the top bulges, so that a drift never looks like a sheet of paper.
    const corner = Math.abs(u - 0.5) + Math.abs(v - 0.5) > 0.9 ? 0.8 : 1
    const pull = rim ? (1.06 - r * 0.2) * corner : 1.12
    return [cx + (u - 0.5) * w * pull, y + (rim ? -0.004 : h * (0.9 + r * 0.9)), cz + (v - 0.5) * d * pull]
  })
}

/** One filled sandbag, 0.3 long. */
function sandbag(m, x, y, z, ry = 0, s = 1) {
  m.at({ x, y, z, ry, s }, () => {
    const color = m.shade()
    const ring = (k, h) => [[-0.15 * k, h, 0.075 * k], [0.15 * k, h, 0.075 * k], [0.15 * k, h, -0.075 * k], [-0.15 * k, h, -0.075 * k]]
    const [lo, hi] = [ring(1, 0.035), ring(0.72, 0.11)]
    const first = m.verts
    for (const p of [...lo, ...hi]) m.vertex(p, norm([p[0] * 2, (p[1] - 0.03) * 9, p[2] * 5]), color)
    m.turnNormals(first)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      m.idx.push(first + i, first + j, first + 4 + j, first + i, first + 4 + j, first + 4 + i)
    }
    m.idx.push(first + 4, first + 5, first + 6, first + 4, first + 6, first + 7)
  })
}

const BURLAP = 0xc9b896
/** A round wall of sandbags, with a gap of `gap` bags at angle 0 if asked. */
export function bagRing(m, r, layers, { y = 0, squeeze = 1, gap = 0 } = {}) {
  const n = Math.round((Math.PI * 2 * r) / 0.285)
  m.ink(BURLAP, 'burlap', { vary: 0.16 })
  for (let l = 0; l < layers; l++) {
    for (let i = gap; i < n; i++) {
      const a = ((i + (l % 2) * 0.5) / n) * Math.PI * 2 + (m.rand() - 0.5) * 0.05
      const rr = r - l * 0.02 + (m.rand() - 0.5) * 0.02
      sandbag(m, Math.cos(a) * rr, y + l * 0.098, Math.sin(a) * rr * squeeze, a + Math.PI / 2, 1.04)
    }
  }
}

/** A straight stack of sandbags along X. */
export function bagRow(m, x, z, n, layers, ry = 0) {
  m.at({ x, z, ry }, () => {
    m.ink(BURLAP, 'burlap', { vary: 0.16 })
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < n - (l % 2); i++) sandbag(m, (i - (n - 1) / 2 + (l % 2) * 0.5) * 0.29, l * 0.098, (m.rand() - 0.5) * 0.03, (m.rand() - 0.5) * 0.12)
    }
  })
}

/** A shipping container along X, standing on y 0. Doors on the +X end. */
export function container(m, { len = 1.7, w = 0.72, h = 0.76, color = PAINT.red, doors = true, frame } = {}) {
  const post = 0.045
  m.ink(color, 'corrugated', { vary: 0.05 }).box(0, 0.03, 0, len - 0.03, h - 0.05, w - 0.03, { split: 0.45, skip: doors ? 'yX' : 'y' })
  m.ink(frame ?? color, 'paint', { vary: 0.1 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box((x * (len - post)) / 2, 0, (z * (w - post)) / 2, post, h, post, { skip: '' })
  for (const y of [0, h - post]) for (const z of [-1, 1]) m.box(0, y, (z * (w - post)) / 2, len - post, post, post, { skip: 'xX' })
  for (const y of [0, h - post]) for (const x of [-1, 1]) m.box((x * (len - post)) / 2, y, 0, post, post, w - post, { skip: 'zZ' })
  if (!doors) return
  m.ink(color, 'paint').box(len / 2 - 0.04, 0.03, 0, 0.04, h - 0.06, w - 0.06, { skip: 'yx', split: 0.4 })
  m.ink(0xc0c0bc, 'rust')
  for (const z of [-0.24, -0.09, 0.09, 0.24]) m.rod([len / 2, 0.05, z * w], [len / 2, h - 0.05, z * w], 0.009, 4)
}

/** A lit window facing +Z, framed, with bars. */
export function window(m, x, y, z, w, h, { bars = 1, color = LAMP, frame = 0x4a4640 } = {}) {
  m.ink(frame, 'paint').box(x, y - 0.02, z - 0.01, w + 0.05, h + 0.045, 0.035, { skip: 'z' })
  m.ink(color, 'plain', GLOW).face([[x - w / 2, y, z + 0.027], [x + w / 2, y, z + 0.027], [x + w / 2, y + h, z + 0.027], [x - w / 2, y + h, z + 0.027]])
  m.ink(frame, 'paint')
  for (let i = 1; i <= bars; i++) m.box(x - w / 2 + (w * i) / (bars + 1), y, z + 0.024, 0.014, h, 0.016, { skip: 'yYz' })
}

/** A steel door facing +Z with a lamp over it. */
export function door(m, x, y, z, { color = 0x6b7378, w = 0.24, h = 0.46, lamp = LAMP } = {}) {
  m.ink(0x3a3d40, 'paint').box(x, y, z - 0.01, w + 0.06, h + 0.04, 0.04, { skip: 'yz' })
  m.ink(color, 'rust').box(x, y, z + 0.03, w, h, 0.014, { skip: 'yz' })
  m.ink(0xd0b040, 'paint').box(x + w * 0.32, y + h * 0.45, z + 0.044, 0.02, 0.05, 0.016, { skip: 'z' })
  if (lamp) m.ink(lamp, 'plain', GLOW).box(x, y + h + 0.07, z + 0.02, 0.07, 0.035, 0.05, { skip: '' })
}

/** Coloured bulbs on a sagging wire. */
export function bulbs(m, a, b, { sag = 0.12, n = 7, size = 0.024, from = 0 } = {}) {
  const at = (k) => [0, 1, 2].map((i) => a[i] * (1 - k) + b[i] * k - (i === 1 ? sag * 4 * k * (1 - k) : 0))
  m.ink(0x23262a, 'plain').line(Array.from({ length: 6 }, (_, i) => at(i / 5)), 0.006, 3)
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n)
    m.ink(BULBS[(i + from) % BULBS.length], 'plain', GLOW).lump(p[0], p[1] - size, p[2], size, { seg: 4, rings: 2 })
  }
}

/** A roll of razor wire along X, centred at the current place. */
export function razorWire(m, len, r = 0.09, loops = 4, sides = 6) {
  m.ink(0xc9c7c4, 'rust', { vary: 0.2 })
  const n = loops * sides
  const at = (i) => {
    const a = (i / sides) * Math.PI * 2
    return [(i / n - 0.5) * len, Math.sin(a) * r, Math.cos(a) * r]
  }
  for (let i = 0; i < n; i++) m.rod(at(i), at(i + 1), 0.0095, 3)
}

export function tyre(m, x, y, z, { r = 0.15, w = 0.09, place = {} } = {}) {
  m.at({ x, y, z, ...place }, () => {
    m.ink(0x2b2b2d, 'plain').lathe([{ y: 0, r: r * 0.55 }, { y: 0, r: r * 0.9 }, { y: w * 0.3, r }, { y: w * 0.7, r }, { y: w, r: r * 0.9 }, { y: w, r: r * 0.55 }, { y: w * 0.4, r: r * 0.5 }], 9, { cap: false })
  })
}

/** An oil drum. */
export function barrel(m, x, y, z, color = PAINT.blue, { r = 0.105, h = 0.3, seg = 9 } = {}) {
  m.ink(color, 'paint').at({ x, y, z }, () => m.lathe([{ y: 0, r }, { y: h * 0.3, r }, { y: h * 0.34, r: r * 1.06 }, { y: h * 0.67, r: r * 1.06 }, { y: h * 0.71, r }, { y: h, r }], seg))
}

/** A wooden drum of cable lying on its side, axis along X. */
export function cableDrum(m, x, y, z, r = 0.26, wire = 0x2a2c30) {
  for (const s of [-0.13, 0.1]) m.ink(0xcdb595, 'planks').rod([x + s, y + r, z], [x + s + 0.03, y + r, z], r, 10, { cap: true })
  m.ink(wire, 'plain').rod([x - 0.1, y + r, z], [x + 0.1, y + r, z], r * 0.74, 9)
}

/** A wooden crate with battens. */
export function crate(m, x, y, z, w, h, d, { ry = 0, color = 0xb89c74, lid = 0x6c5a40 } = {}) {
  m.at({ x, y, z, ry }, () => {
    m.ink(color, 'planks', { vary: 0.12 }).box(0, 0, 0, w, h, d)
    m.ink(lid, 'planks')
    for (const s of [-1, 1]) m.box((s * (w - 0.04)) / 2, 0, 0, 0.045, h + 0.012, d + 0.022, { skip: 'y' })
  })
}

/** A ladder up a wall that faces +Z. */
export function ladder(m, x, y, z, h, w = 0.16) {
  m.ink(0xaeaca8, 'rust')
  for (const s of [-1, 1]) m.box(x + (s * w) / 2, y, z, 0.018, h, 0.02)
  for (let i = 1; i < h / 0.11; i++) m.box(x, y + i * 0.11, z, w, 0.014, 0.014, { skip: 'xX' })
}

/** An air-conditioning box with a round grille on top. */
export function airUnit(m, x, y, z, w = 0.36, h = 0.22, d = 0.3) {
  m.ink(0xb4b4ac, 'paint').box(x, y, z, w, h, d)
  m.ink(0x2c2f32, 'plain').cyl(x, y + h, z, Math.min(w, d) * 0.38, 0.012, 9)
  m.ink(0xaaaaa5, 'rust').box(x, y + h + 0.012, z, 0.03, 0.012, d * 0.74, { skip: 'y' }).box(x, y + h + 0.012, z, w * 0.62, 0.012, 0.03, { skip: 'y' })
}

/** A dish on a short mast, looking up along `ry`. */
export function dish(m, x, y, z, r, ry) {
  m.ink(0x55585a, 'paint').rod([x, y, z], [x, y + r * 1.1, z], 0.018, 5)
  m.at({ x, y: y + r * 1.15, z, ry }, () => m.at({ rz: -0.9 }, () => {
    m.ink(0xcfd0cc, 'paint').lathe([{ y: 0.0, r: 0.02 }, { y: r * 0.1, r: r * 0.6 }, { y: r * 0.32, r }], 10, { cap: false })
    m.ink(0xaeb0ac, 'paint').lathe([{ y: r * 0.32, r }, { y: r * 0.12, r: r * 0.6 }, { y: 0.02, r: 0 }], 10, { cap: false })
    m.ink(0x44474a, 'paint').rod([0, 0, 0], [0, r * 0.7, 0], 0.01, 4)
  }))
}

/** A square steel lattice standing on y 0 that narrows from `a` to `b`. */
export function lattice(m, a, b, h, bays, r = 0.018, color = 0x6d6a64) {
  m.ink(color, 'rust', { vary: 0.12 })
  const corner = (i, k) => {
    const half = (a * (1 - k) + b * k) / 2
    return [[half, 1, half], [-half, 1, half], [-half, 1, -half], [half, 1, -half]][i % 4].map((v, n) => (n === 1 ? h * k : v))
  }
  for (let i = 0; i < 4; i++) m.rod(corner(i, 0), corner(i, 1), r, 4)
  for (let j = 0; j < bays; j++) {
    for (let i = 0; i < 4; i++) {
      m.rod(corner(i, j / bays), corner(i + 1, (j + 1) / bays), r * 0.6, 3)
      m.rod(corner(i, (j + 1) / bays), corner(i + 1, (j + 1) / bays), r * 0.6, 3)
    }
  }
}

/** Black and yellow warning stripes on a face towards +Z. */
export function hazard(m, x, y, z, w, h, n = 6) {
  m.ink(0xd8aa28, 'paint').box(x, y, z, w, h, 0.012, { skip: 'z' })
  m.ink(0x26272a, 'paint')
  const step = w / n
  for (let i = 0; i < n; i++) {
    const at = x - w / 2 + i * step
    m.face([[at, y, z + 0.0075], [at + step * 0.5, y, z + 0.0075], [at + step, y + h, z + 0.0075], [at + step * 0.5, y + h, z + 0.0075]])
  }
}

/** The company's mark, 1 wide, standing on y 0 and pushed out along +Z. Outline from lane-version/art.blood. */
export function companyMark(m, depth) {
  const path = [
    [0, 252], [129, 0], [190, 118], [250, 0], [330, 156], [[350, 188], [362, 214], [362, 246]], [[362, 312], [312, 357], [250, 357]],
    [[230, 357], [212, 351], [196, 342]], [221, 294], [[230, 300], [240, 303], [251, 303]], [[284, 303], [308, 277], [308, 246]],
    [[308, 226], [302, 214], [294, 199]], [250, 117], [190, 236], [129, 117], [60, 252],
  ]
  const points = []
  for (const step of path) {
    if (typeof step[0] === 'number') points.push(step)
    else points.push(...bend(points[points.length - 1], ...step))
  }
  m.extrude(points.map(([x, y]) => [x / 362 - 0.5, (357 - y) / 362]), depth)
}

const bend = (a, b, c, d) => [0.34, 0.67, 1].map((t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]))
