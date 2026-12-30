// The four legends: nobody real, so they may look as grim as they like. Rest pose: facing +X, head at y 0.85.
import { chain, face, horn } from './krampus.mjs'

const pair = (draw) => { for (const s of [-1, 1]) draw(s) }
const RAD = Math.PI / 180

// ---- Jack Frost ----

const FROST = 0xc9ecf8
export const frostHead = ['Head', (m, front) => {
  m.ink(0xe9fbff, 'plain', { glow: 230, vary: 0 })
  pair((s) => m.lump(front(0.853, s * 0.022) - 0.002, 0.853, s * 0.022, 0.0088, { seg: 5, rings: 2 }))
  m.ink(FROST, 'ice', { glow: 35, vary: 0.1 })
  // Hair that froze in the wind, brows, and a beard of icicles
  for (const [a, up, long] of [[0, 0.075, 0.03], [40, 0.1, 0.05], [-40, 0.1, 0.05], [85, 0.075, 0.085], [-85, 0.075, 0.085], [130, 0.08, 0.1], [-130, 0.08, 0.1], [180, 0.09, 0.12], [180, 0.13, 0.05]]) {
    const [c, z] = [Math.cos(a * RAD), Math.sin(a * RAD)]
    m.rod([0.03 + c * 0.034, 0.885, z * 0.036], [0.03 + c * (0.034 + long) - 0.03, 0.89 + up, z * (0.036 + long)], 0.03, 4, { r2: 0.001 })
  }
  pair((s) => m.rod([0.092, 0.866, s * 0.008], [0.075, 0.884, s * 0.058], 0.008, 3, { r2: 0.001 }))
  for (const [z, long] of [[-0.036, 0.04], [-0.018, 0.07], [0, 0.095], [0.018, 0.07], [0.036, 0.04]]) m.rod([0.078 - Math.abs(z) * 0.5, 0.812, z], [0.088 - Math.abs(z) * 0.4, 0.812 - long, z * 0.9], 0.014, 4, { r2: 0.001 })
}]
export const frostShoulders = ['Chest', (m) => {
  m.ink(0xe6eef2, 'snow', { vary: 0.05 }).at({ x: 0.03 }, () => m.lathe([{ y: 0.715, r: 0.1 }, { y: 0.745, r: 0.115 }, { y: 0.775, r: 0.075 }], 9, { cap: false }))
  m.ink(0x8fd2ee, 'ice', { glow: 45, vary: 0.12 })
  pair((s) => { for (const [x, z, dx, dy, dz] of [[0.02, 0.095, -0.03, 0.17, 0.06], [-0.02, 0.075, -0.09, 0.13, 0.03], [0.04, 0.115, 0.02, 0.1, 0.1]]) m.rod([x, 0.74, s * z], [x + dx, 0.74 + dy, s * (z + dz)], 0.026, 4, { r2: 0.001 }) })
}]
/** A lance of clear ice, held like a rifle. */
export const iceLance = (m) => {
  m.ink(0x5d6f7a, 'planks').rod([-0.16, 0.0, 0], [0.12, 0.012, 0], 0.013, 5, { cap: true })
  m.ink(0x9fe0f8, 'ice', { glow: 90, vary: 0.08 }).tube([[0.1, 0.012, 0], [0.16, 0.014, 0], [0.4, 0.02, 0]], [0.012, 0.036, 0.001], 5)
  pair((s) => m.rod([0.13, 0.014, s * 0.01], [0.25, 0.03, s * 0.075], 0.017, 4, { r2: 0.001 }))
  m.rod([0.13, 0.02, 0], [0.23, 0.095, 0], 0.017, 4, { r2: 0.001 })
}

// ---- The Nutcracker ----

