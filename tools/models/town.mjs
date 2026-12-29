// The town's buildings. Drawn as the player sees them, front towards +Z; build-pack.mjs turns the front to +X.
import {
  BULBS, LAMP, PAINT, airUnit, bagRing, bagRow, barrel, bulbs, cableDrum, companyMark, container, crate, dish, door, drift, grid,
  hazard, ladder, lattice, razorWire, tyre, window,
} from './parts.mjs'

const GLOW = { glow: 255, vary: 0 }
const RED = 0xd01c14
const OLD_BLOOD = 0x4a1410

// ---- Headquarters ----

function hqBody(m) {
  m.ink(0x9f9c96, 'concrete').box(0, 0, 0, 3.8, 0.1, 3.7)
  m.ink(0xd9d5cd, 'concrete', { vary: 0.03 }).box(-0.25, 0.1, -0.35, 2.9, 2.35, 2.5, { split: 1.2 })
  m.ink(0xbb9288, 'brick').box(1.4, 0.1, 0.1, 0.75, 1.45, 2.3, { split: 1.2 })
  // Floor bands and corner piers
  m.ink(0xb8b4ad, 'concrete')
  for (const y of [1.0, 1.85]) m.box(-0.25, y, -0.35, 2.98, 0.09, 2.58, { skip: '' })
  for (const x of [-1.68, -0.72, 0.24, 1.18]) m.box(x, 0.1, 0.92, 0.13, 2.35, 0.09, { skip: 'yz' })
  // Parapet
  m.ink(0xc4c0b7, 'concrete')
  for (const s of [-1, 1]) m.box(-0.25, 2.45, -0.35 + s * 1.24, 2.98, 0.17, 0.1).box(-0.25 + s * 1.44, 2.45, -0.35, 0.1, 0.17, 2.4)
  m.ink(0xb8b6b2, 'dirtySnow').box(-0.25, 2.45, -0.35, 2.8, 0.02, 2.4, { split: 0.7 })
}

/** Racks of servers behind a half-raised steel shutter: rows of small lights in the dark. */
function serverBay(m, x, w) {
  m.ink(0x14171a, 'plain', { vary: 0 }).box(x, 0.14, 0.905, w, 0.8, 0.02, { skip: 'z' })
  m.ink(0x2a2f34, 'paint')
  const racks = Math.round(w / 0.2)
  for (let i = 0; i < racks; i++) {
    const at = x - w / 2 + ((i + 0.5) * w) / racks
    m.box(at, 0.14, 0.925, w / racks - 0.03, 0.66, 0.03, { skip: 'yz' })
    m.ink(i % 3 ? 0x48e0c0 : 0xff5a3c, 'plain', GLOW)
    for (let j = 0; j < 4; j++) m.box(at, 0.2 + j * 0.15, 0.942, w / racks - 0.07, 0.016, 0.008, { skip: 'yYxXz' })
    m.ink(0x2a2f34, 'paint')
  }
  m.ink(0x9aa0a4, 'corrugated').box(x, 0.66, 0.95, w + 0.04, 0.32, 0.03, { skip: 'z' })
  m.ink(0x9b9da0, 'rust').box(x, 0.62, 0.955, w + 0.06, 0.05, 0.05, { skip: '' })
}

function hqSign(m) {
  // A scaffold on the roof carries the board.
  m.ink(0xa2a09b, 'rust')
  for (const x of [-1.35, -0.62, 0.12, 0.85]) {
    m.rod([x, 2.45, 0.62], [x, 4.0, 0.62], 0.026, 4)
    m.rod([x, 2.45, 0.05], [x, 3.6, 0.6], 0.02, 4)
  }
  m.ink(0x2a2d31, 'paint').box(-0.25, 2.72, 0.7, 2.3, 1.26, 0.07, { skip: '', split: 1.2 })
  m.ink(0x8a8d90, 'paint')
  for (const y of [2.69, 3.95]) m.box(-0.25, y, 0.71, 2.38, 0.05, 0.11, { skip: '' })
  for (const x of [-1.42, 0.92]) m.box(x, 2.7, 0.71, 0.05, 1.29, 0.11, { skip: '' })
  m.ink(RED, 'plain', { glow: 225, vary: 0 }).at({ x: -0.25, y: 2.83, z: 0.735, s: 1.08 }, () => companyMark(m, 0.09))
  drift(m, -0.25, 3.995, 0.71, 2.36, 0.13, 0.05, { nu: 5, nv: 2 })
}

function hqRoof(m) {
  airUnit(m, -1.2, 2.47, -0.9, 0.5, 0.26, 0.42)
  airUnit(m, -0.55, 2.47, -0.95, 0.42, 0.24, 0.4)
  // Mast with dishes, red lamp on top
  m.at({ x: 0.75, y: 2.45, z: -1.05 }, () => {
    lattice(m, 0.3, 0.1, 1.75, 3, 0.022)
    m.ink(RED, 'plain', GLOW).lump(0, 1.8, 0, 0.05, { seg: 6, rings: 3 })
  })
  dish(m, 0.25, 2.47, -0.7, 0.3, 1.0)
  for (const [x, z, h] of [[-1.55, -1.4, 1.1]]) m.ink(0x2f3236, 'paint').rod([x, 2.5, z], [x, 2.5 + h, z], 0.012, 4)
  // The generator's flue stands where the smoke is drawn
  m.ink(0xae988b, 'rust').cyl(0.4, 2.45, -0.3, 0.1, 1.0, 8).cyl(0.4, 3.45, -0.3, 0.14, 0.05, 8)
  drift(m, -0.95, 2.47, 0.1, 1.1, 0.8, 0.07)
  drift(m, 0.6, 2.47, 0.25, 0.9, 0.5, 0.06)
  drift(m, 1.42, 1.55, 0.1, 0.8, 2.3, 0.09, { nv: 5, nu: 3 })
}

