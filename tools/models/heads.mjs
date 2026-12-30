// Heads for the heroes: a modelled face, hair, beard, glasses and neckline, each set by a few numbers and colours.
// Drawn in the rest pose like the rest of the gear: facing +X, chin at y 0.784, eyes at y 0.86. Angles run from the
// face (0) towards +Z, in degrees.
import { add, cross, mul, norm, reach, sub } from '../lib/geo.mjs'

const AXIS = 0.03
const CHIN = 0.784
const SIZE = 0.94
const RAD = Math.PI / 180

/** Skull and jaw by height above the chin: reach forwards, backwards and sideways. */
const PROFILE = [
  [-0.006, 0.036, 0.034, 0.031], [0.004, 0.06, 0.04, 0.037], [0.021, 0.0655, 0.047, 0.048], [0.036, 0.068, 0.052, 0.0535],
  [0.049, 0.069, 0.058, 0.0565], [0.062, 0.0695, 0.063, 0.059], [0.081, 0.0665, 0.068, 0.0602], [0.095, 0.0695, 0.071, 0.0605],
  [0.117, 0.066, 0.07, 0.0595], [0.137, 0.05, 0.057, 0.05], [0.148, 0.033, 0.041, 0.036], [0.1535, 0.017, 0.023, 0.02], [0.1555, 0, 0, 0],
]
const EYES = 0.081
const CROWN = 0.1555
/** Heights of the rings of the face: the last one hides under the hair. */
const RINGS = [-0.006, 0.004, 0.021, 0.036, 0.048, 0.058, 0.068, 0.081, 0.095, 0.137]
const COLUMNS = [-142, -100, -70, -46, -28, -16, -7, 0, 7, 16, 28, 46, 70, 100, 142, 180]
/** Nose, sockets and cheekbones: ring, angle, and how far the point comes forward. */
const FEATURES = {
  '4,0': 0.005, '4,7': 0.002, '5,0': 0.0155, '5,7': 0.0065, '5,16': 0.0005, '6,0': 0.0105, '6,7': 0.003, '7,0': 0.0055, '7,7': 0.0015, '7,16': -0.0025, '7,28': -0.003,
  '3,0': 0.0015, '1,0': 0.002, '5,46': 0.0012, '6,46': 0.0015,
}
/** Light and shade painted on the skin, so that the nose and sockets read from the front as well. */
const SHADES = { '4,0': 0.93, '4,7': 0.91, '5,16': 0.96, '6,16': 0.97, '7,7': 0.96, '7,16': 0.92, '7,28': 0.97, '6,0': 1.03, '5,0': 1.02 }

const lerp = (a, b, k) => a + (b - a) * k
const smooth = (lo, hi, v) => {
  const k = Math.min(1, Math.max(0, (v - lo) / (hi - lo)))
  return k * k * (3 - 2 * k)
}
const channels = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]
const tone = (c, k) => channels(c).map((v) => Math.min(255, v * k))
const blend = (a, b, k) => channels(a).map((v, i) => lerp(v, channels(b)[i], k))
const hex = (c) => c.reduce((n, v) => n * 256 + Math.round(v), 0)
/** Skin is laid on a little darker than asked: the portrait light is strong. */
const SKIN = 0.86
const curve = (v, e) => Math.sign(v) * Math.abs(v) ** e

/** Height in the rest pose of a height above the chin; `long` stretches the face below the eyes. */
const level = (shape, h) => CHIN + SIZE * (h < EYES ? EYES - (EYES - h) * (shape.long ?? 1) : h)