const GOLD = 0xd6a23a
export const woodenHead = ['Head', (m) => {
  m.ink(0xd9a77c, 'plain', { vary: 0 }).at({ x: 0.032 }, () => m.lathe([{ y: 0.775, r: 0.05 }, { y: 0.8, r: 0.062 }, { y: 0.9, r: 0.062 }], 9))
  // The jaw hangs a little open, all teeth
  m.ink(0x2a0c0a, 'plain', { vary: 0 }).box(0.092, 0.795, 0, 0.014, 0.05, 0.068, { skip: 'x' })
  m.ink(0xf1ead8, 'plain', { vary: 0 })
  for (const z of [-0.024, -0.008, 0.008, 0.024]) m.box(0.102, 0.826, z, 0.008, 0.018, 0.0135, { skip: 'xY' }).box(0.104, 0.793, z, 0.008, 0.017, 0.0135, { skip: 'xy' })
  m.ink(0xd9a77c, 'plain', { vary: 0 }).box(0.095, 0.772, 0, 0.03, 0.022, 0.074, { skip: 'x' })
  m.ink(0xeeeae0, 'needles', { vary: 0.04 }).rod([0.088, 0.778, 0], [0.09, 0.68, 0], 0.045, 5, { r2: 0.012 })
  pair((s) => {
    m.ink(0x14110f, 'plain', { vary: 0 }).tube([[0.103, 0.85, s * 0.004], [0.106, 0.846, s * 0.03], [0.092, 0.862, s * 0.062]], [0.011, 0.011, 0.001], 4)
    m.ink(0xf5f2ea, 'plain', { vary: 0 }).lump(0.088, 0.88, s * 0.023, 0.013, { seg: 6, rings: 2 })
    m.ink(0x9fe07a, 'plain', { glow: 170, vary: 0 }).lump(0.098, 0.88, s * 0.023, 0.0062, { seg: 5, rings: 2 })
  })
  m.ink(0xc98a5e, 'plain').rod([0.09, 0.872, 0], [0.116, 0.855, 0], 0.01, 4, { r2: 0.007, cap: true })
  // Bearskin, plate and plume
  m.ink(0x17171b, 'needles', { vary: 0 }).at({ x: 0.03, y: 0.893, rz: 0.05 }, () => m.lathe([{ y: 0, r: 0.074 }, { y: 0.06, r: 0.086 }, { y: 0.16, r: 0.086 }, { y: 0.2, r: 0.05 }, { y: 0.21, r: 0.001 }], 9, { cap: false }))
  m.ink(GOLD, 'paint').face([[0.119, 0.92, 0.03], [0.119, 0.92, -0.03], [0.119, 0.96, -0.035], [0.119, 0.99, 0], [0.119, 0.96, 0.035]])
  m.ink(0xb52018, 'canvas').rod([0.05, 0.98, 0.08], [0.02, 1.16, 0.105], 0.017, 5, { r2: 0.011, cap: true })
}]
export const drillCoat = ['Chest', (m, front) => {
  m.ink(GOLD, 'paint', { vary: 0.05 })
  pair((s) => {
    m.at({ x: 0.035, y: 0.758, z: s * 0.115 }, () => m.lathe([{ y: -0.018, r: 0.05 }, { y: 0.012, r: 0.046 }, { y: 0.02, r: 0.001 }], 8, { cap: false }))
    for (const y of [0.7, 0.65, 0.6]) m.lump(front(y, s * 0.036), y, s * 0.036, 0.0105, { seg: 5, rings: 2 })
  })
  // The key somebody wound them up with
  m.rod([-0.03, 0.655, 0], [-0.125, 0.655, 0], 0.012, 5)
  pair((s) => m.lump(-0.13, 0.655, s * 0.042, 0.04, { seg: 7, rings: 2, long: 0.3 }))
}]
export const handCannon = (m) => {
  m.ink(0x5e4128, 'planks').box(-0.02, -0.03, 0, 0.22, 0.034, 0.05, { skip: '', taper: 0.9 })
  m.ink(0xb0803a, 'paint', { vary: 0.03 }).at({ x: -0.1, y: 0.034, rz: -Math.PI / 2 }, () => {
    m.lathe([{ y: -0.02, r: 0.014 }, { y: 0, r: 0.046 }, { y: 0.05, r: 0.05 }, { y: 0.06, r: 0.043 }, { y: 0.27, r: 0.035 }, { y: 0.28, r: 0.046 }, { y: 0.32, r: 0.046 }, { y: 0.321, r: 0.03 }], 9, { cap: false })
  })
  m.ink(0x0d0b0a, 'plain', { vary: 0 }).rod([0.19, 0.034, 0], [0.2205, 0.034, 0], 0.031, 8, { cap: true })
  m.ink(0xffa040, 'plain', { glow: 255, vary: 0 }).lump(-0.075, 0.095, 0, 0.012, { seg: 5, rings: 2 })
  m.ink(0x3a2c20, 'plain').rod([-0.075, 0.075, 0], [-0.075, 0.09, 0], 0.005, 3)
}

