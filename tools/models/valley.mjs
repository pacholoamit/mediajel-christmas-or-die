// What stands about in the valley, and what falls from the sky.
import { barrel, container, crate, drift, tyre } from './parts.mjs'

const GLOW = { glow: 255, vary: 0 }

/** Drooping skirts of needles round a trunk, each with a ragged rim and snow on its shoulders. */
function pine(m, { height, width, tiers, lean = 0, color, bare = 0.3 }) {
  m.ink(0x96877a, 'planks').at({ rz: lean }, () => {
    m.lathe([{ y: 0, r: 0.09 }, { y: height * 0.9, r: 0.02 }], 6, { cap: false })
    for (let t = 0; t < tiers; t++) {
      const k = t / tiers
      const y = bare + (height - bare) * k * 0.86
      const r = width * (1 - k * 0.8) * (0.9 + m.rand() * 0.2)
      const tall = ((height - bare) / tiers) * 1.75
      m.ink(color, 'needles', { vary: 0.16 })
      skirt(m, y, r, tall, 9, m.rand() * 6)
      m.ink(0xeef3f8, 'snow', { vary: 0.03 })
      skirt(m, y + tall * 0.27, r * 0.7, tall * 0.8, 7, m.rand() * 6, 0.5)
    }
  })
}

/** One tier: a cone whose rim goes in and out and up and down. */
function skirt(m, y, r, tall, n, phase, rough = 1) {
  const color = m.shade()
  const first = m.verts
  m.vertex([0, y + tall, 0], [0, 1, 0], color)
  for (let i = 0; i < n * 2; i++) {
    const a = phase + (i / (n * 2)) * Math.PI * 2
    const out = i % 2 ? 1 : 1 - 0.32 * rough
    const rr = r * out * (1 + (m.rand() - 0.5) * 0.24 * rough)
    m.vertex([Math.cos(a) * rr, y - (i % 2) * tall * 0.13 * rough + (m.rand() - 0.5) * 0.05, Math.sin(a) * rr], [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8], color)
  }
  m.turnNormals(first)
  for (let i = 0; i < n * 2; i++) m.idx.push(first, first + 1 + ((i + 1) % (n * 2)), first + 1 + i)
}

export const pine_a = (m) => {
  pine(m, { height: 3.1, width: 0.86, tiers: 5, color: 0x758478 })
  drift(m, 0.1, 0, 0.1, 0.9, 0.8, 0.12)
}

export const pine_b = (m) => {
  pine(m, { height: 2.3, width: 0.62, tiers: 4, lean: 0.07, color: 0x848b78, bare: 0.5 })
  m.ink(0x96877a, 'planks').rod([0, 0.34, 0], [0.28, 0.46, 0.1], 0.02, 4, { r2: 0.004 }).rod([0, 0.28, 0], [-0.2, 0.42, -0.16], 0.02, 4, { r2: 0.004 })
  drift(m, -0.05, 0, 0.05, 0.7, 0.6, 0.1)
}

export function rock(m) {
  m.ink(0xb0b0b4, 'rock', { vary: 0.08 })
  for (const [x, z, r, squash, long] of [[-0.05, 0, 0.5, 0.95, 1.15], [0.38, 0.22, 0.3, 0.8, 1], [-0.42, 0.26, 0.24, 0.7, 1.2]]) {
    m.lump(x, -0.04, z, r, { squash, long, rough: 0.17, half: true, seg: 9, rings: 4 })
  }
  m.ink(0xf2f6fa, 'snow').lump(-0.08, 0.32, -0.03, 0.31, { squash: 0.62, rough: 0.12, half: true, seg: 8, rings: 2, long: 1.15 })
  m.lump(0.38, 0.12, 0.2, 0.2, { squash: 0.65, rough: 0.12, half: true, seg: 7, rings: 2 })
}

