// What makes the special dead easy to tell apart: shapes pushed out of the plain bodies, and what they wear and carry.
// Rest pose: facing +X, arms out along Z, chest at y 0.67, head at y 0.85.
import { sub } from '../lib/geo.mjs'
import { HANDS, between, noise } from '../lib/rot.mjs'

const TRUNK = /Chest|Torso|Abdomen|Hips/

// ---- Bloater ----

const BELLY = [0.035, 0.6, 0]
/** Everything from the hips to the collar swells into one ball. */
export function bloat(actor) {
  actor.puff((bone) => (TRUNK.test(bone) ? 0.03 : bone === 'Head' ? 0.012 : HANDS.test(bone) ? 0.008 : 0.02))
  actor.reshape((p, bone) => {
    if (bone === 'Head') return [p[0] + 0.03, p[1] - 0.004, p[2] * 1.08]
    if (!TRUNK.test(bone)) return p
    const d = sub(p, BELLY)
    const l = Math.hypot(...d) || 1
    const wide = (d[0] > 0 ? 0.225 : 0.15) * (0.94 + 0.12 * noise(p, 2))
    return BELLY.map((c, k) => c + (d[k] / l) * Math.max(l, wide * (k === 1 ? 0.92 : 1)))
  })
}
export const isBelly = (p) => p[0] > 0.1 && Math.abs(p[2]) < 0.15 && p[1] < 0.74

/** Boils that are about to go. */
export const boils = (m, front) => {
  for (const [y, z, r] of [[0.66, 0.05, 0.03], [0.61, -0.075, 0.036], [0.54, 0.025, 0.027], [0.69, -0.03, 0.022], [0.56, 0.11, 0.024], [0.5, -0.05, 0.022]]) {
    m.ink(0xc9d24a, 'plain', { glow: 105, vary: 0.12 }).lump(front(y, z) - 0.004, y, z, r, { seg: 5, rings: 3 })
  }
}

// ---- Spitter ----

const STRETCH = [0.055, 0.085]
/** Thin as a rake, with a neck that is far too long and a jaw that hangs open. */
export function stretchNeck(actor) {
  actor.puff((bone) => (bone === 'Head' || HANDS.test(bone) ? 0 : -0.009))
  actor.reshape(([x, y, z], bone) => {
    if (bone === 'Head') {
      const jaw = between(x, 0.045, 0.07) * between(0.828, y, y + 0.014)
      return [x + STRETCH[0] + jaw * 0.012, y + STRETCH[1] - jaw * 0.03, z * 0.94]
    }
    if (bone !== 'Neck') return [x, y, z]
    const k = between(y, 0.73, 0.79)
    return [x + STRETCH[0] * k, y + STRETCH[1] * k, z * (1 - 0.25 * k)]
  })
}
const ICE = 0x8fe6ff
export const throat = (m) => {
  m.ink(ICE, 'plain', { glow: 150, vary: 0 }).lump(0.108, 0.795, 0, 0.036, { seg: 6, rings: 3, squash: 1.35 })
}
export const spitterHead = (m, front) => {
  const x = front(0.9, 0) + 0.004
  m.ink(ICE, 'plain', { glow: 200, vary: 0 }).face([[x, 0.878, 0.022], [x, 0.878, -0.022], [x, 0.908, -0.026], [x, 0.908, 0.026]])
  for (const z of [-0.026, 0.026]) m.face([[x + 0.002, 0.938, z + 0.01], [x + 0.002, 0.938, z - 0.01], [x, 0.951, z - 0.01], [x, 0.951, z + 0.01]])
  m.ink(0xcfeef8, 'ice', { glow: 40 })
  for (const [z, len] of [[-0.02, 0.05], [0, 0.085], [0.022, 0.06]]) m.rod([x - 0.004, 0.872, z], [x + 0.008, 0.872 - len, z], 0.008, 3, { r2: 0 })
}
/** Bile that ran down and froze stands off the back. */
export const icicles = (m) => {
  m.ink(0xbfe6f4, 'ice', { glow: 30, vary: 0.1 })
  for (const [y, z, len, up] of [[0.75, 0.03, 0.17, 0.08], [0.72, -0.045, 0.2, 0.05], [0.67, 0.05, 0.17, 0.0], [0.64, -0.02, 0.19, -0.02], [0.59, 0.035, 0.13, -0.03]]) {
    m.rod([-0.01, y, z], [-0.02 - len, y + up, z * 1.9], 0.022, 4, { r2: 0 })
  }
}