/** A point on the bare head at an angle and a height above the chin, moved out by `off`. */
export function skull(shape, angle, h, off = 0) {
  const i = Math.max(1, PROFILE.findIndex((r) => r[0] >= h))
  const [lo, hi] = [PROFILE[i - 1], PROFILE[i]]
  const k = Math.min(1, Math.max(0, (h - lo[0]) / (hi[0] - lo[0])))
  const [front, back, side] = [1, 2, 3].map((n) => lerp(lo[n], hi[n], k))
  const jaw = lerp(shape.jaw ?? 1, 1, Math.min(1, Math.max(0, h / 0.062)))
  const [c, s] = [Math.cos(angle * RAD), Math.sin(angle * RAD)]
  const reach = c > 0 ? front : back
  return [AXIS + (reach * curve(c, 0.86) + off * c) * SIZE, level(shape, h), (side * jaw * (shape.wide ?? 1) * curve(s, 0.86) + off * s) * SIZE]
}

/** Two triangles for each field of a grid of points, as [row, column], and for each point the sum of what faces it. */
function weave(rows, across, flip) {
  const sum = rows.map((r) => r.map(() => [0, 0, 0]))
  const tris = []
  const lay = (tri) => {
    const [p, q, r] = tri.map(([y, x]) => rows[y][x])
    const w = cross(sub(q, p), sub(r, p))
    if (Math.hypot(...w) < 1e-9) return
    tris.push(tri)
    for (const [y, x] of tri) sum[y][x] = add(sum[y][x], w)
  }
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let i = 0; i < across; i++) {
      const next = (i + 1) % rows[0].length
      const [a, b, c, d] = [[j, i], [j, next], [j + 1, next], [j + 1, i]]
      for (const t of [[b, a, d], [b, d, c]]) lay(flip ? [t[0], t[2], t[1]] : t)
    }
  }
  return { tris, sum }
}

/** A smooth surface through rows of points, each row running towards +Z and the rows running upwards. `facing(i, j)` may
 * give a point its normal, so that two surfaces can meet without a crease. */
export function sheet(m, rows, color, { closed = false, flip = false, facing = () => null, bend = (n) => n } = {}) {
  const n = rows[0].length
  const { tris, sum } = weave(rows, closed ? n : n - 1, flip)
  const first = m.verts
  rows.forEach((r, j) => r.forEach((p, i) => m.vertex(p, facing(i, j) ?? bend(norm(sum[j][i])), color(i, j))))
  for (const t of tris) m.idx.push(...t.map(([y, x]) => first + y * n + x))
}

/** Where a line along -X at height y and side z first meets the triangles drawn so far. */
function front(m, y, z, from = 0) {
  let best = -Infinity
  for (let i = from; i < m.idx.length; i += 3) best = Math.max(best, reach([0, 1, 2].map((k) => m.pos.slice(m.idx[i + k] * 3, m.idx[i + k] * 3 + 3)), y, z, 1e-6))
  return best
}

/** The point of the face at side z and a height above the chin, moved forward by `off`. */
const onFace = (m, z, h, off) => {
  const y = level(m.shape, h)
  return [front(m, y, z * SIZE, m.faceFrom) + off, y, z * SIZE]
}

/** A flat shape laid on the face, drawn into `m` or lying on another mesh `on`: points are [z, height above the chin]. */
function decal(m, points, color, off, on = m) {
  const placed = points.map(([z, h]) => onFace(on, z, h, off))
  const n = placed.reduce((sum, p, i) => add(sum, cross(p, placed[(i + 1) % placed.length])), [0, 0, 0])
  const loop = n[0] > 0 ? placed : placed.reverse()
  const first = m.verts
  for (const p of loop) m.vertex(p, norm(mul(n, Math.sign(n[0]))), channels(color))
  for (let i = 2; i < loop.length; i++) m.idx.push(first, first + i - 1, first + i)
}