/** Steel over the weak places, wire along the parapet, and a lookout behind sandbags. */
function hqArmour(m) {
  m.ink(0xd8ccc0, 'rust').at({ x: 0.24, y: 1.98, z: 0.93, rz: 0.05 }, () => m.box(-0.0, 0, 0, 0.9, 0.42, 0.04, { skip: 'z', split: 0.5 }))
  m.ink(0x74909c, 'corrugated').box(-0.72, 1.2, 0.965, 0.36, 0.56, 0.03, { skip: 'z' })
  m.ink(0xa8604e, 'corrugated').at({ x: 1.4, y: 0.35, z: 1.27, rz: -0.06 }, () => m.box(0, 0, 0, 0.6, 0.62, 0.04, { skip: 'z' }))
  m.ink(0xd8ccc0, 'rust').box(1.4, 1.52, 0.1, 0.8, 0.06, 2.36, { skip: '' })
  for (const [x, z, ry, len] of [[0.95, 0.9, 0, 0.5], [1.19, -0.35, Math.PI / 2, 2.4], [-1.69, -0.35, Math.PI / 2, 2.4]]) {
    m.at({ x, y: 2.7, z, ry }, () => razorWire(m, len, 0.09, Math.round(len * 1.3), 5))
  }
  m.at({ y: 2.47 }, () => bagRow(m, 0.98, 0.55, 2, 2, 1.57))
}

function hqYard(m) {
  door(m, 0.7, 0.1, 0.9, { w: 0.34, h: 0.62 })
  m.ink(0x5c6a4e, 'canvas').at({ x: 0.7, y: 0.92, z: 0.92, rx: 0.32 }, () => m.box(0, 0, 0.17, 0.62, 0.025, 0.36, { skip: '' }))
  bagRow(m, 0.25, 1.42, 3, 3)
  bagRow(m, 1.2, 1.42, 3, 3)
  bagRow(m, 1.62, 1.55, 2, 2, 1.2)
  // Searchlight stand and boxes in the yard
  crate(m, -0.35, 0.1, 1.35, 0.3, 0.22, 0.26, { ry: 0.3 })
  crate(m, -0.32, 0.32, 1.35, 0.22, 0.16, 0.2, { ry: -0.2, color: 0x7f8a68 })
  barrel(m, -0.68, 0.1, 1.42, PAINT.red)
  barrel(m, -0.88, 0.1, 1.28, PAINT.dark)
  cableDrum(m, -1.45, 0.1, 1.42, 0.24)
  drift(m, -1.1, 0.1, 1.62, 1.2, 0.35, 0.09)
  drift(m, -1.8, 0.0, -0.3, 0.3, 2.6, 0.16, { nu: 2, nv: 5 })
  bulbs(m, [-1.72, 2.4, 0.98], [1.18, 2.4, 0.98], { sag: 0.16, n: 9, size: 0.03 })
  bulbs(m, [1.2, 1.5, 1.2], [1.76, 1.5, 1.28], { sag: 0.05, n: 3, size: 0.026, from: 2 })
}

export function hq(m) {
  hqBody(m)
  serverBay(m, -1.2, 0.8)
  serverBay(m, -0.24, 0.8)
  for (const [x, lit] of [[-1.2, 1], [-0.24, 1], [0.7, 0]]) window(m, x, 1.24, 0.9, 0.66, 0.44, { bars: 3, color: lit ? LAMP : 0xffb870 })
  for (const x of [-1.2, 0.8]) window(m, x, 2.04, 0.9, 0.62, 0.26, { bars: 2, color: 0xffc078 })
  // Lit side windows, seen from the east
  m.at({ x: 1.775, z: 0.1, ry: -Math.PI / 2 }, () => {
    for (const x of [-0.65, 0, 0.65]) window(m, x, 0.62, 0, 0.36, 0.4, { bars: 1 })
  })
  hqSign(m)
  hqRoof(m)
  hqArmour(m)
  hqYard(m)
}

// ---- Homes and trade ----

export function bunkhouse(m) {
  m.at({ x: 0, z: 0.38 }, () => container(m, { color: 0xa85440 }))
  m.at({ x: 0, z: -0.42 }, () => container(m, { color: 0x64808e }))
  m.at({ x: -0.12, y: 0.77, z: 0.02, ry: 0.13 }, () => container(m, { len: 1.6, color: 0x8f9478 }))
  // Lit slots cut into the sides
  window(m, -0.45, 0.32, 0.742, 0.26, 0.2)
  window(m, 0.5, 0.32, 0.742, 0.26, 0.2, { color: 0xffb060 })
  door(m, 0.03, 0.02, 0.735, { color: 0x8a9298, h: 0.5 })
  m.at({ x: -0.12, y: 0.77, z: 0.02, ry: 0.13 }, () => {
    window(m, -0.45, 0.32, 0.352, 0.26, 0.2)
    window(m, 0.02, 0.32, 0.352, 0.26, 0.2, { color: 0xffb060 })
  })
  // A landing of planks with a ladder
  m.ink(0xc2ae93, 'planks').box(0.62, 0.765, 0.5, 0.6, 0.03, 0.46, { skip: '' })
  ladder(m, 0.72, 0, 0.8, 0.8)
  // Stove pipe, water tank, dish
  m.ink(0xa49890, 'rust').cyl(-0.6, 1.5, -0.12, 0.05, 0.42, 7).cyl(-0.6, 1.92, -0.12, 0.085, 0.05, 7, { r2: 0.02 })
  m.ink(0x5c7484, 'paint').at({ x: 0.74, y: 0.77, z: -0.42 }, () => m.lathe([{ y: 0, r: 0.17 }, { y: 0.34, r: 0.17 }, { y: 0.4, r: 0.06 }], 9))
  dish(m, 0.35, 1.52, -0.1, 0.15, 1.2)
  // A tarpaulin pulled over one corner, snow over the rest
  m.ink(0x4f6a80, 'canvas')
  grid(m, 4, 3, (u, v) => [-0.9 + u * 0.55, 1.545 + 0.03 * Math.sin(u * 9 + v * 5) - (v === 1 ? 0.24 : 0) - (u === 0 ? 0.05 : 0), -0.3 + Math.min(v, 0.72) * 0.98])
  drift(m, 0.02, 1.525, 0.05, 0.75, 0.6, 0.08)
  drift(m, 0.1, 0.755, -0.62, 1.1, 0.3, 0.07)
  tyre(m, -0.86, 0, 0.84, { place: { rx: 0.1 } })
  bagRow(m, 0.62, 0.92, 2, 2)
  bulbs(m, [-0.88, 1.5, 0.52], [0.86, 0.86, 0.76], { sag: 0.12, n: 8 })
}