// ---- Caroler ----

export const singing = (actor) => actor.reshape(([x, y, z], bone) => {
  if (bone !== 'Head') return [x, y, z]
  const jaw = between(x, 0.04, 0.07) * between(0.828, y, y + 0.012)
  return [x, y - jaw * 0.03, z * (1 - jaw * 0.2)]
})
export const singerHead = (m, front) => {
  m.ink(0x17100f, 'canvas', { vary: 0 }).at({ x: 0.018, y: 0.876, rz: 0.1 }, () => {
    m.lathe([{ y: -0.004, r: 0.105 }, { y: 0.006, r: 0.108 }], 9, { cap: false })
    m.lathe([{ y: 0.006, r: 0.107 }, { y: 0.007, r: 0.066 }, { y: 0.15, r: 0.074 }], 9)
  })
  m.ink(0x9a1c14, 'canvas', { vary: 0 }).at({ x: 0.018, y: 0.876, rz: 0.1 }, () => m.lathe([{ y: 0.01, r: 0.071 }, { y: 0.04, r: 0.072 }], 9, { cap: false }))
  const x = front(0.81, 0) + 0.004
  m.ink(0x120404, 'plain', { vary: 0 }).face([[x, 0.782, 0], [x, 0.795, -0.016], [x, 0.822, -0.017], [x, 0.834, 0], [x, 0.822, 0.017], [x, 0.795, 0.016]])
}
/** A cape to the elbows with a white ruff on top. */
export const cape = (color) => (m) => {
  m.ink(color, 'canvas', { cloth: 0, vary: 0.04 }).at({ x: 0.03, s: [0.92, 1, 1] }, () => m.lathe([{ y: 0.6, r: 0.18 }, { y: 0.7, r: 0.145 }, { y: 0.765, r: 0.07 }], 9, { cap: false }))
  m.ink(0xd8d0bc, 'canvas').at({ x: 0.04, y: 0.755, rz: -0.12 }, () => m.lathe([{ y: 0, r: 0.1 }, { y: 0.02, r: 0.112 }, { y: 0.034, r: 0.06 }], 10, { cap: false }))
}
/** A brass hand bell in the fist. */
export const bell = (m) => {
  m.ink(0x4a3020, 'planks').rod([0.035, 0.735, 0.38], [0.035, 0.66, 0.385], 0.01, 4)
  m.ink(0xd8a53a, 'paint').at({ x: 0.035, y: 0.6, z: 0.388 }, () => m.lathe([{ y: 0, r: 0.052 }, { y: 0.018, r: 0.038 }, { y: 0.055, r: 0.026 }, { y: 0.066, r: 0.004 }], 7, { cap: false }))
}

// ---- Riot Santa ----