// ---- Saint Nick ----

export const nickHead = ['Head', (m, front) => {
  m.ink(0x1a1210, 'plain', { vary: 0 })
  pair((s) => m.face([[front(0.848, s * 0.022) + 0.002, 0.846, s * 0.022 + 0.01], [front(0.848, s * 0.022) + 0.002, 0.846, s * 0.022 - 0.01], [front(0.858, s * 0.022) + 0.002, 0.857, s * 0.022 - 0.009], [front(0.858, s * 0.022) + 0.002, 0.857, s * 0.022 + 0.009]]))
  m.ink(0xe9e5db, 'canvas', { vary: 0.04 })
  m.tube([[0.05, 0.83, 0], [0.078, 0.79, 0], [0.112, 0.725, 0], [0.14, 0.625, 0]], [0.056, 0.074, 0.064, 0.004], 8)
  pair((s) => m.tube([[0.1, 0.832, s * 0.003], [0.102, 0.822, s * 0.03], [0.086, 0.805, s * 0.058]], [0.013, 0.014, 0.002], 4))
  pair((s) => m.rod([0.092, 0.868, s * 0.008], [0.084, 0.876, s * 0.042], 0.008, 4, { r2: 0.004 }))
  // The red cap he's known for
  m.ink(0xe9e5db, 'canvas').at({ x: 0.028, y: 0.878, rz: 0.08 }, () => m.lathe([{ y: 0, r: 0.073 }, { y: 0.012, r: 0.082 }, { y: 0.028, r: 0.072 }], 9, { cap: false }))
  m.ink(0xa81a14, 'canvas', { vary: 0.03 }).tube([[0.026, 0.9, 0], [0.018, 0.94, 0], [-0.02, 0.985, 0.012], [-0.075, 0.975, 0.028], [-0.1, 0.92, 0.036]], [0.07, 0.058, 0.04, 0.027, 0.014], 7)
  m.ink(0xe9e5db, 'canvas').lump(-0.103, 0.905, 0.037, 0.021, { seg: 6, rings: 3 })
}]
const STEEL = 0x68717a
export const plateArmour = ['Chest', (m) => {
  m.ink(STEEL, 'paint', { vary: 0.03 }).at({ x: 0.032, s: [0.98, 1, 1.02] }, () => m.lathe([{ y: 0.515, r: 0.112 }, { y: 0.535, r: 0.106 }, { y: 0.63, r: 0.122 }, { y: 0.71, r: 0.112 }, { y: 0.762, r: 0.066 }], 10, { cap: false }))
  m.ink(0xc79a3c, 'paint').at({ x: 0.032, s: [0.98, 1, 1.02] }, () => m.lathe([{ y: 0.5, r: 0.128 }, { y: 0.528, r: 0.126 }], 10, { cap: false }))
  // A drum of ammunition on the back
  m.ink(0x3b4046, 'paint').rod([-0.115, 0.62, -0.075], [-0.115, 0.62, 0.075], 0.068, 9, { cap: true })
  m.ink(0xc79a3c, 'paint').rod([-0.115, 0.62, -0.03], [-0.115, 0.62, 0.03], 0.071, 9)
}]
export const pauldrons = ['L', 'R'].map((side, i) => [`UpperArm.${side}`, (m) => {
  const s = i ? 1 : -1
  m.ink(STEEL, 'paint', { vary: 0.03 }).lump(0.04, 0.728, s * 0.122, 0.066, { seg: 8, rings: 3, half: true })
  m.ink(0xc79a3c, 'paint').rod([0.04, 0.742, s * 0.17], [0.04, 0.742, s * 0.182], 0.052, 8)
}])
export const minigun = (m) => {
  m.ink(0x2a2e33, 'paint').box(-0.02, -0.022, 0, 0.17, 0.062, 0.062, { skip: '' })
  m.ink(0xa81a14, 'paint').box(-0.03, 0.04, 0, 0.09, 0.016, 0.046)
  m.ink(0x7b8389, 'paint', { vary: 0.08 })
  for (let i = 0; i < 6; i++) {
    const [y, z] = [Math.cos(i * 60 * RAD) * 0.021 + 0.01, Math.sin(i * 60 * RAD) * 0.021]
    m.rod([0.06, y, z], [0.36, y, z], 0.0078, 4)
  }
  m.ink(0x2a2e33, 'paint')
  for (const x of [0.13, 0.31]) m.rod([x, 0.01, 0], [x + 0.022, 0.01, 0], 0.036, 8, { cap: true })
  m.ink(0xc79a3c, 'paint').line([[0.0, 0.0, 0.03], [0.0, -0.05, 0.055], [-0.04, -0.09, 0.05]], 0.014, 4)
}

