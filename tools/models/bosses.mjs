// What the bosses are made of. Rest pose: facing +X, arms out along Z, chest at y 0.67, head at y 0.85.
import { between, bulk, noise } from '../lib/rot.mjs'

export { singing as wail } from './kinds.mjs'


// ---- The Butcher ----

/** The brute's shoulders over a paunch. */
export function paunch(actor) {
  bulk(actor)
  actor.reshape((p, bone) => {
    if (!/Torso|Abdomen|Hips|Chest/.test(bone) || p[0] < 0.03) return p
    const k = between(p[1], 0.42, 0.55) * between(0.72, p[1], p[1] + 0.12)
    return [p[0] + 0.085 * k, p[1], p[2] * (1 + 0.14 * k)]
  })
}
/** A sack with two holes, tied at the neck. */
export const sackHead = (m) => {
  m.ink(0x9c8258, 'burlap', { vary: 0 }).at({ x: 0.055, y: 0.765, rz: -0.06 }, () => m.lathe([{ y: 0, r: 0.07 }, { y: 0.03, r: 0.062 }, { y: 0.07, r: 0.083 }, { y: 0.13, r: 0.08 }, { y: 0.17, r: 0.052 }, { y: 0.185, r: 0.001 }], 9, { cap: false }))
  m.ink(0x4c1410, 'canvas').at({ x: 0.055, y: 0.79, rz: -0.06 }, () => m.lathe([{ y: 0, r: 0.069 }, { y: 0.014, r: 0.069 }], 9, { cap: false }))
  // Slits that slant down to the middle, and a mouth somebody sewed shut
  m.ink(0x100605, 'plain', { vary: 0 })
  const slit = [[0.139, 0.857, 0.01], [0.134, 0.872, 0.052], [0.131, 0.893, 0.06], [0.14, 0.877, 0.012]]
  m.face([...slit].reverse()).face(slit.map(([x, y, z]) => [x, y, -z]))
  m.ink(0xff7a1c, 'plain', { glow: 255, vary: 0 })
  for (const s of [-1, 1]) m.lump(0.137, 0.871, s * 0.03, 0.0085, { seg: 5, rings: 2 })
  m.ink(0x2a0a08, 'plain', { vary: 0 }).face([[0.147, 0.83, 0.045], [0.153, 0.812, 0.044], [0.158, 0.812, -0.044], [0.15, 0.83, -0.045]])
  m.ink(0xc9b48a, 'plain', { vary: 0 })
  for (const z of [-0.03, -0.01, 0.01, 0.03]) m.rod([0.152, 0.805, z], [0.15, 0.838, z + 0.004], 0.004, 3)
}
/** Where the bib of the apron covers the chest. */
export const isBib = (p) => p[0] > 0.085 && Math.abs(p[2]) < 0.115 && p[1] < 0.735
export const hams = (m) => {
  m.ink(0x2c2018, 'canvas').at({ x: 0.03 }, () => m.lathe([{ y: 0.525, r: 0.142 }, { y: 0.56, r: 0.138 }], 10, { cap: false }))
  for (const [x, z] of [[-0.03, 0.145], [-0.09, -0.1]]) {
    m.ink(0x7d2a22, 'plain', { vary: 0.1 }).lump(x, 0.4, z, 0.05, { seg: 6, rings: 3, squash: 1.35 })
    m.ink(0xd9cdb0, 'plain').rod([x, 0.48, z], [x, 0.545, z], 0.013, 4, { cap: true })
  }
}
/** A hook as long as a forearm on three links of chain. */
export const meatHook = (m) => {
  m.ink(0x6d6860, 'rust', { vary: 0.12 })
  for (const [y, r] of [[0.7, 0.013], [0.655, 0.009], [0.61, 0.013]]) m.rod([0.035, y, 0.4], [0.035, y - 0.042, 0.4], r, 4)
  m.ink(0x9a9a94, 'paint').tube([[0.035, 0.57, 0.4], [0.035, 0.49, 0.4], [0.07, 0.42, 0.4], [0.13, 0.4, 0.4], [0.175, 0.44, 0.4], [0.185, 0.5, 0.4]], [0.016, 0.017, 0.018, 0.016, 0.011, 0.001], 5)
}
export const cleaver = (m) => {
  m.ink(0x4a3322, 'planks').rod([-0.05, 0.735, -0.39], [0.08, 0.735, -0.39], 0.016, 5, { cap: true })
  m.ink(0xa9adab, 'paint', { vary: 0 }).box(0.2, 0.68, -0.39, 0.24, 0.13, 0.012, { skip: '' })
  m.ink(0x5a120d, 'plain', { vary: 0 }).box(0.24, 0.674, -0.39, 0.15, 0.05, 0.016, { skip: '' })
}

// ---- The Snow Colossus: no body at all, only snow and ice on the bones ----