function face(m, { skin: bright, shape = {}, blush = 0.1 }, covered) {
  // Long hair hides the back of the head, so it is left out
  const columns = covered ? COLUMNS.slice(1, -2) : COLUMNS
  const skin = hex(tone(bright, SKIN))
  m.faceFrom = m.idx.length
  m.shape = shape
  const rows = RINGS.map((h, j) => columns.map((a) => {
    const p = skull(shape, a, h)
    return [p[0] + (FEATURES[`${j},${Math.abs(a)}`] ?? 0) * SIZE, p[1], p[2]]
  }))
  sheet(m, rows, (i, j) => {
    const a = Math.abs(columns[i])
    const shade = SHADES[`${j},${a}`] ?? (j < 1 ? 0.94 : 1)
    const rosy = a === 46 && (j === 4 || j === 5 || j === 6) ? blush * 1.6 : j === 5 && a < 10 ? blush * 0.4 : 0
    // The lower face gets less of the sky's light: a paler, cooler tone there keeps the skin even
    const pale = 1 - smooth(0.012, 0.07, RINGS[j])
    return blend(skin, 0xc8604c, rosy).map((v, k) => v * shade * (1 + pale * [0.08, 0.12, 0.19][k]))
  }, { closed: !covered, bend: (n) => norm([n[0], n[1] < 0 ? n[1] * 0.35 : n[1] * 0.7, n[2]]) })
  // Neck, reaching down into the collar
  const ring = (x, y, r) => Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * Math.PI / 4) * r, y, Math.sin(i * Math.PI / 4) * r])
  sheet(m, [ring(0.033, 0.738, 0.047), ring(0.034, 0.768, 0.0345), ring(0.03, 0.8, 0.034)], () => channels(skin), { closed: true })
}

/** Where the eyes sit on both sides: [side, z]. */
const BOTH = [-1, 1].map((s) => [s, s * 0.0255])

function features(m, { skin, brow, lips = 0xa8574a, smile = 0.0035, teeth = false, thin = 1, arch = 0.002 }) {
  for (const [s, z] of BOTH) decal(m, [[z - s * 0.0115, 0.0938], [z - s * 0.011, 0.0938 + 0.0038 * thin], [z + s * 0.003, 0.0944 + arch + 0.0032 * thin], [z + s * 0.0145, 0.0925], [z + s * 0.003, 0.0944 + arch]], brow, 0.0026)
  const [w, h] = [0.0185, 0.0325]
  const lip = hex(blend(lips, hex(tone(skin, SKIN)), 0.3))
  decal(m, [[-w, h + smile], [-0.006, h + 0.0034], [0, h + 0.0026], [0.006, h + 0.0034], [w, h + smile], [0.0125, h - 0.0018], [0.0055, h - 0.0046], [-0.0055, h - 0.0046], [-0.0125, h - 0.0018]], lip, 0.0014)
  const inner = teeth ? [0xf4efe6, 0.0034] : [hex(tone(lips, 0.5)), 0.0012]
  decal(m, [[-w * 0.86, h + smile * 0.86], [-w * 0.4, h + 0.0014], [w * 0.4, h + 0.0014], [w * 0.86, h + smile * 0.86], [w * 0.62, h + 0.0014 - inner[1] * 0.5], [w * 0.28, h + 0.0008 - inner[1]], [-w * 0.28, h + 0.0008 - inner[1]], [-w * 0.62, h + 0.0014 - inner[1] * 0.5]], inner[0], 0.002)
}

/** Open eyes, drawn on the face of the mesh `on`. */
function openEyes(m, on, { eyes, lash = 0x2a1d18 }) {
  for (const [s, z] of BOTH) {
    const almond = (w, up, down) => [[z + s * w, 0.0818], [z + s * w * 0.4, 0.081 + up], [z - s * w * 0.4, 0.081 + up], [z - s * w, 0.0802], [z, 0.081 - down]]
    decal(m, almond(0.0124, 0.0078, 0.0036), lash, 0.0008, on)
    decal(m, almond(0.0107, 0.0053, 0.0037), 0xeae4dc, 0.0014, on)
    decal(m, [30, 90, 150, 210, 270, 330].map((d) => [z + Math.cos(d * RAD) * 0.0049, Math.min(0.0857, 0.0815 + Math.sin(d * RAD) * 0.0049)]), eyes, 0.002, on)
    decal(m, [[z + 0.0005, 0.0827], [z + 0.0026, 0.0827], [z + 0.0016, 0.0848]], 0xffffff, 0.0025, on)
  }
}