// ---- Krampus, turned ----

/** On our side now, which doesn't make him prettier. A red cloak says which one he is, even from far away. */
export const turnedHead = ['Head', (m) => { horn(m, -1, 0xe0b04c); horn(m, 1, 0xe0b04c); face(m, { shaggy: false, eyes: 0xff3524 }) }]
export const mantle = ['Chest', (m) => {
  m.ink(0xc4201a, 'canvas', { vary: 0.05 }).at({ x: 0.0, rz: -0.12, s: [0.9, 1, 1.1] }, () => m.lathe([{ y: 0.62, r: 0.2 }, { y: 0.7, r: 0.185 }, { y: 0.765, r: 0.14 }, { y: 0.8, r: 0.09 }], 10, { cap: false }))
  m.ink(0xd8d2c6, 'needles', { vary: 0.05 }).at({ x: 0.035, rz: -0.12 }, () => m.lathe([{ y: 0.75, r: 0.125 }, { y: 0.78, r: 0.142 }, { y: 0.81, r: 0.1 }], 9, { cap: false }))
  chain(m, [0.1, 0.73, -0.12], [0.13, 0.5, 0.1], 0.01, 7)
  chain(m, [-0.05, 0.74, -0.1], [-0.08, 0.5, 0.09], 0.01, 6)
}]
/** Drawn at the hand: a length of chain with a hook of its own. */
export const whip = (m) => chain(m, [-0.02, 0, 0], [0.42, -0.1, 0], 0.13, 9)
export const redLantern = (m) => {
  // Hanging straight down beside the coat, whatever way the hand is turned
  m.at({ rz: 1.2 }, () => m.at({ x: 0.05, y: -0.01, z: -0.075, rz: Math.PI }, hangingLamp))
}
const hangingLamp = (m) => {
  m.ink(0x2c2a28, 'rust').rod([0, 0, 0], [0, 0.05, 0], 0.006, 3)
  m.at({ y: 0.05 }, () => m.lathe([{ y: 0, r: 0.012 }, { y: 0.035, r: 0.055 }, { y: 0.045, r: 0.05 }], 6, { cap: false }))
  m.at({ y: 0.14 }, () => m.lathe([{ y: 0, r: 0.048 }, { y: 0.016, r: 0.056 }], 6))
  m.ink(0xff3a22, 'plain', { glow: 255, vary: 0 }).at({ y: 0.093 }, () => m.lathe([{ y: 0, r: 0.034 }, { y: 0.025, r: 0.044 }, { y: 0.048, r: 0.036 }], 6, { cap: false }))
}