const SNOW = 0xd3dde6
const ball = (m, x, y, z, r, squash = 1) => m.ink(SNOW, 'snow', { vary: 0.05 }).lump(x, y, z, r, { seg: 8, rings: 4, squash, rough: 0.09 })
/** A plate of ice, thick in the middle, facing out along its own +X. */
const plate = (m, at, w, h) => m.ink(0x6fb4d6, 'ice', { glow: 26, vary: 0.12 }).at(at, () => {
  const rim = [[0, -h, 0], [0, -h * 0.35, -w], [0, h * 0.5, -w * 0.8], [0, h, 0], [0, h * 0.5, w * 0.8], [0, -h * 0.35, w]]
  rim.forEach((p, i) => m.face([[0.045, 0, 0], p, rim[(i + 1) % 6]]))
})
const branch = (m, a, b, r = 0.014) => m.ink(0x3f2f22, 'planks', { vary: 0.1 }).rod(a, b, r, 4, { r2: 0.002 })

export const snowTorso = (m) => {
  ball(m, 0.03, 0.67, 0, 0.215, 0.92)
  plate(m, { x: 0.215, y: 0.69, rz: 0.1 }, 0.15, 0.13)
  for (const s of [-1, 1]) {
    plate(m, { x: 0.03, y: 0.86, z: s * 0.17, ry: s * 1.57, rz: 0.75 }, 0.12, 0.13)
    branch(m, [-0.08, 0.8, s * 0.08], [-0.24, 1.08, s * 0.24], 0.022)
    branch(m, [-0.17, 0.955, s * 0.17], [-0.14, 1.12, s * 0.21])
  }
}
export const snowHips = (m) => {
  ball(m, 0.03, 0.46, 0, 0.18, 0.85)
  m.ink(0x2b2622, 'rust').at({ x: 0.03, y: 0.5 }, () => m.lathe([{ y: 0, r: 0.186 }, { y: 0.03, r: 0.188 }], 9, { cap: false }))
}
/** A snowman's head under a dented drum, with coals that burn. */
export const snowHead = (m) => {
  ball(m, 0.1, 0.9, 0, 0.1)
  m.ink(0x6a4030, 'rust').at({ x: 0.09, y: 0.945, rz: -0.12 }, () => {
    m.lathe([{ y: 0, r: 0.1 }, { y: 0.02, r: 0.093 }, { y: 0.14, r: 0.09 }, { y: 0.15, r: 0.075 }], 9)
  })
  for (const s of [-1, 1]) {
    m.ink(0x0f0f12, 'rock', { vary: 0 }).lump(0.18, 0.922, s * 0.036, 0.022, { seg: 5, rings: 2 })
    m.ink(0x7fe8ff, 'plain', { glow: 255, vary: 0 }).lump(0.198, 0.922, s * 0.037, 0.011, { seg: 5, rings: 2 })
  }
  m.ink(0xb85a1e, 'plain').rod([0.18, 0.895, 0], [0.31, 0.875, 0.015], 0.02, 5, { r2: 0.002 })
  m.ink(0x0f0f12, 'rock', { vary: 0 })
  for (const [y, z] of [[0.862, -0.05], [0.848, -0.026], [0.844, 0], [0.848, 0.026], [0.862, 0.05]]) m.lump(0.186 - Math.abs(z) * 0.35, y, z, 0.0125, { seg: 4, rings: 2 })
}
const snowArm = (s) => (m) => ball(m, 0.035, 0.735, s * 0.17, 0.088)
const snowForearm = (s) => (m) => {
  ball(m, 0.035, 0.735, s * 0.3, 0.1)
  plate(m, { x: 0.035, y: 0.8, z: s * 0.3, rz: 1.57 }, 0.09, 0.1)
}
const snowFist = (s) => (m) => {
  ball(m, 0.035, 0.735, s * 0.42, 0.105)
  m.ink(0x8cc8e4, 'ice', { glow: 26 })
  for (const x of [-0.03, 0.035, 0.1]) m.rod([x, 0.735, s * 0.49], [x + 0.005, 0.71, s * 0.6], 0.026, 4, { r2: 0.001 })
}
const snowLeg = (s) => (m) => ball(m, 0.03, 0.33, s * 0.08, 0.1, 1.1)
const snowFoot = (s) => (m) => {
  ball(m, 0.04, 0.13, s * 0.085, 0.108, 1.05)
  ball(m, 0.07, 0.045, s * 0.088, 0.09, 0.55)
}
/** Every bone with what sits on it. */
export const colossus = () => [
  ['Hips', snowHips], ['Chest', snowTorso], ['Head', snowHead],
  ...[1, -1].flatMap((s) => {
    const side = s > 0 ? 'R' : 'L'
    return [[`UpperArm.${side}`, snowArm(s)], [`LowerArm.${side}`, snowForearm(s)], [`Wrist.${side}`, snowFist(s)], [`UpperLeg.${side}`, snowLeg(s)], [`LowerLeg.${side}`, snowFoot(s)]]
  }),
]

// ---- The Choir Queen ----