/** Closed eyes: a line of lashes that sags in the middle. */
function shutEyes(m, on, { lash = 0x2a1d18 }) {
  for (const [s, z] of BOTH) decal(m, [[z + s * 0.0132, 0.0808], [z + s * 0.005, 0.0782], [z - s * 0.005, 0.0782], [z - s * 0.0128, 0.0799], [z - s * 0.005, 0.0765], [z + s * 0.006, 0.0765]], lash, 0.0012, on)
}

function ears(m, { skin, shape = {} }) {
  for (const s of [-1, 1]) {
    const at = skull(shape, s * 96, 0.076)
    const p = (x, y, z) => [at[0] + x, at[1] + y, at[2] + s * z]
    const rim = [p(0.007, -0.013, 0.001), p(-0.002, -0.015, 0.006), p(-0.011, 0.002, 0.012), p(-0.007, 0.015, 0.01), p(0.006, 0.013, 0.003)]
    const middle = p(0.001, 0, 0.006)
    rim.forEach((q, i) => {
      const r = rim[(i + 1) % rim.length]
      m.face(s > 0 ? [middle, r, q] : [middle, q, r], tone(skin, 1.18 * SKIN))
    })
    // The back of the ear, seen from behind
    m.face(s > 0 ? [rim[1], rim[2], rim[3], p(-0.004, 0, -0.002)] : [p(-0.004, 0, -0.002), rim[3], rim[2], rim[1]], tone(skin, 0.85 * SKIN))
  }
}

const HAIR = [0, 12, 26, 42, 64, 80, 96, 122, 152, 180, -152, -122, -96, -80, -64, -42, -26, -12]

/** The colour of a strand by its angle and place: tips (k 0) to roots (k 1), with the middle in between. */
const strand = ({ color, root = color, tip = color, streak = 0.13 }, angle, k) => {
  const c = k > 0.5 ? blend(color, root, ((k - 0.5) * 2) ** 0.6) : blend(tip, color, k * 2)
  const light = 1 + streak * Math.sin(angle * 1.7 + 0.6) + 0.05 * Math.sin(k * 23 + angle)
  return c.map((v) => Math.min(255, v * light))
}

/** Which way hair faces at the edge where the cap meets the hair that falls from it. */
const outward = (angle) => norm([Math.cos(angle * RAD), 0.15, Math.sin(angle * RAD)])

/** A point of the cap: k runs from the hairline (0) to the crown (1). */
function capPoint({ line, bulk, shape = {}, part }, a, k) {
  // All columns meet at the crown, so they share one thickness there
  const crown = HAIR.reduce((sum, b) => sum + bulk(b, 1), 0) / HAIR.length
  const h = Math.min(CROWN - 0.0001, lerp(line(a), CROWN, Math.sin((k * Math.PI) / 2)))
  const off = lerp(bulk(a, k), crown, smooth(0.55, 1, k)) - (a === part ? 0.0045 * (1 - k) * Math.min(1, k * 5) : 0)
  const p = skull(shape, a, h, off * Math.cos(k * 1.35))
  return [p[0], p[1] + off * Math.sin((k * Math.PI) / 2) * SIZE, p[2]]
}

/** Hair over the skull. `line(angle)` is the height above the chin where it starts, `bulk(angle, k)` its thickness from
 * the hairline (k 0) to the crown (k 1); `part` is the angle of a parting, in place of the column `partColumn`. */