/** Drawn round its handle, facing +X. */
export const shield = (m) => {
  const steps = [[-0.052, -0.215], [0, -0.095], [0, 0.095], [-0.052, 0.215]]
  const [lo, hi] = [-0.34, 0.34]
  const band = (a, b, y0, y1, dx) => [[a[0] + dx, y0, a[1]], [a[0] + dx, y1, a[1]], [b[0] + dx, y1, b[1]], [b[0] + dx, y0, b[1]]]
  for (let i = 0; i < 3; i++) {
    const [a, b] = [steps[i], steps[i + 1]]
    m.ink(0x323a42, 'paint', { vary: 0.05 }).face(band(a, b, lo, hi, 0.012).reverse())
    m.ink(0x1b1e22, 'paint', { vary: 0 }).face(band(a, b, lo, hi, 0))
  }
  // A look-out, and stripes like a candy cane
  m.ink(0x9fc2cf, 'ice', { vary: 0, glow: 25 }).face([[0.016, 0.18, 0.08], [0.016, 0.18, -0.08], [0.016, 0.27, -0.08], [0.016, 0.27, 0.08]])
  for (let i = 0; i < 6; i++) {
    const z = 0.09 - i * 0.032
    m.ink(i % 2 ? 0xd9d2c4 : 0xb01c16, 'paint', { vary: 0 }).face([[0.016, -0.06, z], [0.016, -0.06, z - 0.032], [0.016, 0.04, z - 0.062], [0.016, 0.04, z - 0.03]])
  }
  // Blood that ran down
  m.ink(0x4c0f0b, 'plain', { vary: 0 })
  for (const [z, y0, y1, w] of [[0.05, -0.1, -0.26, 0.014], [-0.035, -0.08, -0.33, 0.018], [-0.07, -0.12, -0.21, 0.011]]) m.face([[0.017, y0, z + w], [0.017, y1, z], [0.017, y0, z - w]])
}
export const beard = (m) => {
  m.ink(0xcfc7b8, 'canvas', { vary: 0.08 }).lump(0.078, 0.79, 0, 0.046, { seg: 7, rings: 3, squash: 1.35, rough: 0.1 })
  m.ink(0x5a120d, 'plain').lump(0.107, 0.815, 0.004, 0.017, { seg: 5, rings: 2 })
}
/** A cane as long as an arm, held like a club. */
export const cane = (m) => {
  for (let i = 0; i < 6; i++) m.ink(i % 2 ? 0xe4ddd0 : 0xb81d17, 'paint', { vary: 0 }).rod([-0.06 + i * 0.066, 0.735, 0.385], [0.006 + i * 0.066, 0.735, 0.385], 0.017, 5, { cap: i === 0 })
  m.ink(0xb81d17, 'paint', { vary: 0 }).line([[0.336, 0.735, 0.385], [0.375, 0.735, 0.4], [0.385, 0.735, 0.44], [0.36, 0.735, 0.47]], 0.017, 5)
}
export const santaBelt = (m) => {
  m.ink(0x14110f, 'canvas').at({ x: 0.03 }, () => m.lathe([{ y: 0.5, r: 0.112 }, { y: 0.54, r: 0.11 }], 9, { cap: false }))
  m.ink(0xc89a3a, 'paint').box(0.142, 0.495, 0, 0.012, 0.05, 0.055, { skip: 'x' })
}

// ---- Tunneler ----