/** A burnt-out car, on its rims, under snow. */
export function wreck(m) {
  const side = [[-0.86, 0.14], [0.84, 0.14], [0.88, 0.34], [0.8, 0.43], [0.34, 0.48], [0.1, 0.72], [-0.46, 0.73], [-0.68, 0.5], [-0.88, 0.46]]
  m.ink(0xc4a294, 'rust').at({ z: -0.35 }, () => m.extrude(side.slice(0, 5).concat([[-0.68, 0.48], [-0.88, 0.46]]), 0.7, { back: true }))
  // Cabin posts and roof, open where the glass was
  m.ink(0xb6988d, 'rust')
  for (const z of [-0.31, 0.31]) m.rod([0.36, 0.46, z], [0.1, 0.72, z * 0.9], 0.022, 4).rod([-0.18, 0.47, z], [-0.18, 0.72, z * 0.9], 0.022, 4).rod([-0.7, 0.47, z], [-0.46, 0.73, z * 0.9], 0.024, 4)
  m.box(-0.18, 0.71, 0, 0.6, 0.035, 0.6, { skip: '' })
  m.ink(0x1c1a19, 'plain').box(-0.17, 0.4, 0, 0.92, 0.085, 0.58)
  m.ink(0x847f7e, 'rust').box(0.02, 0.44, 0.14, 0.14, 0.17, 0.2).box(0.02, 0.44, -0.14, 0.14, 0.17, 0.2)
  // Bonnet sprung open, bumper hanging
  m.ink(0xc09e92, 'rust').at({ x: 0.36, y: 0.48, rz: 0.55 }, () => m.box(0.2, 0, 0, 0.42, 0.02, 0.62, { skip: '' }))
  m.ink(0x78787a, 'rust').box(0.56, 0.4, 0, 0.3, 0.07, 0.42)
  m.ink(0xaaa6a2, 'rust').at({ x: 0.92, y: 0.14, rx: 0.22 }, () => m.box(0, 0, 0, 0.05, 0.08, 0.68, { skip: '' }))
  for (const [x, z] of [[0.54, 0.36], [-0.56, 0.36], [0.54, -0.36], [-0.56, -0.36]]) tyre(m, x, 0.14, z - (z > 0 ? 0.02 : -0.06), { r: 0.15, w: 0.09, place: { rx: Math.PI / 2 } })
  drift(m, -0.18, 0.742, 0, 0.56, 0.54, 0.07)
  drift(m, -0.76, 0.46, 0, 0.2, 0.56, 0.05, { nu: 2 })
  drift(m, -0.2, 0, 0.52, 1.3, 0.26, 0.1, { nu: 5, nv: 2 })
}

/** A lone container, one door torn open, tyres and rubbish at its mouth. */
export function valleyContainer(m) {
  container(m, { len: 1.8, w: 0.76, h: 0.8, color: 0xb87866, doors: false })
  m.ink(0x191715, 'plain').box(0.86, 0.05, 0, 0.012, 0.7, 0.66, { skip: 'yx' })
  m.ink(0x8d5444, 'corrugated').at({ x: 0.9, z: 0.36, ry: 0.5 }, () => m.box(0.17, 0.05, 0, 0.36, 0.7, 0.03, { skip: '' }))
  m.at({ x: 0.9, z: -0.36, ry: -1.9 }, () => m.at({ rz: 0.08 }, () => m.box(-0.18, 0.02, 0, 0.36, 0.7, 0.03, { skip: '' })))
  tyre(m, 1.0, 0, 0.0, { place: { rz: 0.1 } })
  m.ink(0x4a1410, 'plain').at({ x: -0.3, y: 0.2, z: 0.381 }, () => m.face([[-0.2, 0, 0], [0.12, -0.02, 0], [0.16, 0.2, 0], [0.02, 0.36, 0], [-0.05, 0.18, 0], [-0.16, 0.3, 0]]))
  drift(m, -0.15, 0.8, 0, 1.4, 0.68, 0.1, { nu: 5 })
  drift(m, -0.2, 0, 0.48, 1.4, 0.3, 0.14, { nu: 5, nv: 2 })
}