function cap(m, spec, skin) {
  const { part, partColumn, rows = 5, end } = spec
  const angles = HAIR.map((a) => (part !== undefined && a === partColumn ? part : a))
  const falls = (a) => end && Math.abs(a) >= 64
  const grid = Array.from({ length: rows + 1 }, (_, j) => angles.map((a) => capPoint(spec, a, j / rows)))
  sheet(m, grid, (i, j) => {
    const c = strand(spec, angles[i], 0.5 + (j / rows) * 0.5)
    // Short hair thins out at the hairline
    return j || end ? c : c.map((v, k) => lerp(v, channels(skin)[k] * SKIN, 0.16))
  }, { closed: true, facing: (i, j) => (j === 0 && falls(angles[i]) ? outward(angles[i]) : null) })
  if (part === undefined) return
  const lane = [0.02, 0.2, 0.42, 0.66].map((k) => [-1, 1].map((s) => add(capPoint(spec, part, k), [0.0012 * (1 - k), 0.0012, s * 0.0011 * (1.2 - k)])))
  sheet(m, lane, (_, j) => blend(skin, spec.root ?? spec.color, 0.45 + j * 0.13).map((v) => v * SKIN))
}

/** Little tufts that break up the outline of short hair: [angle, k, length, lean]. */
function tufts(m, spec) {
  for (const [a, k, length, lean = 0] of spec.tufts) {
    const p = capPoint(spec, a, k)
    const up = norm([Math.cos(a * RAD) * (1 - k) + lean, 0.35 + k, Math.sin(a * RAD) * (1 - k * 0.6)])
const first = m.verts
    m.ink(hex(strand(spec, a, 0.5 + k / 2).map((v) => v * 0.8)), 'plain', { vary: 0.05 }).rod(add(p, mul(up, -0.006)), add(p, mul(up, length)), length * 0.8, 4, { r2: length * 0.1 })
    const n = norm([Math.cos(a * RAD) * (1 - k), 0.25 + k, Math.sin(a * RAD) * (1 - k)])
    for (let v = first; v < m.verts; v++) m.nor.splice(v * 3, 3, ...n)
  }
}

/** The columns of long hair, from one side of the face round the back to the other. FRAME hugs the cheek. */
const FRAME = 50
const MANE = [FRAME, 64, 80, 96, 122, 152, 180, -152, -122, -96, -80, -64, -FRAME]

/** Where a column of long hair comes to lie once it is below the jaw: [z, height over the cloth]. */
const LIES = { [FRAME]: [0.036, 0.013], 64: [0.047, 0.019], 80: [0.065, 0.018], 96: [0.086, 0.011] }

/** A point of the hair that falls: k runs from the edge of the cap (0) to the ends (1). */
function manePoint(spec, chest, a, k) {
  const { end, line, bulk, shape = {}, swell = () => 0, wave = [0, 0], over = 0.02, spread = 1 } = spec
  const [side, s] = [Math.abs(a), Math.sign(a) || 1]
  const framing = side === FRAME
  const top = level(shape, line(framing ? s * 42 : a))
  const y = lerp(top, end(a), k)
  const h = y < level(shape, EYES) ? EYES - (level(shape, EYES) - y) / SIZE / (shape.long ?? 1) : (y - CHIN) / SIZE
  const ripple = wave[0] * Math.sin(k * wave[1] + a * 0.05) * Math.min(1, k * 3)
  const p = framing
    ? skull(shape, s * lerp(42, 55, smooth(0.105, 0.05, h)), Math.max(h, 0.02), lerp(bulk(s * 42, 0) + 0.0004, 0.0015, smooth(0, 0.2, k)) + swell(k) * 0.4)
    : skull(shape, a, Math.max(h, 0.05), bulk(a, 0) + swell(k) + ripple)
  const lie = smooth(0.8, 0.742, y)
  if (side > 100) {
    const z = s * (side === 180 ? 0 : side === 152 ? 0.04 : 0.078 * spread) * (1 - 0.25 * smooth(0.74, 0.62, y))
    const back = side === 122 ? 0.01 - 0.3 * over : -0.035 - over
    return [lerp(p[0], back, smooth(0.8, 0.735, y)), y, lerp(p[2], z + ripple, lie)]
  }
  const [rest, thick] = LIES[side]
  const z = lerp(p[2], s * rest * spread * (1 - 0.25 * smooth(0.74, 0.62, y)) + ripple * s, lie)
  const cloth = Math.max(0.06, ...[-0.012, 0, 0.012].map((d) => chest(y + d, z)), ...[-0.012, 0.012].map((d) => chest(y, z + d)))
  const x = lerp(p[0], cloth + thick, lie)
  return [y < 0.803 ? Math.max(x, cloth + thick) : x, y, z]
}