/** A dollar sign bent out of tube, 1 tall. */
function dollar(m) {
  const s = [[0.26, 0.74], [0.1, 0.86], [-0.12, 0.86], [-0.26, 0.72], [-0.2, 0.58], [0.18, 0.44], [0.27, 0.3], [0.12, 0.14], [-0.1, 0.14], [-0.27, 0.27]]
  m.line(s.map(([x, y]) => [x, y, 0]), 0.05, 5).rod([0, 0, 0], [0, 1, 0], 0.035, 5)
}

export function accounts(m) {
  m.ink(0x98958f, 'concrete').box(0, 0, 0, 1.86, 0.07, 1.8)
  m.ink(0xd4afa2, 'brick').box(-0.1, 0.07, -0.12, 1.5, 1.22, 1.3, { split: 0.6 })
  m.ink(0xc2bdb4, 'concrete').box(-0.1, 1.29, -0.12, 1.6, 0.1, 1.4).box(-0.1, 0.07, -0.12, 1.56, 0.12, 1.36)
  m.ink(0xb8b6b2, 'dirtySnow').box(-0.1, 1.392, -0.12, 1.44, 0.006, 1.24, { split: 0.7 })
  window(m, -0.52, 0.5, 0.53, 0.34, 0.42, { bars: 3 })
  window(m, 0.34, 0.5, 0.53, 0.34, 0.42, { bars: 3 })
  m.at({ x: 0.65, z: -0.12, ry: -Math.PI / 2 }, () => { for (const x of [-0.35, 0.3]) window(m, x, 0.55, 0, 0.3, 0.36, { bars: 2, color: 0xffb870 }) })
  // The vault door
  m.ink(0x8f979c, 'paint').at({ x: -0.09, y: 0.4, z: 0.54, rx: Math.PI / 2 }, () => m.lathe([{ y: 0, r: 0.22 }, { y: 0.04, r: 0.22 }, { y: 0.06, r: 0.17 }], 12))
  m.ink(0xc9a24a, 'paint')
  for (let i = 0; i < 3; i++) m.rod([-0.09 - Math.cos(i * 1.047) * 0.11, 0.4 - Math.sin(i * 1.047) * 0.11, 0.61], [-0.09 + Math.cos(i * 1.047) * 0.11, 0.4 + Math.sin(i * 1.047) * 0.11, 0.61], 0.014, 4)
  // Neon on the roof
  m.ink(0x9b9d9e, 'rust')
  for (const x of [-0.62, 0.02]) m.rod([x, 1.39, 0.35], [x, 1.86, 0.35], 0.022, 4).rod([x, 1.39, -0.02], [x, 1.8, 0.33], 0.016, 4)
  m.ink(0x24272b, 'paint').box(-0.3, 1.5, 0.38, 0.86, 0.66, 0.05, { skip: '' })
  m.ink(0x54ff8a, 'plain', GLOW).at({ x: -0.3, y: 1.54, z: 0.43, s: 0.58 }, () => dollar(m))
  airUnit(m, 0.36, 1.4, -0.42, 0.42, 0.24, 0.34)
  drift(m, -0.4, 1.395, -0.4, 0.8, 0.6, 0.08)
  drift(m, -0.3, 2.155, 0.38, 0.84, 0.09, 0.04, { nv: 2 })
  // Strongboxes on a pallet, sandbags, a letter box
  crate(m, 0.72, 0.07, 0.62, 0.26, 0.2, 0.2, { color: 0x8a9480 })
  crate(m, 0.74, 0.27, 0.6, 0.2, 0.14, 0.17, { ry: 0.3 })
  m.ink(0xd8b040, 'paint').box(0.45, 0.07, 0.72, 0.16, 0.09, 0.08).box(0.47, 0.16, 0.72, 0.1, 0.05, 0.07)
  bagRow(m, -0.6, 0.76, 3, 3)
  drift(m, -0.92, 0, -0.1, 0.16, 1.4, 0.14, { nu: 2, nv: 4 })
  bulbs(m, [-0.86, 1.36, 0.6], [0.68, 1.36, 0.6], { sag: 0.1, n: 7, from: 1 })
}

export function generator(m) {
  m.ink(0x98958f, 'concrete').box(0, 0, 0, 1.86, 0.08, 1.8)
  // Engine housing on a skid
  m.ink(0x86888b, 'rust').box(-0.22, 0.08, 0.22, 1.3, 0.1, 0.72)
  m.ink(0xd8a636, 'paint').box(-0.22, 0.18, 0.22, 1.22, 0.7, 0.62, { split: 0.5 })
  m.ink(0x2f3336, 'paint').box(-0.22, 0.88, 0.22, 1.26, 0.05, 0.66)
  m.ink(0x26292c, 'plain')
  for (let i = 0; i < 6; i++) m.box(-0.56 + i * 0.09, 0.32, 0.535, 0.05, 0.4, 0.012, { skip: 'yz' })
  hazard(m, -0.22, 0.2, 0.535, 1.2, 0.07, 9)
  // Radiator fan at the right end
  m.at({ x: 0.4, y: 0.53, z: 0.22, rz: -Math.PI / 2 }, () => {
    m.ink(0x24272a, 'plain').lathe([{ y: 0, r: 0.27 }, { y: 0.03, r: 0.27 }], 12)
    m.ink(0xc0c0bb, 'rust').lathe([{ y: 0.03, r: 0.29 }, { y: 0.05, r: 0.29 }, { y: 0.05, r: 0.25 }, { y: 0.03, r: 0.25 }], 12, { cap: false })
    for (let i = 0; i < 5; i++) m.at({ ry: (i / 5) * Math.PI * 2 }, () => m.at({ rx: 0.5 }, () => m.box(0.13, 0.03, 0, 0.2, 0.012, 0.08, { skip: '' })))
  })
  m.ink(0x50ff8a, 'plain', GLOW).box(0.2, 0.62, 0.54, 0.06, 0.05, 0.01, { skip: 'z' })
  m.ink(0xff8a30, 'plain', GLOW).box(0.3, 0.62, 0.54, 0.05, 0.05, 0.01, { skip: 'z' })
  // Exhausts: the tall one stands where the smoke is drawn
  m.ink(0xb6a092, 'rust')
  m.cyl(0.4, 0.08, -0.3, 0.11, 1.75, 9).cyl(0.4, 1.83, -0.3, 0.15, 0.06, 9)
  m.cyl(0.08, 0.93, -0.0, 0.06, 0.7, 7)
  m.rod([0.08, 1.0, 0.0], [0.4, 1.0, -0.3], 0.05, 6)
  m.ink(0xc0c0bc, 'rust').cyl(0.4, 0.8, -0.3, 0.16, 0.42, 9)
  // Fuel tank on cradles
  m.ink(0xa03a2c, 'paint').at({ x: -0.85, y: 0.55, z: -0.48, rz: -Math.PI / 2 }, () => m.lathe([{ y: 0, r: 0.12 }, { y: 0.06, r: 0.26 }, { y: 0.9, r: 0.26 }, { y: 0.96, r: 0.12 }], 11, { base: true }))
  m.ink(0x8e9092, 'rust').box(-0.65, 0.08, -0.48, 0.09, 0.3, 0.44).box(-0.12, 0.08, -0.48, 0.09, 0.3, 0.44)
  drift(m, -0.38, 0.795, -0.48, 0.8, 0.26, 0.05, { nv: 2 })
  // Transformer with insulators, drum of cable
  m.ink(0x5f6c6a, 'paint').box(0.72, 0.08, 0.1, 0.3, 0.42, 0.4)
  for (const z of [-0.02, 0.1, 0.22]) {
    m.ink(0x9a5a3a, 'plain').cyl(0.72, 0.5, z, 0.035, 0.12, 6, { r2: 0.02 })
    m.ink(0x25282b, 'plain').line([[0.72, 0.62, z], [0.55, 0.95, z * 0.5 + 0.1], [0.3, 0.93, z * 0.5 + 0.12]], 0.012, 3)
  }
  cableDrum(m, 0.68, 0.08, 0.68, 0.21, 0xc06a28)
  barrel(m, -0.72, 0.08, 0.74, PAINT.blue)
  barrel(m, -0.5, 0.08, 0.76, PAINT.red)
  drift(m, -0.4, 0.93, 0.24, 0.8, 0.5, 0.06)
  drift(m, 0.72, 0.08, -0.65, 0.4, 0.35, 0.1)
  bulbs(m, [-0.82, 0.92, 0.56], [0.38, 0.92, 0.56], { sag: 0.07, n: 6 })
}

