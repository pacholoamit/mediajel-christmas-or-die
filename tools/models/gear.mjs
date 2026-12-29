// Things people wear and carry, drawn in the rest pose: facing +X, arms out along Z, chest at y 0.67, head at y 0.85.
const GLOW = { glow: 255, vary: 0 }
const HEAD = [0.03, 0.855, 0]

/** Two dark eyes, so that a portrait looks back. */
export const eyes = () => ['Head', (m) => {
  m.ink(0x241c18, 'plain', { vary: 0 })
  for (const z of [-0.022, 0.022]) m.face([[0.0935, 0.846, z + 0.0085], [0.0935, 0.846, z - 0.0085], [0.0915, 0.8555, z - 0.0085], [0.0915, 0.8555, z + 0.0085]])
}]

/** Goggles pushed up on top of the hair, lenses to the sky. */
export const goggles = (lens, glow = 0) => ['Head', (m) => {
  m.at({ x: 0.02, y: 0.9, rz: 0.4 }, () => {
    m.ink(0x26282c, 'canvas').lathe([{ y: 0, r: 0.0715 }, { y: 0.012, r: 0.0695 }], 12, { cap: false })
  })
  for (const z of [-0.022, 0.022]) {
    m.ink(0x26282c, 'plain').rod([0.056, 0.922, z], [0.07, 0.938, z], 0.0185, 8, { cap: true })
    m.ink(lens, 'plain', { glow }).rod([0.069, 0.937, z], [0.0712, 0.9395, z], 0.0145, 8, { cap: true })
  }
}]

export const headset = (color) => ['Head', (m) => {
  m.ink(color, 'paint')
  for (const z of [-1, 1]) m.rod([0.03, 0.848, z * 0.062], [0.03, 0.848, z * 0.086], 0.021, 8, { cap: true })
  // Overlapping pieces, so that no gap opens at the joints
  const arc = (a) => [0.03, 0.86 + 0.088 * Math.cos(a * Math.PI / 180), 0.0775 * Math.sin(a * Math.PI / 180)]
  for (let a = -90; a < 90; a += 22.5) m.rod(arc(a - 1.5), arc(a + 24), 0.006, 5)
  m.line([[0.05, 0.835, -0.08], [0.096, 0.815, -0.056], [0.108, 0.812, -0.034]], 0.004, 4)
}]

/** A pennant on a pole behind the shoulder, with a plain fir tree. */
export const banner = (color, tree) => ['Chest', (m) => {
  m.ink(0x4a4e52, 'paint').rod([-0.06, 0.55, 0.075], [-0.1, 1.05, 0.15], 0.007, 5, { cap: true })
  m.at({ x: -0.092, y: 0.84, z: 0.128, ry: Math.PI }, () => {
    m.ink(color, 'canvas').face([[0, 0.2, 0.004], [0, 0, 0.004], [0.2, 0.03, 0.03], [0.2, 0.17, 0.03]])
    m.face([[0, 0, 0], [0, 0.2, 0], [0.2, 0.17, 0.026], [0.2, 0.03, 0.026]])
    m.ink(tree, 'plain')
    for (const [z, ry] of [[0.0185, 0.13], [0.0115, 0.13 + Math.PI]]) m.at({ x: 0.1, y: 0.1, z, ry }, () => fir(m))
  })
}]

/** The outline of a fir: three tiers and a trunk. */
const fir = (m) => {
  for (const [y, w] of [[-0.035, 0.042], [-0.008, 0.033], [0.017, 0.024]]) m.face([[-w, y, 0], [w, y, 0], [0, y + 0.042, 0]])
  m.face([[-0.007, -0.052, 0], [0.007, -0.052, 0], [0.007, -0.035, 0], [-0.007, -0.035, 0]])
}

/** A field radio with a whip aerial. */
export const radio = (color) => ['Chest', (m) => {
  m.ink(color, 'paint').box(-0.085, 0.57, 0, 0.075, 0.17, 0.13, { skip: 'X' })
  m.ink(0x24272b, 'paint').box(-0.085, 0.74, 0, 0.06, 0.012, 0.11)
  m.ink(0x5af0a0, 'plain', GLOW).box(-0.125, 0.69, 0.03, 0.006, 0.02, 0.03, { skip: '' })
  m.ink(0x1c1e22, 'paint').rod([-0.09, 0.74, -0.045], [-0.15, 1.04, -0.075], 0.005, 4)
  m.ink(0xe03a2a, 'plain', GLOW).lump(-0.15, 1.04, -0.075, 0.011, { seg: 5, rings: 2 })
}]