/** Hair that falls from the edge of the cap: each column ends at `end(angle)`, a height in the rest pose. Down to the jaw
 * it keeps the shape of the head; below that the front lies on the chest and the back on whatever is carried there,
 * `over` behind the neck. `wave` is [size, turns]; `swell(k)` moves the hair out on the way down. */
function mane(m, spec, chest) {
  const drops = spec.drops ?? 6
  const rows = Array.from({ length: drops + 1 }, (_, j) => MANE.map((a) => manePoint(spec, chest, a, 1 - j / drops)))
  const inner = rows[0].map((p) => [p[0] + (0.02 - p[0]) * 0.12, p[1] + 0.006, p[2] * 0.9])
  sheet(m, [inner, ...rows], (i, j) => strand(spec, MANE[i], j ? ((j - 1) / drops) * 0.5 : 0).map((v) => v * (j ? 1 : 0.7)), {
    facing: (i, j) => (j === drops + 1 && Math.abs(MANE[i]) >= 64 ? outward(MANE[i]) : null),
  })
}

/** Beard over the jaw between two angles: `top(angle)` and `low(angle)` above the chin, `chin` its colour in the middle. */
function beard(m, { color, chin = color, shape = {}, angles, top, low, thick = 0.006 }) {
  const rows = [0, 1, 2, 3].map((j) => angles.map((a) => {
    const h = lerp(low(a), top(a), j / 3)
    const p = skull(shape, a, h, j === 3 ? 0.0006 : j === 0 ? thick * 0.4 : thick)
    return h < 0.012 ? [p[0], p[1] - thick * 0.8, p[2]] : p
  }))
  sheet(m, rows, (i, j) => {
    const c = blend(color, chin, Math.max(0, 1 - Math.abs(angles[i]) / 26))
    return c.map((v) => v * (i % 2 ? 1.08 : 0.94) * (j === 0 ? 0.8 : j === 3 ? 1.15 : 1))
  })
}

/** A strip over the upper lip whose ends run down into the beard. */
function moustache(m, color) {
  const upper = [[-0.027, 0.029], [-0.022, 0.0385], [-0.011, 0.0435], [0, 0.0425], [0.011, 0.0435], [0.022, 0.0385], [0.027, 0.029]]
  const lower = [[-0.0215, 0.0275], [-0.0175, 0.0345], [-0.009, 0.0385], [0, 0.0385], [0.009, 0.0385], [0.0175, 0.0345], [0.0215, 0.0275]]
  sheet(m, [lower, upper].map((r) => r.map(([z, h]) => onFace(m, z, h, 0.0032))), (i) => tone(color, i % 2 ? 1.05 : 0.95))
}

/** Rectangular glasses with dark rims, real enough to be seen from the side. */
function glasses(m, { color, shape = {} }) {
  const y = level(shape, 0.0805)
  const x = 0.1015
  const c = channels(color)
  for (const s of [-1, 1]) {
    const [cz, w, h, t] = [s * 0.0262 * SIZE, 0.0195, 0.0112, 0.0027]
    const bend = (z) => x - Math.max(0, Math.abs(z) - 0.02) * 0.28
    const ring = (gw, gh) => [[-gw, -gh], [gw, -gh], [gw, gh], [-gw, gh]].map(([dz, dy]) => [bend(cz + dz), y + dy, cz + dz])
    const [outer, inner] = [ring(w, h), ring(w - t, h - t)]
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4
      m.face([outer[k], outer[i], inner[i], inner[k]], c)
    }
    const deep = (p) => [p[0] - 0.005, p[1], p[2]]
    m.face([outer[3], outer[2], deep(outer[2]), deep(outer[3])].reverse(), c)
    // Arm back to the ear
    const [hinge, ear] = [[bend(cz + s * w), y + h * 0.5, cz + s * w], skull(shape, s * 92, 0.084, 0.003)]
    const rise = [0, 0.0035, 0]
    m.face(s > 0 ? [hinge, add(hinge, rise), add(ear, rise), ear] : [ear, add(ear, rise), add(hinge, rise), hinge], c)
    const thick = [0, 0, -s * 0.003]
    m.face(s > 0 ? [add(hinge, rise), add(add(hinge, rise), thick), add(add(ear, rise), thick), add(ear, rise)] : [add(ear, rise), add(add(ear, rise), thick), add(add(hinge, rise), thick), add(hinge, rise)], c)
  }
  m.face([[x + 0.0005, y + 0.001, 0.0075], [x + 0.0005, y + 0.001, -0.0075], [x + 0.0005, y + 0.0045, -0.0075], [x + 0.0005, y + 0.0045, 0.0075]], c)
}

