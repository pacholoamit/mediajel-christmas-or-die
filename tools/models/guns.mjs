// Hand-held guns. The barrel points along +X, the right hand is at the origin, sizes are a little larger than life.
const STEEL = 0x3a3e44
const DARK = 0x22252a
const GLOW = { glow: 255, vary: 0 }

export function rifle(m) {
  m.ink(DARK, 'paint').box(0.02, 0.004, 0, 0.2, 0.034, 0.026, { skip: '' })
  m.ink(0x5b4632, 'planks').at({ x: -0.12, y: 0.0, rz: 0.12 }, () => m.box(0, -0.014, 0, 0.12, 0.036, 0.022, { skip: '' }))
  m.box(0.14, 0.0, 0, 0.1, 0.026, 0.03, { skip: '' })
  m.ink(STEEL, 'paint').rod([0.12, 0.024, 0], [0.33, 0.024, 0], 0.008, 5)
  m.at({ x: 0.05, y: -0.05, rz: 0.2 }, () => m.box(0, 0, 0, 0.026, 0.056, 0.018))
  m.box(0.0, 0.04, 0, 0.07, 0.014, 0.014)
}

export function smg(m) {
  m.ink(DARK, 'paint').box(0.03, 0.002, 0, 0.17, 0.04, 0.03, { skip: '' })
  m.ink(STEEL, 'paint').rod([0.11, 0.022, 0], [0.22, 0.022, 0], 0.011, 5)
  m.box(0.07, -0.075, 0, 0.026, 0.08, 0.02)
  m.rod([-0.05, 0.02, 0], [-0.14, 0.01, 0], 0.007, 4)
  m.box(-0.145, -0.02, 0, 0.012, 0.05, 0.022, { skip: '' })
}

export function shotgun(m) {
  m.ink(0x6b4a30, 'planks').at({ x: -0.12, y: -0.004, rz: 0.16 }, () => m.box(0, -0.012, 0, 0.13, 0.038, 0.024, { skip: '' }))
  m.box(0.15, -0.004, 0, 0.09, 0.022, 0.032, { skip: '' })
  m.ink(STEEL, 'paint').box(0.0, 0.0, 0, 0.12, 0.034, 0.026, { skip: '' })
  m.rod([0.05, 0.026, -0.009], [0.34, 0.026, -0.009], 0.01, 5).rod([0.05, 0.026, 0.009], [0.34, 0.026, 0.009], 0.01, 5)
}

/** Copper rings round a rail, lit from inside. */
export function coilGun(m) {
  m.ink(0x2c3136, 'paint').box(0.0, -0.004, 0, 0.2, 0.05, 0.036, { skip: '' })
  m.ink(0x55d8ff, 'plain', GLOW).rod([0.1, 0.022, 0], [0.33, 0.022, 0], 0.01, 5, { cap: true })
  m.ink(0xb87340, 'paint', { vary: 0.02 })
  for (let i = 0; i < 4; i++) m.rod([0.13 + i * 0.05, 0.022, 0], [0.15 + i * 0.05, 0.022, 0], 0.026, 7, { cap: true })
  m.ink(0x55d8ff, 'plain', GLOW).box(0.0, 0.046, 0, 0.09, 0.006, 0.016)
  m.ink(DARK, 'paint').box(-0.13, -0.02, 0, 0.07, 0.05, 0.03, { skip: '' })
}

/** A drum launcher: short, fat barrel. */
export function launcher(m) {
  m.ink(0x4c5444, 'paint').rod([0.06, 0.02, 0], [0.27, 0.02, 0], 0.027, 7, { cap: true })
  m.ink(DARK, 'paint').rod([0.01, 0.008, 0], [0.1, 0.008, 0], 0.045, 8, { cap: true })
  m.ink(0x3a3e44, 'paint').box(-0.06, -0.002, 0, 0.14, 0.036, 0.026, { skip: '' })
  m.box(-0.14, -0.03, 0, 0.02, 0.07, 0.026, { skip: '' })
}

/** A flare pistol with a fat red barrel and a lit tip. */
export function flareGun(m) {
  m.ink(0xc8301c, 'paint').rod([0.0, 0.026, 0], [0.13, 0.026, 0], 0.021, 7, { cap: true })
  m.ink(DARK, 'paint').box(0.0, -0.03, 0, 0.03, 0.05, 0.02, { skip: '' })
  m.ink(0xff6a3a, 'plain', GLOW).rod([0.13, 0.026, 0], [0.136, 0.026, 0], 0.014, 6, { cap: true })
}

/** A nail gun off a building site: yellow body, magazine, compressor bottle. */
export function nailGun(m) {
  m.ink(0xd8b020, 'paint').box(0.03, -0.004, 0, 0.17, 0.052, 0.036, { skip: '' })
  m.ink(DARK, 'paint').rod([0.11, 0.024, 0], [0.24, 0.024, 0], 0.013, 6, { cap: true })
  m.box(0.1, -0.06, 0, 0.05, 0.06, 0.02)
  m.ink(0x8a2f22, 'paint').rod([-0.14, 0.005, 0], [-0.05, 0.02, 0], 0.024, 7, { cap: true })
}