/** Bent double, with forearms and hands made for digging. */
export function dig(actor) {
  actor.puff((bone) => (/LowerArm/.test(bone) ? 0.026 : /UpperArm|Shoulder|Chest/.test(bone) ? 0.018 : HANDS.test(bone) ? 0.012 : bone === 'Head' ? 0 : 0.006))
  actor.reshape((p, bone) => (HANDS.test(bone) ? [0.035 + (p[0] - 0.035) * 1.7, 0.733 + (p[1] - 0.733) * 1.3, p[2] + Math.sign(p[2]) * (Math.abs(p[2]) - 0.3) * 0.25] : p))
}
export const diggers = (side) => (m) => {
  m.ink(0xb9ab8d, 'planks', { vary: 0.14 })
  for (const [x, dx] of [[-0.012, -0.02], [0.035, 0], [0.082, 0.02]]) m.tube([[x, 0.735, side * 0.4], [x + dx * 0.6, 0.735, side * 0.48], [x + dx, 0.68, side * 0.555]], [0.016, 0.013, 0.001], 4)
}
export const minerHelmet = (m) => {
  m.ink(0xb98a24, 'paint').at({ x: 0.03, y: 0.862, rz: -0.12 }, () => {
    m.lathe([{ y: 0, r: 0.088 }, { y: 0.006, r: 0.07 }, { y: 0.04, r: 0.062 }, { y: 0.066, r: 0.03 }, { y: 0.07, r: 0.001 }], 9, { cap: false })
  })
  m.ink(0x2a2724, 'paint').rod([0.085, 0.892, 0], [0.108, 0.89, 0], 0.024, 7)
  m.ink(0xffd08a, 'plain', { glow: 255, vary: 0 }).rod([0.104, 0.89, 0], [0.112, 0.8895, 0], 0.021, 7, { cap: true })
}
/** Earth and roots carried up on the back. */
export const clods = (m) => {
  for (const [x, y, z, r] of [[-0.03, 0.73, 0.03, 0.05], [-0.045, 0.67, -0.04, 0.056], [-0.035, 0.61, 0.035, 0.045]]) m.ink(0x35281e, 'rock', { vary: 0.2 }).lump(x, y, z, r, { seg: 6, rings: 3, rough: 0.25 })
  m.ink(0x5d4a36, 'planks').line([[-0.05, 0.7, 0], [-0.11, 0.74, 0.05], [-0.13, 0.7, 0.09]], 0.007, 3).line([[-0.06, 0.64, 0.01], [-0.13, 0.62, -0.05]], 0.007, 3)
}

// ---- Grave elf ----

/** A big head on a small body. */
export const elfin = (actor) => actor.reshape((p, bone) => (bone === 'Head' ? [0.045 + (p[0] - 0.045) * 1.28, 0.775 + (p[1] - 0.775) * 1.22, p[2] * 1.28] : p))
export const elfHead = (m) => {
  m.ink(0x8f9c72, 'plain')
  for (const s of [-1, 1]) m.rod([0.04, 0.862, s * 0.06], [0.0, 0.915, s * 0.19], 0.026, 4, { r2: 0.001 })
  m.ink(0x276b34, 'canvas', { vary: 0.05 }).tube([[0.035, 0.892, 0], [0.028, 0.94, 0], [0.0, 1.02, 0.008], [-0.06, 1.09, 0.02], [-0.135, 1.1, 0.035]], [0.082, 0.074, 0.05, 0.03, 0.008], 7)
  m.ink(0xb0241c, 'canvas').at({ x: 0.036, y: 0.882, rz: 0.1 }, () => m.lathe([{ y: 0, r: 0.087 }, { y: 0.026, r: 0.085 }], 8, { cap: false }))
  m.ink(0xd8a53a, 'paint').lump(-0.147, 1.09, 0.038, 0.022, { seg: 5, rings: 2 })
}
/** A lantern of cold green light, hanging from the left hand. */
export const lantern = (m) => {
  const at = { x: 0.035, y: 0.56, z: -0.385 }
  m.ink(0x2a2a26, 'rust').at(at, () => {
    m.lathe([{ y: 0, r: 0.056 }, { y: 0.014, r: 0.052 }], 6, { cap: true })
    m.lathe([{ y: 0.112, r: 0.06 }, { y: 0.15, r: 0.012 }], 6)
    m.rod([0, 0.15, 0], [0, 0.18, 0], 0.006, 3)
  })
  m.ink(0x7dff6a, 'plain', { glow: 255, vary: 0 }).at(at, () => m.lathe([{ y: 0.014, r: 0.04 }, { y: 0.06, r: 0.046 }, { y: 0.112, r: 0.036 }], 6, { cap: false }))
}
export const shovel = (m) => {
  m.ink(0x6a5236, 'planks').rod([-0.05, 0.46, 0.09], [-0.075, 0.93, -0.1], 0.012, 4)
  m.ink(0x6c6660, 'rust').at({ x: -0.077, y: 0.93, z: -0.1, rx: -0.38 }, () => m.box(0, 0, 0, 0.012, 0.16, 0.11, { skip: '', taper: 0.75 }))
}