/** The whole head as gear: [bone, draw, options]. Hair below the jaw follows the chest, so that it lies on the coat. */
export function head(spec) {
  const shape = spec.face.shape ?? {}
  const hair = { shape, ...spec.hair }
  let bare
  const parts = [['Head', (m) => {
    bare = m
    m.ink(0xffffff, 'plain', { vary: 0 })
    face(m, spec.face, Boolean(hair.end))
    features(m, spec.face)
    if (spec.ears) ears(m, spec.face)
    if (spec.beard) beard(m, { shape, ...spec.beard })
    if (spec.beard?.moustache) moustache(m, spec.beard.color)
  }, { shade: 0.25 }], ['Head', (m) => {
    m.ink(0xffffff, 'plain', { vary: 0 })
    cap(m, hair, spec.face.skin)
    if (hair.tufts) tufts(m, hair)
    m.ink(0xffffff, 'plain', { vary: 0 })
    if (spec.glasses) glasses(m, { shape, ...spec.glasses })
  }], ['Head', (m) => {
    m.ink(0xffffff, 'plain', { vary: 0 })
    openEyes(m, bare, spec.face)
  }, { shade: 0, eyes: 'open' }], ['Head', (m) => {
    m.ink(0xffffff, 'plain', { vary: 0 })
    shutEyes(m, bare, spec.face)
  }, { shade: 0, eyes: 'shut' }]]
  if (hair.end) {
    parts.push(['Head', (m, chest) => {
      m.ink(0xffffff, 'plain', { vary: 0 })
      mane(m, hair, chest)
    }, { also: 'Chest', share: (p) => Math.min(1, Math.max(0, (0.8 - p[1]) / 0.06)) }])
  }
  return parts
}

// ---- Necklines ----

const V = [[0.784, 0.034], [0.768, 0.036], [0.735, 0.036], [0.7, 0.027], [0.665, 0.015], [0.635, 0.003]]

/** Stripes both ways over the shirt, below the open V. */
function stripes(on, strip, [dark, light], deep) {
  for (const [i, z] of [-0.018, -0.009, 0, 0.009, 0.018].entries()) strip([deep - 0.002 + Math.abs(z) * 1.5, 0.7, 0.675].slice(0, i % 4 ? 3 : 2).map((y) => [z - 0.0018, z + 0.0018].map((v) => on(y, v, 0.005))), i % 2 ? light : dark)
  for (const [i, y] of [0.727, 0.714, 0.701].entries()) strip([0.0018, -0.0018].map((d) => [-0.028, 0, 0.028].map((z) => on(y + d, z, 0.0053))), i % 2 ? light : dark)
}

/** The bare V of an open collar. The chin throws a shadow on the throat. */
function throat(on, strip, skin, deep) {
  const rows = [[0.784, 0.031], [0.77, 0.029], [lerp(0.772, deep, 0.5), 0.017], [deep, 0.0015]]
  strip(rows.map(([y, w]) => [-w, 0, w].map((z) => on(y, z, 0.0085))), (_, j) => tone(skin, SKIN * [1, 1, 0.94, 0.86][j]))
}