export function armory(m) {
  m.ink(0x98958f, 'concrete').box(0, 0, 0, 1.88, 0.06, 1.84)
  const [r, n] = [0.78, 9]
  const arch = (i) => {
    const a = (i / n) * Math.PI
    return [Math.cos(a) * r - 0.05, 0.06 + Math.sin(a) * r * 1.12]
  }
  // The hut: corrugated arch along Z, brick front
  m.ink(0x8b9576, 'corrugated', { vary: 0.03 })
  grid(m, n, 3, (u, v) => {
    const [x, y] = arch(n - u * n)
    return [x, y, -0.86 + v * 1.36]
  })
  const front = Array.from({ length: n + 1 }, (_, i) => arch(i))
  m.ink(0xcfab9f, 'brick').at({ z: 0.4 }, () => m.extrude(front, 0.06))
  m.ink(0x95978e, 'rust').at({ z: 0.5 }, () => m.line(front.map(([x, y]) => [x, y, 0]), 0.035, 5))
  // Steel doors with a warning band, lamp above
  m.ink(0x989d93, 'rust').box(-0.05, 0.06, 0.48, 0.66, 0.54, 0.04, { skip: 'yz' })
  hazard(m, -0.05, 0.12, 0.505, 0.64, 0.1, 6)
  m.ink(0x2c2f30, 'paint').box(-0.05, 0.06, 0.505, 0.02, 0.54, 0.014, { skip: 'yz' })
  m.ink(LAMP, 'plain', GLOW).box(-0.05, 0.66, 0.5, 0.12, 0.05, 0.06, { skip: '' })
  m.ink(0xd8a636, 'paint')
  for (const x of [-0.17, -0.05, 0.07]) m.at({ x, y: 0.74, z: 0.47 }, () => m.lathe([{ y: 0, r: 0.032 }, { y: 0.09, r: 0.032 }, { y: 0.14, r: 0.004 }], 6))
  // Flue where the smoke is drawn
  m.ink(0xae988b, 'rust').cyl(0.4, 0.55, -0.3, 0.09, 1.35, 8).cyl(0.4, 1.9, -0.3, 0.13, 0.05, 8)
  m.ink(0xc0c0bc, 'rust').cyl(-0.32, 0.75, -0.45, 0.13, 0.28, 8).cyl(-0.32, 1.03, -0.45, 0.18, 0.05, 8, { r2: 0.05 })
  // Shells and crates outside
  for (let i = 0; i < 4; i++) {
    m.ink(0x69715a, 'paint').at({ x: 0.52 + (i % 2) * 0.17, y: 0.06, z: 0.62 + (i >> 1) * 0.17 }, () => m.lathe([{ y: 0, r: 0.065 }, { y: 0.24, r: 0.065 }, { y: 0.36, r: 0.012 }], 8))
  }
  crate(m, -0.68, 0.06, 0.68, 0.36, 0.2, 0.26, { color: 0x7f8a68, ry: 0.1 })
  crate(m, -0.66, 0.26, 0.68, 0.34, 0.18, 0.24, { color: 0x7f8a68, ry: -0.12 })
  bagRow(m, -0.82, 0.15, 3, 2, Math.PI / 2)
  bagRow(m, 0.86, 0.1, 3, 3, Math.PI / 2)
  // Snow along the ridge
  m.ink(0xf2f6fa, 'snow', { vary: 0.02 })
  grid(m, 4, 5, (u, v) => {
    const a = Math.PI * (0.68 - u * 0.36 + (m.rand() - 0.5) * 0.06)
    const lift = u === 0 || u === 1 || v === 0 || v === 1 ? 1.002 : 1.07
    return [Math.cos(a) * r * lift - 0.05, 0.06 + Math.sin(a) * r * 1.12 * lift, -0.88 + v * 1.4]
  })
  bulbs(m, [-0.8, 0.42, 0.55], [0.7, 0.42, 0.55], { sag: -0.42, n: 9, from: 3 })
}

// ---- Walls ----

