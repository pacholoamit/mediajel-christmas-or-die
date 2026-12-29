// The neutral figure's head: hood, scarf and goggles, with no face or hair to see. It is worn by people whose looks we
// don't know, so nothing here hints at any. What is dyed takes a colour of its own for each figure in the game.
import { resting, sheet, skull } from './heads.mjs'

/** Grey that the renderer turns into a person's colour: cloth above 128 marks it. */
export const DYE = { color: 0x707070, cloth: 255 }
const FRONT = [-95, -70, -46, -23, 0, 23, 46, 70, 95]
const rgb = (c, k = 1) => [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => Math.min(255, v * k))

/** Rows over the front of the bare head: [height above the chin, distance from it]. */
const over = (rows, angles) => rows.map(([h, off]) => angles.map((a) => skull({}, a, h, off)))

function wraps(m, scarf) {
  m.ink(0xffffff, 'canvas', { vary: 0 })
  sheet(m, over([[0.055, 0.003], [0.081, 0.003], [0.11, 0.004], [0.14, 0.005]], FRONT), () => rgb(0x1d1f23))
  const folds = [[-0.006, 0.01], [0.008, 0.017], [0.022, 0.012], [0.036, 0.018], [0.05, 0.015], [0.061, 0.004]]
  sheet(m, over(folds, FRONT), (i, j) => rgb(scarf, j % 2 ? 1.12 : 0.84))
}

function goggles(m, lens) {
  m.ink(0xffffff, 'paint', { vary: 0 })
  sheet(m, over([[0.057, 0.006], [0.062, 0.018], [0.104, 0.018], [0.109, 0.006]], FRONT.slice(1, -1)), () => rgb(0x24272b))
  m.ink(0xffffff, 'paint', { vary: 0, glow: 70 })
  sheet(m, over([[0.067, 0.0195], [0.083, 0.0225], [0.099, 0.0195]], [-54, -36, -18, 0, 18, 36, 54]), (i, j) => rgb(lens, 0.7 + j * 0.22))
}

/** Rings of the hood from the rim to the back: [x, middle height, half height, half width]. */
const HOOD = [
  [0.072, 0.862, 0.07, 0.061], [0.084, 0.866, 0.083, 0.074], [0.058, 0.871, 0.096, 0.086], [0.018, 0.873, 0.1, 0.09],
  [-0.026, 0.867, 0.092, 0.083], [-0.06, 0.855, 0.068, 0.063], [-0.079, 0.842, 0.034, 0.032], [-0.085, 0.836, 0.001, 0.001],
]
const LOOP = 14
const round = (draw) => Array.from({ length: LOOP }, (_, i) => draw(Math.cos((i / LOOP) * Math.PI * 2), Math.sin((i / LOOP) * Math.PI * 2)))

function hood(m, trim) {
  m.ink(0xffffff, 'canvas', { vary: 0, cloth: DYE.cloth })
  sheet(m, HOOD.map(([x, y, ry, rz]) => round((c, s) => [x, y + c * ry, s * rz])), (i, j) => rgb(DYE.color, j ? 1 : 0.4), { closed: true })
  // A soft edge round the opening
  m.ink(0xffffff, 'canvas', { vary: 0 })
  const [x, y, ry, rz] = HOOD[1]
  const roll = [[0.012, 0.004], [0.017, -0.009], [0.001, -0.018], [-0.013, -0.003]]
  sheet(m, roll.map(([dx, out]) => round((c, s) => [x + dx, y + c * (ry - out), s * (rz - out)])), (i, j) => rgb(trim, (i % 2 ? 1.1 : 0.82) * (j === 3 ? 0.75 : 1)), { closed: true })
}

/** The coat's collar, the scarf's roll round it, and one end down the front. */
function neck(m, chest, scarf) {
  m.ink(DYE.color, 'canvas', { cloth: DYE.cloth, vary: 0 }).at({ x: 0.022 }, () => m.lathe([{ y: 0.735, r: 0.088 }, { y: 0.77, r: 0.078 }, { y: 0.805, r: 0.07 }], 10, { cap: false }))
  m.ink(scarf, 'canvas', { vary: 0.03 }).at({ x: 0.036, rz: -0.1 }, () => m.lathe([{ y: 0.742, r: 0.074 }, { y: 0.754, r: 0.085 }, { y: 0.768, r: 0.081 }, { y: 0.775, r: 0.076 }, { y: 0.787, r: 0.081 }, { y: 0.8, r: 0.068 }], 11, { cap: false }))
  const on = resting(chest)
  m.ink(0xffffff, 'canvas', { vary: 0 })
  const end = [[0.585, -0.058, -0.018], [0.62, -0.057, -0.018], [0.66, -0.055, -0.017], [0.7, -0.052, -0.015], [0.735, -0.049, -0.012], [0.765, -0.046, -0.01]]
  sheet(m, end.map(([y, lo, hi]) => [lo, (lo + hi) / 2, hi].map((z) => on(y, z, 0.012))), (_, j) => rgb(scarf, j ? 0.9 + (j % 2) * 0.14 : 0.7))
}

/** Head and neck of the neutral figure as gear. */
export const wrapped = ({ scarf, lens, trim }) => [
  ['Head', (m) => { wraps(m, scarf); goggles(m, lens); hood(m, trim) }],
  ['Chest', (m, chest) => neck(m, chest, scarf)],
]
