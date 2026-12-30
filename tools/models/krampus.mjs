// What turns a human rig into the Krampus: bulk, a muzzle, horns, a shaggy coat, chains and a sack.
const HANDS = /Wrist|Index|Middle|Ring|Pinky|Thumb/
const HORN = 0x57493a

export function reshapeKrampus(actor) {
  actor.puff((bone, _, p) => {
    if (bone === 'Head') return 0.004
    if (/Shoulder|UpperArm|Chest/.test(bone)) return 0.042
    if (/Torso|LowerArm/.test(bone)) return 0.028
    return HANDS.test(bone) ? 0.01 : p[1] < 0.12 ? 0.012 : 0.016
  })
  actor.reshape((p, bone) => {
    if (bone === 'Head') return muzzle(p)
    if (p[1] < 0.075) return hoof(p)
    if (HANDS.test(bone)) return [p[0] * 1.15, 0.73 + (p[1] - 0.73) * 1.25, p[2] + Math.sign(p[2]) * (0.024 + (Math.abs(p[2]) - 0.3) * 0.7)]
    if (/Arm|Shoulder/.test(bone)) return [p[0], p[1] + 0.012, p[2] + Math.sign(p[2]) * 0.024]
    return p
  })
}

/** Feet become hooves: short, tall and narrow at the top. */
const hoof = ([x, y, z]) => {
  const middle = Math.sign(z) * 0.062
  return [0.035 + (x - 0.05) * 0.62, y, middle + (z - middle) * (1.35 - y * 5)]
}

/** Pull the lower face forward into a snout and set the head low. */
function muzzle([x, y, z]) {
  const low = Math.max(0, 1 - Math.abs(y - 0.815) / 0.045)
  const front = Math.max(0, x - 0.045)
  return [0.05 + (x - 0.03) + front * low * 1.1, y - 0.022 - front * low * 0.25, z * (1 - low * front * 3)]
}

/** A curved, ridged horn sweeping back and up. */
export function horn(m, side, color = HORN) {
  m.ink(color, 'planks', { vary: 0.12 })
  const points = [[0.035, 0.87, side * 0.034]]
  const radii = [0.03]
  for (let i = 0; i < 7; i++) {
    const k = i / 7
    const a = 1.15 + k * 1.6
    const [x, y, z] = points[i]
    points.push([x + Math.cos(a) * 0.05 - 0.016, y + Math.sin(a) * 0.056, z + side * (0.026 - k * 0.036)])
    radii.push((i % 2 ? 0.031 : 0.027) * (1 - (k + 0.13) * 0.88))
  }
  m.tube(points, radii, 6)
}

/** Hanks of hair: thin pyramids hanging down and out from a surface. */
function shag(m, spots, color) {
  for (const [x, y, z, len, lean] of spots) {
    m.ink(color, 'needles', { vary: 0.28 })
    const out = [x - 0.03, z]
    const l = Math.hypot(...out) || 1
    const tip = [x + (out[0] / l) * lean, y - len, z + (out[1] / l) * lean]
    m.rod([x, y, z], tip, 0.03, 3, { r2: 0 })
  }
}

const ringOf = (n, y, rx, rz, len, lean, phase = 0) => Array.from({ length: n }, (_, i) => {
  const a = phase + (i / n) * Math.PI * 2
  return [0.03 + Math.cos(a) * rx, y, Math.sin(a) * rz, len, lean]
})

export function face(m, { eyes = 0xffb020, shaggy = true } = {}) {
  m.ink(eyes, 'plain', { glow: 255, vary: 0 })
  for (const z of [-0.026, 0.026]) m.lump(0.103, 0.838, z, 0.0105, { seg: 5, rings: 2 })
  m.ink(0xd8ccb0, 'plain')
  for (const z of [-0.024, -0.008, 0.008, 0.024]) m.rod([0.148, 0.79, z], [0.153, 0.762, z], 0.007, 3, { r2: 0.001 })
  m.ink(0x7a1512, 'plain').rod([0.15, 0.772, 0], [0.2, 0.71, 0.012], 0.012, 4, { r2: 0.006 }).rod([0.2, 0.71, 0.012], [0.19, 0.63, 0.02], 0.007, 4, { r2: 0.001 })
  if (shaggy) shag(m, [[0.12, 0.775, 0, 0.12, 0.02], [0.1, 0.78, 0.034, 0.1, 0.02], [0.1, 0.78, -0.034, 0.1, 0.02], [-0.03, 0.87, 0, 0.14, 0.03], [0, 0.88, 0.05, 0.14, 0.04], [0, 0.88, -0.05, 0.14, 0.04]], 0x74604f)
  // Ears
  m.ink(0x5e4c42, 'plain')
  for (const s of [-1, 1]) m.rod([0.03, 0.845, s * 0.058], [0.0, 0.87, s * 0.135], 0.018, 4, { r2: 0.002 })
}