/** One cell of wall, alike from all four sides so that it joins its neighbours in every direction. */
export function wall(m) {
  m.ink(0x9f9c96, 'concrete').box(0, 0, 0, 1, 0.16, 1, { skip: 'y' })
  const looks = [
    [0xe0d6cc, 'rust', 0xa8604e, 'corrugated'], [0x9aa2a8, 'corrugated', 0xe4d8cc, 'rust'],
    [0xdccfc4, 'rust', 0x74909c, 'corrugated'], [0xb4aa84, 'corrugated', 0xe0d6cc, 'rust'],
  ]
  looks.forEach(([c1, l1, c2, l2], i) => m.at({ ry: (i * Math.PI) / 2 }, () => {
    m.ink(c1, l1).box(-0.215, 0.14, 0.45, 0.57, 1.0, 0.06, { skip: 'yz', split: 0.5 })
    m.ink(c2, l2).box(0.27, 0.14, 0.44, 0.46, 0.92, 0.06, { skip: 'yz', split: 0.5 })
    // A patch plate, bolted on askew, and old blood low down
    m.ink(0xc5c0b8, 'rust').at({ x: 0.06, y: 0.42 + (i % 2) * 0.2, z: 0.485, rz: 0.12 - i * 0.07 }, () => m.box(0, 0, 0, 0.34, 0.3, 0.03, { skip: 'z' }))
    if (i % 2 === 0) m.ink(OLD_BLOOD, 'plain').at({ x: -0.24, y: 0.16, z: 0.4825 }, () => m.face([[-0.16, 0, 0], [0.13, 0, 0], [0.18, 0.2, 0], [0.05, 0.42, 0], [-0.02, 0.22, 0], [-0.13, 0.31, 0]]))
    // Post on this corner, brace across
    m.ink(0xada7a1, 'rust').box(0.45, 0, 0.45, 0.1, 1.2, 0.1)
    m.box(0, 1.04, 0.47, 0.9, 0.07, 0.06, { skip: 'xXz' })
  }))
  m.ink(0xb0aeaa, 'dirtySnow').box(0, 1.04, 0, 0.92, 0.02, 0.92)
  drift(m, -0.18, 1.06, 0.2, 0.46, 0.44, 0.06, { nu: 3, nv: 2 })
  for (const ry of [0, Math.PI / 2]) m.at({ y: 1.15, ry }, () => razorWire(m, 0.96, 0.1, 3, 5))
}

/** A gate across X that you walk through along Z. */
export function gate(m) {
  m.ink(0x9f9c96, 'concrete').box(0, 0, 0, 1, 0.03, 1)
  for (const s of [-1, 1]) {
    m.ink(0xc9c1ba, 'rust').box(s * 0.42, 0.03, 0, 0.16, 1.27, 0.62, { split: 0.6 })
    m.at({ x: s * 0.42, z: 0.31 }, () => hazard(m, 0, 0.1, 0, 0.16, 0.8, 2))
    m.at({ x: s * 0.42, z: -0.31, ry: Math.PI }, () => hazard(m, 0, 0.1, 0, 0.16, 0.8, 2))
    // A leaf of the gate: frame, bars, plate
    m.at({ x: s * 0.34, z: 0, ry: s * 0.16 }, () => {
      m.ink(0xb8b2ab, 'rust').box(-s * 0.165, 0.08, 0, 0.32, 0.05, 0.05, { skip: '' }).box(-s * 0.165, 0.9, 0, 0.32, 0.05, 0.05, { skip: '' })
      for (let i = 0; i < 4; i++) m.box(-s * (0.02 + i * 0.097), 0.08, 0, 0.028, 0.96, 0.03, { skip: 'y' })
      m.ink(0x9c4a38, 'corrugated').box(-s * 0.165, 0.13, 0, 0.3, 0.4, 0.02, { skip: 'yY' })
    })
  }
  m.ink(0xb6afa8, 'rust').box(0, 1.2, 0, 1, 0.1, 0.18, { skip: '' })
  m.ink(0x50ff70, 'plain', GLOW).box(-0.16, 1.215, 0.1, 0.09, 0.06, 0.05, { skip: '' }).box(-0.16, 1.215, -0.1, 0.09, 0.06, 0.05, { skip: '' })
  m.ink(0xffb040, 'plain', GLOW).box(0.16, 1.215, 0.1, 0.09, 0.06, 0.05, { skip: '' }).box(0.16, 1.215, -0.1, 0.09, 0.06, 0.05, { skip: '' })
  m.at({ y: 1.38 }, () => razorWire(m, 1, 0.075, 3, 5))
  drift(m, 0, 0.03, 0.42, 0.7, 0.12, 0.04, { nv: 2 })
}

// ---- Guns ----

/** Planks and steel round a platform, for guns that stand up high. */
function emplacement(m, h, color, layer) {
  m.ink(color, layer, { vary: 0.12 })
  const n = 8
  for (let i = 0; i < n; i++) m.at({ ry: ((i + 0.5) / n) * Math.PI * 2 }, () => m.box(0.78, 0, 0, 0.1, h, 0.645, { split: 0.5 }))
  m.ink(0x9a8c7d, 'planks').at({ y: h - 0.04 }, () => m.lathe([{ y: 0, r: 0.8 }], n, { phase: Math.PI / n, cap: true }))
  m.ink(0x989490, 'rust')
  for (let i = 0; i < n; i++) m.at({ ry: (i / n) * Math.PI * 2 }, () => m.box(0.86, 0, 0, 0.06, h + 0.05, 0.07))
}

export function gun_nest(m) {
  emplacement(m, 0.5, 0xd0bfa6, 'planks')
  bagRing(m, 0.75, 3, { y: 0.48 })
  m.ink(0x4a4d50, 'paint').cyl(0, 0.46, 0, 0.2, 0.05, 9).cyl(0, 0.5, 0, 0.05, 0.42, 7)
  crate(m, -0.36, 0.46, -0.3, 0.24, 0.15, 0.16, { ry: 0.6, color: 0x7f8a68 })
  crate(m, 0.3, 0.46, 0.38, 0.2, 0.13, 0.14, { ry: -0.4, color: 0x7f8a68 })
  ladder(m, -0.55, 0, 0.88, 0.62)
  m.ink(LAMP, 'plain', GLOW).lump(0.72, 0.92, 0.52, 0.045, { seg: 6, rings: 3 })
  m.ink(0x3c4044, 'paint').rod([0.72, 0.5, 0.52], [0.72, 0.9, 0.52], 0.014, 4)
  drift(m, 0.5, 0.78, -0.56, 0.44, 0.24, 0.05, { nu: 3, nv: 2 })
  drift(m, 0.8, 0, 0.78, 0.36, 0.36, 0.12, { nu: 3, nv: 2 })
}