/** Supplies: a strapped crate with a red ribbon of tape and a small beacon. */
export function supplies(m) {
  crate(m, 0, 0, 0, 0.56, 0.36, 0.42, { color: 0xc0a276 })
  m.ink(0xb0221a, 'plain').box(0, 0, 0, 0.07, 0.374, 0.438).box(0, 0.36, 0, 0.58, 0.016, 0.07)
  m.at({ x: 0, y: 0.374 }, () => { for (const s of [-1, 1]) m.at({ rz: s * 0.6, ry: 0.5 }, () => m.box(s * 0.06, 0, 0, 0.12, 0.02, 0.06, { skip: '' })) })
  m.ink(0x3c4044, 'paint').cyl(0.2, 0.37, -0.12, 0.03, 0.06, 6)
  m.ink(0xffb030, 'plain', GLOW).lump(0.2, 0.45, -0.12, 0.035, { seg: 6, rings: 3 })
  crate(m, 0.32, 0, 0.32, 0.22, 0.17, 0.2, { ry: 0.6, color: 0x8a9480 })
  drift(m, -0.14, 0.37, -0.08, 0.24, 0.22, 0.05, { nu: 2, nv: 2 })
}

/** A telegraph pole with its cross-arms and ends of wire. */
export function pole(m) {
  m.ink(0xa19184, 'planks').at({ rz: 0.03 }, () => {
    m.lathe([{ y: 0, r: 0.06 }, { y: 2.7, r: 0.042 }], 7)
    for (const y of [2.2, 2.48]) {
      m.box(0, y, 0, 0.06, 0.06, 0.94, { skip: '' })
      m.ink(0x9fb8b0, 'plain')
      for (const z of [-0.4, -0.2, 0.2, 0.4]) m.cyl(0, y + 0.06, z, 0.026, 0.08, 6, { r2: 0.014 })
      m.ink(0xa19184, 'planks')
    }
    m.ink(0x22252a, 'plain').line([[0, 2.33, 0.4], [0.05, 1.7, 0.46], [0.16, 0.9, 0.42], [0.2, 0.5, 0.3]], 0.01, 3).line([[0, 2.6, -0.4], [-0.3, 2.42, -0.5], [-0.5, 2.05, -0.52]], 0.01, 3)
    m.ink(0x68707a, 'paint').cyl(0.12, 1.62, 0, 0.1, 0.3, 8)
    m.ink(0xffd9a0, 'plain', GLOW).box(0.16, 1.5, 0.0, 0.1, 0.03, 0.1, { skip: '' })
  })
  drift(m, 0, 2.54, 0, 0.1, 0.8, 0.035, { nu: 2, nv: 4 })
  drift(m, 0, 0, 0, 0.44, 0.4, 0.1)
}

export function fire_barrel(m) {
  barrel(m, 0, 0, 0, 0x8a5a44, { r: 0.15, h: 0.42, seg: 10 })
  m.ink(0xff8a28, 'plain', GLOW)
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257
    m.rod([Math.cos(a) * 0.13, 0.1, Math.sin(a) * 0.13], [Math.cos(a) * 0.154, 0.16, Math.sin(a) * 0.154], 0.02, 4, { cap: true })
    m.rod([Math.cos(a) * 0.07, 0.4, Math.sin(a) * 0.07], [Math.cos(a) * 0.03, 0.62 + (i % 3) * 0.06, Math.sin(a) * 0.03], 0.055, 4, { r2: 0 })
  }
  m.ink(0x696360, 'planks').rod([-0.05, 0.3, 0.02], [0.17, 0.56, 0.08], 0.022, 4).rod([0.05, 0.3, 0.0], [-0.14, 0.53, -0.1], 0.02, 4)
}