/** A drum of cable lying across the back. */
export const cableSpool = (wood, wire) => ['Chest', (m) => {
  for (const z of [-0.085, 0.06]) m.ink(wood, 'planks').rod([-0.09, 0.67, z], [-0.09, 0.67, z + 0.02], 0.1, 10, { cap: true })
  m.ink(wire, 'plain').rod([-0.09, 0.67, -0.066], [-0.09, 0.67, 0.062], 0.076, 9)
  m.line([[-0.02, 0.69, 0.07], [0.05, 0.6, 0.075], [0.06, 0.52, 0.06]], 0.009, 4)
}]

/** Three shells in a carrier. */
export const shellRack = (color) => ['Chest', (m) => {
  m.ink(0x3a4038, 'canvas').box(-0.07, 0.56, 0, 0.055, 0.1, 0.16, { skip: 'X' })
  for (const z of [-0.052, 0, 0.052]) {
    m.ink(color, 'paint').at({ x: -0.075, y: 0.6, z }, () => m.lathe([{ y: 0, r: 0.023 }, { y: 0.15, r: 0.023 }, { y: 0.2, r: 0.006 }], 7))
    m.ink(0xb08a3a, 'paint').at({ x: -0.075, y: 0.655, z }, () => m.lathe([{ y: 0, r: 0.025 }, { y: 0.018, r: 0.025 }], 7, { cap: false }))
  }
}]

export const binoculars = () => ['Chest', (m) => {
  m.ink(0x1f2226, 'paint')
  for (const z of [-0.02, 0.02]) m.rod([0.085, 0.65, z], [0.135, 0.645, z], 0.016, 6, { cap: true })
}]

const horn = (m, color, rim) => {
  m.ink(color, 'paint').lathe([{ y: 0, r: 0.018 }, { y: 0.06, r: 0.026 }, { y: 0.14, r: 0.068 }], 9, { cap: false })
  m.ink(rim, 'paint').lathe([{ y: 0.14, r: 0.07 }, { y: 0.152, r: 0.07 }], 9, { cap: false })
  m.ink(0x5a1a14, 'plain').lathe([{ y: 0.144, r: 0.066 }, { y: 0.1451, r: 0 }], 9, { cap: false })
}

/** A megaphone along local +Y: put it where it is needed. */
export const megaphone = (m) => {
  horn(m, 0xe6e2da, 0xc8281e)
  m.ink(0x2a2c30, 'paint').box(0, -0.05, 0, 0.04, 0.05, 0.04, { skip: '' })
  m.at({ x: 0.03, y: 0.02 }, () => m.box(0, -0.02, 0, 0.05, 0.022, 0.016, { skip: '' }))
}

/** A big loudspeaker on the back, pointing up and backwards. */
export const loudspeaker = () => ['Chest', (m) => {
  m.ink(0x2f3338, 'paint').box(-0.065, 0.58, 0, 0.05, 0.12, 0.11, { skip: 'X' })
  m.at({ x: -0.07, y: 0.72, z: 0.0, rz: 0.55, s: 1.25 }, () => horn(m, 0xe6e2da, 0xc8281e))
}]

export const flares = (color) => ['Chest', (m) => {
  for (let i = 0; i < 5; i++) {
    const k = i / 4
    m.ink(color, 'plain').rod([0.092 - Math.abs(k - 0.5) * 0.02, 0.6 + k * 0.12, -0.055 + k * 0.1], [0.1 - Math.abs(k - 0.5) * 0.02, 0.645 + k * 0.12, -0.062 + k * 0.1], 0.009, 5, { cap: true })
  }
}]

/** A medic's bag on the back and a satchel on the hip, marked with a heart. */
export const medicBag = (color, mark) => ['Chest', (m) => {
  m.ink(color, 'canvas').box(-0.085, 0.55, 0, 0.085, 0.19, 0.16, { skip: 'X', taper: 0.92 })
  m.ink(0x7c2a22, 'canvas').rod([-0.085, 0.755, -0.08], [-0.085, 0.755, 0.08], 0.032, 7, { cap: true })
  m.ink(mark, 'plain').at({ x: -0.1285, y: 0.65, ry: -Math.PI / 2, s: 0.055 }, () => heart(m))
}]