export function nest_gun(m) {
  m.ink(0x3a3e43, 'paint').box(-0.12, 1.02, 0, 0.44, 0.15, 0.12, { skip: '' })
  m.rod([0.1, 1.1, 0], [0.62, 1.1, 0], 0.045, 7, { cap: true })
  m.ink(0x24272b, 'paint').rod([0.62, 1.1, 0], [0.86, 1.1, 0], 0.024, 6).rod([0.84, 1.1, 0], [0.92, 1.1, 0], 0.036, 7, { cap: true })
  m.ink(0x7c8268, 'paint').at({ x: 0.12, y: 0.92, rz: 0.12 }, () => {
    m.box(0, 0, -0.17, 0.025, 0.38, 0.22, { skip: '' }).box(0, 0, 0.17, 0.025, 0.38, 0.22, { skip: '' }).box(0, 0, 0, 0.025, 0.12, 0.14, { skip: '' })
  })
  m.ink(0x6c7458, 'paint').box(-0.1, 0.95, 0.17, 0.2, 0.15, 0.16, { skip: '' })
  m.ink(0xc89a44, 'paint').line([[-0.1, 1.1, 0.16], [-0.1, 1.15, 0.1], [-0.1, 1.13, 0.04]], 0.028, 4)
  m.ink(0x24272b, 'paint').rod([-0.34, 1.08, -0.07], [-0.46, 1.06, -0.07], 0.016, 4).rod([-0.34, 1.08, 0.07], [-0.46, 1.06, 0.07], 0.016, 4)
  m.ink(0x989490, 'rust').box(-0.05, 0.88, 0, 0.12, 0.15, 0.1)
}

/** A tall gas bottle with a dome and a collar. */
function bottle(m, x, z, h, r, color, band) {
  m.at({ x, y: 0.06, z }, () => {
    m.ink(color, 'paint').lathe([{ y: 0, r }, { y: h * 0.82, r }, { y: h * 0.95, r: r * 0.6 }, { y: h, r: r * 0.25 }], 10)
    m.ink(band, 'paint').lathe([{ y: h * 0.5, r: r * 1.02 }, { y: h * 0.62, r: r * 1.02 }], 10, { cap: false })
    m.ink(0xc0c0bc, 'rust').cyl(0, h, 0, 0.02, 0.08, 5)
    m.ink(0xe8f4fc, 'ice').lathe([{ y: 0, r: r * 1.12 }, { y: h * 0.16, r: r * 1.06 }, { y: h * 0.24, r: r * 0.99 }], 9, { cap: false })
  })
}

export function frost_cannon(m) {
  m.ink(0xa4a7ab, 'concrete').box(0, 0, 0, 1.8, 0.06, 1.8)
  m.ink(0x6f7f8c, 'paint').at({ y: 0.06 }, () => m.lathe([{ y: 0, r: 0.52 }, { y: 0.34, r: 0.46 }, { y: 0.42, r: 0.3 }], 8, { smooth: false }))
  m.ink(0x8e9194, 'rust').cyl(0, 0.46, 0, 0.13, 0.5, 8)
  bottle(m, -0.68, -0.6, 1.25, 0.2, 0xe4e8ea, 0x3a78b0)
  bottle(m, -0.24, -0.72, 1.25, 0.2, 0xe4e8ea, 0x3a78b0)
  bottle(m, 0.66, -0.62, 0.95, 0.24, 0xb8c4cc, 0xc8a030)
  // Frosted pipes to the middle
  for (const [x, z, h] of [[-0.68, -0.6, 1.36], [-0.24, -0.72, 1.36]]) m.ink(0xcfe6f4, 'ice').line([[x, h, z], [x * 0.6, 1.18, z * 0.55], [x * 0.2, 0.62, z * 0.2]], 0.035, 5)
  m.line([[0.66, 1.04, -0.62], [0.5, 0.75, -0.3], [0.1, 0.5, -0.05]], 0.04, 5)
  // Control box with blue lamps
  m.ink(0x586068, 'paint').box(0.62, 0.06, 0.55, 0.3, 0.42, 0.2)
  m.ink(0x60c8ff, 'plain', GLOW).box(0.62, 0.34, 0.655, 0.2, 0.05, 0.012, { skip: 'z' }).lump(0.62, 0.53, 0.55, 0.045, { seg: 6, rings: 3 })
  bagRow(m, -0.4, 0.82, 4, 2)
  // Ice crept over everything near the floor
  m.ink(0xdcf0fc, 'ice')
  for (const [x, z, r] of [[-0.44, -0.3, 0.3], [0.32, -0.75, 0.26], [0.42, 0.3, 0.2]]) m.lump(x, 0.05, z, r, { squash: 0.35, rough: 0.18, half: true, rings: 2, seg: 8 })
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    m.rod([Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5], [Math.cos(a) * 0.62, 0.22 + (i % 3) * 0.1, Math.sin(a) * 0.62], 0.05, 4, { r2: 0 })
  }
  drift(m, -0.8, 0.06, 0.3, 0.24, 0.6, 0.08, { nu: 2 })
}

export function frost_head(m) {
  m.ink(0x5d6c78, 'paint').box(-0.12, 1.0, 0, 0.46, 0.34, 0.36, { skip: '' })
  m.ink(0xdfe6ea, 'paint').rod([-0.4, 1.17, -0.27], [0.12, 1.17, -0.27], 0.1, 8, { cap: true }).rod([-0.4, 1.17, 0.27], [0.12, 1.17, 0.27], 0.1, 8, { cap: true })
  m.ink(0x8fa8b8, 'paint').rod([0.1, 1.18, 0], [0.62, 1.18, 0], 0.09, 9)
  m.ink(0x5ac8ff, 'plain', GLOW)
  for (const x of [0.2, 0.34, 0.48]) m.rod([x, 1.18, 0], [x + 0.045, 1.18, 0], 0.125, 9, { cap: true })
  m.ink(0x46525c, 'paint').rod([0.6, 1.18, 0], [0.82, 1.18, 0], 0.09, 9, { r2: 0.17 })
  m.ink(0x9fe4ff, 'plain', GLOW).rod([0.8, 1.18, 0], [0.812, 1.18, 0], 0.155, 9, { cap: true })
  m.ink(0xe4f4fe, 'ice')
  for (const [z, l] of [[-0.12, 0.2], [0.0, 0.28], [0.1, 0.16]]) m.rod([0.79, 1.06, z], [0.795, 1.03 - l, z], 0.03, 4, { r2: 0 })
  m.ink(0x2c3035, 'plain').line([[-0.3, 1.1, 0.2], [-0.42, 0.9, 0.12], [-0.12, 0.8, 0.02]], 0.03, 5)
}