/** The corner of a brick house with a window hole, fallen floor and rubble. */
export function ruin(m) {
  m.ink(0xcfa99d, 'brick', { vary: 0.05 })
  const wallOf = (outline) => m.extrude(outline, 0.14, { back: true })
  m.at({ x: -0.75, z: -0.75 }, () => {
    wallOf([[0, 0], [1.5, 0], [1.5, 0.22], [1.3, 0.3], [1.22, 0.62], [1.0, 0.62], [1.0, 0.36], [0.62, 0.36], [0.62, 1.0], [0.42, 1.32], [0.2, 1.24], [0, 1.45]])
  })
  m.at({ x: -0.61, z: -0.75, ry: Math.PI / 2 }, () => wallOf([[0, 0], [1.3, 0], [1.3, 0.18], [1.05, 0.5], [0.84, 0.46], [0.6, 0.9], [0.36, 0.95], [0.2, 1.3], [0, 1.45]]))
  m.ink(0xa1917e, 'planks')
  m.rod([-0.6, 0.9, -0.4], [0.5, 0.05, 0.2], 0.045, 4).rod([-0.55, 0.78, -0.1], [0.2, 0.05, 0.6], 0.04, 4).rod([-0.62, 0.86, 0.1], [-0.1, 0.02, 0.72], 0.035, 4)
  m.ink(0xcaa99d, 'brick', { vary: 0.2 })
  for (let i = 0; i < 12; i++) m.at({ x: -0.4 + m.rand() * 1.1, y: 0, z: -0.45 + m.rand() * 1.1, ry: m.rand() * 3, rz: m.rand() * 0.5 }, () => m.box(0, 0, 0, 0.17, 0.09, 0.1))
  m.ink(0xb8b4ad, 'concrete').lump(-0.2, -0.05, -0.1, 0.45, { squash: 0.42, rough: 0.2, half: true, seg: 8, rings: 2 })
  drift(m, 0.0, 0.0, -0.45, 1.1, 0.4, 0.2, { nu: 5 })
  drift(m, 0.9 - 0.75, 0.37, -0.68, 0.34, 0.13, 0.04, { nu: 2, nv: 2 })
  drift(m, -0.5, 0, 0.25, 0.4, 0.8, 0.16)
}

/** A bomb wrapped as a present: riveted box, steel straps, bow of sheet metal, fins on top. */
export function gift_bomb(m) {
  m.ink(0xb0221a, 'paint').box(0, 0, 0, 0.56, 0.5, 0.56, { skip: '', split: 0.3 })
  m.ink(0xd8c890, 'paint')
  for (const [w, d] of [[0.1, 0.59], [0.59, 0.1]]) m.box(0, -0.012, 0, w, 0.526, d, { skip: '' })
  for (let i = 0; i < 4; i++) m.at({ y: 0.5, ry: (i * Math.PI) / 2 + 0.78 }, () => m.at({ rz: 0.7 }, () => m.box(0.14, 0, 0, 0.26, 0.02, 0.12, { skip: '' })))
  m.ink(0x3c4044, 'paint').cyl(0, 0.5, 0, 0.09, 0.22, 7)
  for (let i = 0; i < 4; i++) m.at({ y: 0.62, ry: (i * Math.PI) / 2 }, () => m.box(0.14, 0, 0, 0.2, 0.2, 0.016, { skip: '' }))
  m.ink(0xffe060, 'plain', GLOW).lump(0, -0.03, 0, 0.07, { seg: 7, rings: 4 })
  m.ink(0xff4030, 'plain', GLOW).box(0.2, 0.36, 0.285, 0.08, 0.04, 0.012, { skip: '' })
}