/** The coat's edges on both sides of the opening. */
function lapels(on, strip, color, wide) {
  for (const s of [-1, 1]) {
    const edge = V.map(([y, w], j) => [w * wide, w * wide + 0.022 - j * 0.0028].map((z) => on(y, s * z, 0.0095)))
    strip(edge.map((r) => (s > 0 ? r : [...r].reverse())), color)
  }
}

/** Answers points that lie `off` above the clothes at a height and side, also between the corners of the coat. */
export const resting = (chest) => {
  const near = [[0, 0], [0.012, 0], [-0.012, 0], [0, 0.01], [0, -0.01]]
  return (y, z, off) => [Math.max(0.055, ...near.map(([a, b]) => chest(y + a, z + b))) + off, y, z]
}

/** What shows where the coat opens: `top` is the shirt; `skin` a bare V of this depth; `lapel` the coat's edge. */
export const neckline = ({ top, skin, deep = 0.7, wide = 1, lapel, plaid }) => ['Chest', (m, chest) => {
  const on = resting(chest)
  const strip = (rows, color) => sheet(m, [...rows].reverse(), typeof color === 'function' ? color : () => channels(color))
  m.ink(0xffffff, 'canvas', { vary: 0 })
  strip(V.map(([y, w]) => [-w * wide, 0, w * wide].map((z) => on(y, z, 0.004))), top)
  if (plaid) stripes(on, strip, plaid, deep)
  m.ink(0xffffff, 'plain', { vary: 0 })
  if (skin) throat(on, strip, skin, deep)
  m.ink(0xffffff, 'canvas', { vary: 0 })
  if (lapel) lapels(on, strip, lapel, wide)
}]

/** The two points of a folded shirt collar, open at the throat. */
export const shirtCollar = (color, { point = 0.03, spread = 1, plaid } = {}) => ['Chest', (m, chest) => {
  m.ink(0xffffff, 'canvas', { vary: 0 })
  const angles = [170, 125, 85, 62, 45, 32, 22]
  const cloth = (y, z) => Math.max(...[-0.006, 0, 0.006].flatMap((d) => [chest(y + d, z), chest(y, z + d)]))
  for (const s of [-1, 1]) {
    // From the fold round the neck (k 0) down to the edge and its points (k 1)
    const row = (k) => angles.map((a) => {
      const front = Math.min(1, Math.max(0, (68 - a) / 46))
      const r = lerp(0.044, 0.064 + front * 0.013 * spread, k)
      const y = lerp(0.79, 0.758 - point * front ** 1.6, k)
      const [x, z] = [0.034 + Math.cos(a * RAD) * r, s * Math.sin(a * RAD) * r * (1 + front * 0.35 * k)]
      return [a < 90 ? Math.max(x, cloth(y, z) + 0.012 + 0.004 * k) : x, y, z]
    })
    const order = (r) => (s > 0 ? [...r].reverse() : r)
    sheet(m, [1, 0.66, 0.33, 0].map((k) => order(row(k))), (_, j) => tone(color, 0.93 + j * 0.03))
    if (plaid) for (const k of [0.3, 0.72]) sheet(m, [k + 0.05, k - 0.05].map((v) => order(row(v)).map((p) => add(p, [0.0014, 0.0014, s * 0.0008]))), () => channels(plaid))
  }
}]

/** A close, high neck: roll-neck or funnel. */
export const highNeck = (color, { rise = 0.79, fold = true } = {}) => ['Chest', (m) => {
  m.ink(color, 'canvas', { vary: 0 }).at({ x: 0.034 }, () => m.lathe(fold ? [{ y: 0.745, r: 0.054 }, { y: 0.768, r: 0.046 }, { y: rise - 0.004, r: 0.047 }, { y: rise, r: 0.038 }] : [{ y: 0.745, r: 0.056 }, { y: 0.77, r: 0.045 }, { y: rise, r: 0.043 }], 10, { cap: false }))
}]