const heart = (m) => m.face([[0, -1, 0], [0.95, 0.1, 0], [0.8, 0.75, 0], [0.35, 0.85, 0], [0, 0.45, 0], [-0.35, 0.85, 0], [-0.8, 0.75, 0], [-0.95, 0.1, 0]])

/** A tablet strapped to the left forearm, screen up. */
export const tablet = () => ['LowerArm.L', (m) => {
  m.ink(0x1c1f24, 'paint').box(0.035, 0.752, -0.225, 0.085, 0.012, 0.12, { skip: '' })
  m.ink(0x9fe6ff, 'plain', { glow: 210, vary: 0 }).box(0.035, 0.7645, -0.225, 0.07, 0.002, 0.1)
}]

/** Two folded sentry tripods on a pack frame. */
export const sentryPack = (color) => ['Chest', (m) => {
  m.ink(0x33373c, 'canvas').box(-0.06, 0.55, 0, 0.045, 0.2, 0.14, { skip: 'X' })
  m.ink(color, 'paint').box(-0.105, 0.68, 0, 0.055, 0.07, 0.17, { skip: '' })
  m.ink(0x22252a, 'paint').rod([-0.105, 0.715, 0.08], [-0.105, 0.715, 0.17], 0.012, 5, { cap: true })
  for (const z of [-0.05, 0, 0.05]) m.rod([-0.1, 0.68, z], [-0.11, 0.48, z * 1.2], 0.009, 4)
}]

/** A steel case on the back, with a glint of notes. */
export const briefcase = (color) => ['Chest', (m) => {
  m.ink(color, 'paint').box(-0.07, 0.55, 0, 0.05, 0.16, 0.21, { skip: 'X' })
  m.ink(0xd8b45a, 'paint').box(-0.097, 0.66, -0.06, 0.008, 0.024, 0.024, { skip: '' }).box(-0.097, 0.66, 0.06, 0.008, 0.024, 0.024, { skip: '' })
  m.ink(0x2a2420, 'paint').line([[-0.07, 0.71, -0.04], [-0.07, 0.74, -0.035], [-0.07, 0.74, 0.035], [-0.07, 0.71, 0.04]], 0.008, 4)
}]

/** A plain rucksack with a rolled blanket. */
export const pack = (color, roll) => ['Chest', (m) => {
  m.ink(color, 'canvas').box(-0.085, 0.55, 0, 0.08, 0.17, 0.15, { skip: 'X', taper: 0.9 })
  m.box(-0.13, 0.565, 0, 0.025, 0.08, 0.11, { skip: 'X' })
  m.ink(roll, 'canvas').rod([-0.085, 0.752, -0.085], [-0.085, 0.752, 0.085], 0.03, 7, { cap: true })
}]

/** The back and shoulders of a hi-vis vest, big enough to see from above. */
export const hiVis = (color, stripe) => ['Chest', (m) => {
  const shell = [[0.52, 0.098], [0.585, 0.105], [0.61, 0.107], [0.69, 0.11], [0.715, 0.11], [0.77, 0.085]]
  const round = [100, 125, 150, 180, 210, 235, 260].map((d) => d * Math.PI / 180)
  const at = ([y, r], a) => [0.03 + Math.cos(a) * r * 0.86, y, Math.sin(a) * r * 1.06]
  for (let j = 0; j + 1 < shell.length; j++) {
    m.ink(j % 2 ? stripe : color, j % 2 ? 'plain' : 'canvas', { vary: 0, glow: j % 2 ? 40 : 0 })
    for (let i = 0; i + 1 < round.length; i++) m.face([at(shell[j], round[i + 1]), at(shell[j], round[i]), at(shell[j + 1], round[i]), at(shell[j + 1], round[i + 1])])
  }
}]

export const belt = (color) => ['Hips', (m) => {
  m.ink(color, 'canvas')
  for (const [x, z] of [[0.05, -0.085], [0.05, 0.085], [-0.045, 0.045], [-0.045, -0.045]]) m.box(x, 0.475, z, 0.045, 0.05, 0.035)
}]