/** A mortar round, nose along +X. */
export function shell(m) {
  m.at({ x: -0.2, y: 0.1, rz: -Math.PI / 2 }, () => {
    m.ink(0x5b6350, 'paint').lathe([{ y: 0.12, r: 0.03 }, { y: 0.2, r: 0.075 }, { y: 0.32, r: 0.075 }, { y: 0.42, r: 0.02 }], 8, { base: true })
    m.ink(0xb8301e, 'paint').lathe([{ y: 0.27, r: 0.078 }, { y: 0.3, r: 0.078 }], 8, { cap: false })
    m.ink(0x3a3e40, 'paint').lathe([{ y: 0, r: 0.022 }, { y: 0.13, r: 0.028 }], 6)
    for (let i = 0; i < 4; i++) m.at({ ry: (i * Math.PI) / 2 }, () => m.box(0.045, 0, 0, 0.07, 0.09, 0.01, { skip: '' }))
  })
  m.ink(0xffb050, 'plain', GLOW).lump(-0.21, 0.1, 0, 0.035, { seg: 6, rings: 3 })
}

/** The sleigh as a gunship: armoured hull on steel runners, two engines, racks of presents, a red lamp in front. */
export function sleigh(m) {
  const hull = [[-1.0, 0.3], [0.7, 0.3], [1.05, 0.55], [1.12, 0.95], [0.98, 0.95], [0.72, 0.68], [-0.35, 0.68], [-0.5, 1.12], [-1.08, 1.18]]
  m.ink(0x9c2219, 'paint').at({ z: -0.42 }, () => m.extrude(hull, 0.84, { back: true }))
  m.ink(0xc8a44a, 'paint')
  for (const z of [-0.44, 0.44]) m.line([[-1.08, 1.18, z], [-0.5, 1.12, z], [-0.35, 0.69, z], [0.72, 0.69, z], [0.98, 0.96, z]], 0.028, 4)
  m.ink(0xb8b6b2, 'rust')
  for (const z of [-0.44, 0.44]) {
    m.line([[-1.2, 0.06, z], [0.9, 0.06, z], [1.24, 0.24, z], [1.36, 0.5, z], [1.26, 0.72, z]], 0.035, 5)
    for (const x of [-0.8, 0, 0.6]) m.rod([x, 0.06, z], [x, 0.34, z * 0.9], 0.026, 4)
  }
  for (const z of [-0.62, 0.62]) {
    m.ink(0x55595d, 'paint').rod([-0.95, 0.72, z], [-0.1, 0.72, z], 0.17, 9, { r2: 0.14 })
    m.ink(0xff9a40, 'plain', GLOW).rod([-0.95, 0.72, z], [-0.96, 0.72, z], 0.13, 8, { cap: true })
    m.ink(0x2c3034, 'paint').rod([-0.12, 0.72, z], [0.02, 0.72, z], 0.15, 9, { r2: 0.05, cap: true })
  }
  for (const [x, z, s, c] of [[-0.12, -0.17, 0.3, 0x5a7a5e], [-0.14, 0.18, 0.26, 0xb8a06a], [0.24, 0.02, 0.32, 0x46647a], [0.5, 0.2, 0.2, 0xa8a49a]]) {
    m.ink(c, 'paint').box(x, 0.69, z, s, s * 0.9, s)
    m.ink(0xb0221a, 'plain').box(x, 0.69, z, s * 0.18, s * 0.9 + 0.01, s + 0.012).box(x, 0.69, z, s + 0.012, s * 0.9 + 0.01, s * 0.18)
  }
  m.ink(0x7a6a4e, 'burlap').lump(-0.72, 1.16, 0, 0.32, { squash: 0.9, rough: 0.08, seg: 8, rings: 5 })
  m.ink(0x2c3034, 'paint').rod([0.95, 0.86, 0], [1.5, 0.84, 0], 0.03, 5, { cap: true })
  m.ink(0xff2a1a, 'plain', GLOW).lump(1.18, 1.02, 0, 0.09, { seg: 7, rings: 4 })
  m.ink(0xfff0d0, 'plain', GLOW)
  for (const z of [-0.3, 0.3]) m.lump(1.1, 0.72, z, 0.055, { seg: 6, rings: 3 })
}