export function mortar_pit(m) {
  m.ink(0x5b5148, 'dirtySnow').at({ y: 0.02 }, () => m.lathe([{ y: 0, r: 0.8 }], 12))
  m.ink(0xbcab93, 'planks', { vary: 0.16 })
  for (let i = 0; i < 12; i++) m.at({ ry: ((i + 0.5) / 12) * Math.PI * 2 }, () => m.box(0.74, 0, 0, 0.07, 0.34 + (i % 3) * 0.03, 0.4))
  bagRing(m, 0.86, 2, { gap: 0 })
  bagRing(m, 0.8, 1, { y: 0.24 })
  m.ink(0x8e9092, 'rust').cyl(0, 0.02, 0, 0.36, 0.07, 10)
  m.ink(0xd8a636, 'paint').at({ y: 0.092 }, () => m.lathe([{ y: 0, r: 0.33 }, { y: 0.004, r: 0.29 }], 12, { cap: false }))
  // Rounds stacked inside, red noses up
  for (let i = 0; i < 5; i++) {
    m.at({ x: -0.5 + (i % 3) * 0.13, y: 0.02, z: -0.42 - (i > 2 ? -0.13 : 0) }, () => {
      m.ink(0x69715a, 'paint').lathe([{ y: 0, r: 0.05 }, { y: 0.2, r: 0.055 }], 7, { cap: false })
      m.ink(0xb8301e, 'paint').lathe([{ y: 0.2, r: 0.055 }, { y: 0.31, r: 0.01 }], 7)
    })
  }
  crate(m, 0.42, 0.02, 0.4, 0.32, 0.16, 0.2, { ry: 0.7, color: 0x7f8a68 })
  crate(m, 0.4, 0.18, 0.42, 0.3, 0.05, 0.1, { ry: 0.2, color: 0x7f8a68 })
  // Aiming stakes with lamps and a net over the back
  for (const [x, z] of [[-0.86, 0.5], [0.86, 0.5]]) {
    m.ink(0xd8d4c8, 'paint').rod([x, 0, z], [x, 0.86, z], 0.018, 5)
    m.ink(0xff4030, 'plain', GLOW).lump(x, 0.88, z, 0.035, { seg: 6, rings: 3 })
  }
  m.ink(0x6a7458, 'canvas')
  grid(m, 5, 3, (u, v) => [-0.8 + u * 1.6, 0.66 + 0.18 * Math.sin(u * Math.PI) + 0.05 * Math.sin(u * 14 + v * 7) - v * 0.16, -0.92 + v * 0.42])
  m.ink(0xa1917e, 'planks')
  for (const x of [-0.78, 0, 0.78]) m.rod([x, 0, -0.9], [x, 0.68 + (x === 0 ? 0.18 : 0), -0.9], 0.022, 4)
  drift(m, 0.1, 0.8, -0.72, 0.8, 0.22, 0.05, { nv: 2 })
}

export function mortar_tube(m) {
  m.ink(0x4c5444, 'paint').rod([-0.16, 0.12, 0], [0.4, 1.02, 0], 0.115, 9)
  m.ink(0x2c302c, 'paint').rod([0.36, 0.955, 0], [0.42, 1.05, 0], 0.135, 9, { cap: true })
  m.ink(0x0c0d0d, 'plain').rod([0.42, 1.05, 0], [0.4215, 1.0525, 0], 0.095, 9, { cap: true })
  m.rod([-0.2, 0.06, 0], [-0.1, 0.22, 0], 0.13, 8, { cap: true })
  m.ink(0x9b9893, 'rust')
  for (const s of [-1, 1]) m.rod([0.18, 0.66, s * 0.1], [0.5, 0.08, s * 0.28], 0.03, 5).box(0.5, 0.05, s * 0.28, 0.12, 0.03, 0.09, { skip: '' })
  m.rod([0.4, 0.26, -0.22], [0.4, 0.26, 0.22], 0.018, 4)
  m.ink(0xc8a030, 'paint').rod([0.16, 0.64, 0.13], [0.16, 0.64, 0.17], 0.09, 9, { cap: true })
}

// ---- Lights and lightning ----