/** A crown of candles, all of them lit. */
export const candleCrown = (m) => {
  m.ink(0xc79a3c, 'paint').at({ x: 0.03, y: 0.895, rz: 0.08 }, () => m.lathe([{ y: 0, r: 0.07 }, { y: 0.026, r: 0.077 }], 9, { cap: false }))
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const [x, z] = [0.028 + Math.cos(a) * 0.07, Math.sin(a) * 0.07]
    const h = 0.07 + 0.02 * noise([i, 0, 0], 3)
    m.ink(0xe8dfc8, 'plain').rod([x, 0.915, z], [x, 0.915 + h, z], 0.0105, 4)
    m.ink(0xffc060, 'plain', { glow: 255, vary: 0 }).rod([x, 0.913 + h, z], [x, 0.955 + h, z], 0.0115, 4, { r2: 0.001 })
  }
}
export const queenHead = (m, front) => {
  // A veil down to the shoulders, open at the face
  m.ink(0xcfc8d6, 'canvas', { vary: 0 })
  const round = [62, 95, 130, 165, 195, 230, 265, 298].map((d) => d * Math.PI / 180)
  const ring = (y, r, x) => round.map((a) => [x + Math.cos(a) * r, y, Math.sin(a) * r])
  const rows = [ring(0.905, 0.066, 0.03), ring(0.84, 0.077, 0.022), ring(0.765, 0.112, 0.012)]
  for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) m.face([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]].reverse(), i % 2 ? [196, 190, 206] : [168, 160, 184])
  const x = front(0.81, 0) + 0.004
  m.ink(0x12040c, 'plain', { vary: 0 }).face([[x, 0.768, 0], [x, 0.79, -0.018], [x, 0.824, -0.019], [x, 0.838, 0], [x, 0.824, 0.019], [x, 0.79, 0.018]])
}
/** Organ pipes that grow out of her back like a fan. */
export const organPipes = (m) => {
  const high = [0.96, 1.1, 1.21, 1.28, 1.21, 1.1, 0.96]
  high.forEach((y, i) => {
    const z = (i - 3) * 0.032
    m.ink(i % 2 ? 0xb98a34 : 0xd0a349, 'paint', { vary: 0.05 }).rod([-0.075, 0.6, z], [-0.13, y, z * 3.1], 0.021, 5, { r2: 0.026 })
    m.ink(0x140d08, 'plain', { vary: 0 }).rod([-0.13, y, z * 3.1], [-0.1305, y + 0.004, z * 3.13], 0.026, 5, { r2: 0.001 })
  })
  m.ink(0x4a2a63, 'canvas', { vary: 0.03 }).at({ x: 0.03, s: [0.92, 1, 1.05] }, () => m.lathe([{ y: 0.6, r: 0.15 }, { y: 0.68, r: 0.132 }, { y: 0.752, r: 0.075 }], 9, { cap: false }))
  m.ink(0xc79a3c, 'paint').at({ x: 0.03, s: [0.92, 1, 1.05] }, () => m.lathe([{ y: 0.588, r: 0.154 }, { y: 0.605, r: 0.154 }], 9, { cap: false }))
}

// ---- The dead team ----

/** Straps with brass bells, and the traces they tore off. */
export const harness = (m) => {
  const strap = (x, y, ry, rz, lean) => m.ink(0x9c1a14, 'canvas', { vary: 0.04 }).at({ x, y, rz: Math.PI / 2 + lean, s: [ry, 1, rz] }, () => m.lathe([{ y: -0.02, r: 1 }, { y: 0.02, r: 1 }], 10, { cap: false }))
  strap(0.2, 0.555, 0.19, 0.158, 0.12)
  strap(-0.03, 0.565, 0.172, 0.168, 0)
  m.ink(0x9c1a14, 'canvas').rod([0.2, 0.74, 0], [-0.24, 0.735, 0], 0.022, 4)
  m.ink(0xe0ab3f, 'paint', { vary: 0.05 })
  for (const s of [-1, 1]) for (const [x, y, z] of [[0.205, 0.665, 0.13], [0.2, 0.565, 0.162], [0.19, 0.46, 0.137], [-0.03, 0.62, 0.166], [-0.03, 0.51, 0.166]]) m.lump(x, y, s * z, 0.024, { seg: 5, rings: 3 })
  for (const s of [-1, 1]) m.ink(0x54231a, 'canvas').line([[-0.03, 0.56, s * 0.168], [-0.32, 0.5, s * 0.15], [-0.5, 0.34, s * 0.12]], 0.009, 3)
}
export const collarBells = (m) => {
  m.ink(0x9c1a14, 'canvas').at({ x: 0.385, y: 0.66, rz: -0.85 }, () => m.lathe([{ y: 0, r: 0.098 }, { y: 0.045, r: 0.09 }], 8, { cap: false }))
  m.ink(0xe0ab3f, 'paint').lump(0.475, 0.62, 0, 0.032, { seg: 6, rings: 3 })
}