/** Chain links from a to b, sagging. */
export function chain(m, a, b, sag, links) {
  m.ink(0x6a6258, 'rust', { vary: 0.15 })
  for (let i = 0; i < links; i++) {
    const at = (k) => [0, 1, 2].map((n) => a[n] * (1 - k) + b[n] * k - (n === 1 ? sag * 4 * k * (1 - k) : 0))
    m.rod(at((i + 0.08) / links), at((i + 0.92) / links), i % 2 ? 0.012 : 0.008, 3)
  }
}

function sack(m) {
  m.ink(0x7a6a4e, 'burlap').at({ x: -0.15, y: 0.6, z: 0.02, rz: -0.12 }, () => {
    m.lathe([{ y: -0.2, r: 0.05 }, { y: -0.15, r: 0.125 }, { y: -0.02, r: 0.14 }, { y: 0.1, r: 0.1 }, { y: 0.16, r: 0.04 }, { y: 0.2, r: 0.062 }], 9)
  })
  m.ink(0x4a3a28, 'planks').rod([-0.13, 0.75, -0.03], [-0.13, 0.75, 0.05], 0.03, 5)
  // Something sharp and something wrapped stick out of the top.
  m.ink(0x8a1a16, 'paint').at({ x: -0.18, y: 0.78, z: 0.05, rz: 0.5, ry: 0.4 }, () => m.box(0, 0, 0, 0.07, 0.07, 0.07, { skip: '' }))
  m.ink(0x5c4a36, 'planks').rod([-0.15, 0.74, -0.03], [-0.25, 1.02, -0.09], 0.009, 4).rod([-0.14, 0.74, -0.01], [-0.19, 1.05, -0.03], 0.008, 4).rod([-0.15, 0.74, 0.0], [-0.27, 0.99, 0.0], 0.008, 4)
}

const claws = (side) => (m) => {
  m.ink(0x1c1815, 'plain')
  for (const x of [0.02, 0.045, 0.07]) m.rod([x, 0.725, side * 0.415], [x + 0.01, 0.7, side * 0.475], 0.009, 3, { r2: 0.001 })
}

export const krampusGear = () => [
  ['Head', (m) => { horn(m, -1); horn(m, 1); face(m) }],
  ['Chest', (m) => {
    sack(m)
    shag(m, [...ringOf(12, 0.8, 0.075, 0.125, 0.15, 0.07), ...ringOf(10, 0.7, 0.105, 0.115, 0.15, 0.04, 0.3)], 0x7a6656)
    chain(m, [0.11, 0.76, -0.11], [0.12, 0.52, 0.1], 0.01, 7)
  }],
  ['Hips', (m) => {
    shag(m, ringOf(11, 0.53, 0.085, 0.105, 0.2, 0.06), 0x68564a)
    m.ink(0x4a3524, 'canvas').at({ x: 0.03, y: 0.5 }, () => m.lathe([{ y: 0, r: 0.112 }, { y: 0.035, r: 0.11 }], 9, { cap: false }))
    m.ink(0xb08a3a, 'paint').lump(0.15, 0.5, 0.05, 0.026, { seg: 6, rings: 3 }).lump(0.12, 0.49, -0.08, 0.022, { seg: 6, rings: 3 })
    chain(m, [0.1, 0.49, 0.1], [-0.06, 0.47, 0.1], 0.07, 5)
  }],
  ...[1, -1].flatMap((s) => {
    const side = s > 0 ? 'R' : 'L'
    return [
      [`LowerArm.${side}`, (m) => {
        shag(m, [[0.03, 0.73, s * 0.24, 0.09, -0.02], [0.0, 0.76, s * 0.27, 0.08, -0.02], [0.06, 0.74, s * 0.29, 0.08, 0.02], [0.03, 0.78, s * 0.22, 0.07, 0]], 0x7a6656)
        m.ink(0x5a5148, 'rust').rod([0.035, 0.73, s * 0.285], [0.035, 0.73, s * 0.315], 0.05, 7)
        chain(m, [0.035, 0.69, s * 0.3], [0.035, 0.52, s * 0.31], 0, 4)
      }],
      [`UpperArm.${side}`, (m) => shag(m, [[0.03, 0.78, s * 0.13, 0.1, 0.02], [-0.02, 0.76, s * 0.16, 0.12, 0.01], [0.08, 0.76, s * 0.15, 0.1, 0.01], [0.03, 0.775, s * 0.19, 0.09, 0.02]], 0x7a6656)],
      [`Wrist.${side}`, claws(s)],
      [`UpperLeg.${side}`, (m) => shag(m, [[0.09, 0.44, s * 0.06, 0.15, 0.02], [0.05, 0.42, s * 0.115, 0.16, 0.03], [-0.02, 0.42, s * 0.09, 0.16, 0.03], [0.08, 0.34, s * 0.07, 0.14, 0.03], [0.02, 0.33, s * 0.11, 0.14, 0.03]], 0x68564a)],
      [`LowerLeg.${side}`, (m) => shag(m, [[0.0, 0.22, s * 0.055, 0.13, 0.04], [0.07, 0.2, s * 0.06, 0.12, 0.03], [0.03, 0.2, s * 0.1, 0.13, 0.04], [0.03, 0.19, s * 0.015, 0.12, 0.0]], 0x68564a)],
    ]
  }),
]