/** A Christmas tree of steel: a lattice mast, five skirts of sloping rods, insulators, bulbs and a coil at the top. */
export function tesla_tree(m) {
  m.ink(0x9f9c96, 'concrete').box(0, 0, 0, 1.6, 0.14, 1.6).box(0, 0.14, 0, 1.0, 0.12, 1.0)
  m.at({ y: 0.24 }, () => lattice(m, 0.42, 0.1, 2.7, 6, 0.022))
  const tiers = [[0.72, 0.88, 12], [1.2, 0.72, 11], [1.66, 0.56, 10], [2.08, 0.4, 8], [2.46, 0.25, 7]]
  tiers.forEach(([y, r, n], t) => {
    m.ink(0x9bac9d, 'rust', { vary: 0.2 })
    const rim = (i) => [Math.cos((i / n) * Math.PI * 2) * r, y - r * 0.34, Math.sin((i / n) * Math.PI * 2) * r]
    for (let i = 0; i < n; i++) m.rod([0, y + 0.2, 0], rim(i), 0.024, 3, { r2: 0.014 }).rod(rim(i), rim(i + 1), 0.013, 3)
    // A copper coil half way, bulbs and white insulators on the rim
    m.ink(0xc07a44, 'paint').at({ y: y + 0.02 }, () => m.lathe([{ y: 0, r: r * 0.5 }, { y: 0.03, r: r * 0.54 }, { y: 0.06, r: r * 0.5 }], 10, { cap: false }))
    for (let i = 0; i < n; i++) {
      const [x, h, z] = rim(i)
      if ((i + t) % 3 === 2) m.ink(0xd8dcd8, 'plain').cyl(x, h - 0.09, z, 0.02, 0.09, 5, { r2: 0.034 })
      else m.ink(BULBS[(i + t * 2) % 5], 'plain', GLOW).lump(x, h - 0.03, z, 0.034, { seg: 5, rings: 2 })
    }
    drift(m, Math.cos(t * 2.2) * r * 0.55, y - r * 0.06, Math.sin(t * 2.2) * r * 0.55, r * 0.55, r * 0.45, 0.05, { nu: 2, nv: 2 })
  })
  // The top: a toroid and a ball of light with a star of rods
  m.ink(0xc4c8c8, 'paint').at({ y: 2.9 }, () => m.lathe([{ y: 0, r: 0.1 }, { y: 0.03, r: 0.2 }, { y: 0.09, r: 0.23 }, { y: 0.15, r: 0.2 }, { y: 0.18, r: 0.08 }], 11))
  m.ink(0x8fdcff, 'plain', GLOW).lump(0, 3.24, 0, 0.12, { seg: 8, rings: 5 })
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2
    m.rod([Math.cos(a) * 0.08, 3.24 + Math.sin(a) * 0.08, 0], [Math.cos(a) * 0.26, 3.24 + Math.sin(a) * 0.26, 0], 0.035, 4, { r2: 0 })
  }
  // Transformers at the foot
  for (const [x, z] of [[-0.66, 0.6], [0.66, 0.6]]) {
    m.ink(0x68767a, 'paint').box(x, 0.14, z, 0.26, 0.34, 0.22)
    m.ink(0x9a5a3a, 'plain').cyl(x, 0.48, z, 0.045, 0.16, 7, { r2: 0.025 })
    m.ink(0x25282b, 'plain').line([[x, 0.64, z], [x * 0.5, 0.52, z * 0.5], [x * 0.2, 0.75, z * 0.2]], 0.016, 3)
  }
  hazard(m, 0, 0.02, 0.8, 1.5, 0.1, 10)
}

export function floodlight(m) {
  m.ink(0xada9a2, 'concrete').box(0, 0, 0, 0.62, 0.16, 0.62, { taper: 0.86 })
  m.at({ y: 0.14 }, () => lattice(m, 0.26, 0.13, 1.76, 5, 0.016))
  m.ink(0x4a4d50, 'paint').cyl(0, 1.88, 0, 0.1, 0.05, 8)
  m.ink(0x5d666a, 'paint').box(0.0, 0.3, 0.16, 0.18, 0.24, 0.09)
  m.ink(0x50ff70, 'plain', GLOW).box(0.03, 0.44, 0.208, 0.03, 0.03, 0.008, { skip: 'z' })
  bagRow(m, 0, 0.38, 3, 1)
  bagRow(m, 0.36, -0.02, 2, 1, Math.PI / 2)
  m.ink(0x25282b, 'plain').line([[0.0, 0.5, 0.18], [-0.12, 0.9, 0.1], [0.05, 1.4, 0.08], [0, 1.88, 0.04]], 0.012, 3)
  drift(m, -0.26, 0, -0.32, 0.4, 0.24, 0.09, { nu: 3, nv: 2 })
}

export function flood_head(m) {
  m.ink(0x4a4d50, 'paint').box(-0.02, 1.92, 0, 0.08, 0.1, 0.08).box(-0.02, 2.0, 0, 0.05, 0.05, 0.62, { skip: '' })
  m.at({ x: 0.02, y: 2.16, z: 0, rz: -0.42 }, () => {
    for (const z of [-0.2, 0.2]) {
      m.ink(0x3a3d41, 'paint').box(0, -0.15, z, 0.12, 0.3, 0.34, { skip: '', taper: 0.94 })
      m.ink(0xfff6dc, 'plain', GLOW)
      for (const dz of [-0.082, 0.082]) for (const y of [-0.075, 0.07]) m.at({ x: 0.062, y, z: z + dz, rz: -Math.PI / 2 }, () => m.lathe([{ y: 0, r: 0.062 }, { y: 0.012, r: 0.05 }], 8))
      m.ink(0x2b2e31, 'paint').box(0.06, 0.15, z, 0.18, 0.014, 0.35, { skip: '' })
    }
  })
}

export function sentry(m) {
  m.ink(0xaaaaa5, 'rust').cyl(0, 0, 0, 0.14, 0.05, 8)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    const [x, z] = [Math.cos(a), Math.sin(a)]
    m.ink(0xd0c41e, 'paint').rod([x * 0.05, 0.7, z * 0.05], [x * 0.36, 0.03, z * 0.36], 0.026, 5)
    m.ink(0x33373b, 'paint').cyl(x * 0.36, 0, z * 0.36, 0.07, 0.035, 7)
  }
  m.ink(0x33373b, 'paint').cyl(0, 0.3, 0, 0.05, 0.52, 7).cyl(0, 0.8, 0, 0.11, 0.05, 9)
  crate(m, 0.02, 0.03, -0.02, 0.2, 0.2, 0.2, { color: 0x7f8a68 })
  m.ink(0xb0221a, 'plain').box(0.02, 0.236, -0.02, 0.21, 0.008, 0.05).box(0.02, 0.236, -0.02, 0.05, 0.01, 0.21)
}

export function sentry_head(m) {
  m.ink(0x3f444a, 'paint').box(-0.04, 0.88, 0, 0.36, 0.2, 0.2, { skip: '', taper: 0.88 })
  m.ink(0xd4e61e, 'paint').box(-0.08, 1.075, 0, 0.22, 0.03, 0.15).box(-0.02, 0.86, 0, 0.3, 0.03, 0.22, { skip: '' })
  m.ink(0x24272b, 'paint')
  for (const z of [-0.06, 0.06]) m.rod([0.12, 1.0, z], [0.66, 1.0, z], 0.022, 6).rod([0.6, 1.0, z], [0.72, 1.0, z], 0.032, 6, { cap: true })
  m.ink(0xff3020, 'plain', GLOW).rod([0.13, 1.06, 0], [0.18, 1.06, 0], 0.03, 7, { cap: true })
  m.ink(0x7f8a68, 'paint').box(-0.06, 0.86, 0.17, 0.22, 0.17, 0.12, { skip: '' })
  m.ink(0x2a2d31, 'paint').rod([-0.16, 1.08, -0.06], [-0.2, 1.36, -0.08], 0.007, 3)
}
