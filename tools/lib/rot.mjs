// What all the dead share: which body part is what, how they move, and how rags, dirt and blood are painted.
import { turned } from './actor.mjs'
import { LAYER } from './geo.mjs'

export const HANDS = /Wrist|Index|Middle|Ring|Pinky|Thumb/
const DROP = new Set(['Eyebrows', 'Earrings', 'Moustache', 'Eye', 'Gold', 'Red', 'Pink_Hair'])

export function dress({ name, material, bone }) {
  if (DROP.has(material)) return null
  if (name.endsWith('Head')) return { Skin: 'skin', Red_Dark: 'skin', Hair: 'hair', Hair_Brown: 'hair' }[material] ?? null
  if (HANDS.test(bone)) return 'hands'
  if (material === 'Skin') return 'skin'
  if (name.endsWith('Feet')) return 'boots'
  if (name.endsWith('Legs')) return 'trousers'
  return { Worker_Vest: 'vest', Worker_Yellow: 'vest', White: 'shirt', Tie: 'tie', Swat_Black: 'vest', Black: 'vest' }[material] ?? 'coat'
}

export const MEN = (n) => `quaternius-men/${n}.glb`
export const WOMEN = (n) => `quaternius-women/${n}.glb`
export const parts = (file, which) => [file, (p) => (which.test(p.name) ? dress(p) : null)]

/** Paints with `inked`, after `mark` has had its say about which region a point belongs to. */
export const marked = (inked, mark) => (mark ? (info) => inked({ ...info, region: mark(info.region, info.p) }) : inked)
/** How far `v` has come from `a` to `b`, 0 to 1. */
export const between = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)))
export const noise = (p, k = 1) => {
  const n = Math.sin(p[0] * 97.1 * k + 1.3) + Math.sin(p[1] * 83.7 * k + p[2] * 41.3 * k) + Math.sin(p[2] * 111.9 * k + p[0] * 57 * k)
  return n / 6 + 0.5
}

// ---- Poses ----

export const wave = (t, phase = 0) => Math.sin((t + phase) * Math.PI * 2)
export const hunch = (amount, tilt = 0.15) => (name, local, t) => {
  if (name === 'Torso' || name === 'Chest') local.q = turned(local.q, [1, 0, 0], amount * (1 + 0.15 * wave(t)))
  if (name === 'Neck') local.q = turned(local.q, [1, 0, 0], -amount * 0.9)
  if (name === 'Head') local.q = turned(turned(local.q, [0, 0, 1], tilt + 0.08 * wave(t, 0.3)), [1, 0, 0], 0.1 * wave(t, 0.1))
}
/** Hands at `out` in front of the chest, `drop` below it, `apart` to each side. Each hand has a life of its own. */
export const grope = ({ out, drop, apart, sway, lag = 0.4, limp = 0 }) => ({
  reach: (t, at) => {
    const c = at('Chest')
    const hand = (side, phase, down) => [c[0] + out + sway * wave(t, phase) - down * 0.12, c[1] - drop + sway * 0.8 * wave(t, phase + 0.25) - down, c[2] + side * (apart + sway * 0.4 * wave(t, phase + 0.5))]
    return { R: hand(1, 0, 0), L: hand(-1, lag, limp), elbows: { R: [-0.4, -1, 1], L: [-0.4, -1, -1] } }
  },
})
/** Both arms up, then down hard, with the body behind them. */
const claw = (size = 1) => ({
  reach: (t, at) => {
    const c = at('Chest')
    const swing = (k) => (k < 0.45 ? k / 0.45 : Math.max(0, 1 - (k - 0.45) / 0.25))
    const hand = (side, lag) => {
      const up = swing((t + lag) % 1)
      return [c[0] + (0.25 - 0.1 * up) * size, c[1] + (-0.1 + 0.26 * up) * size, c[2] + side * (0.05 + 0.05 * up) * size]
    }
    return { R: hand(1, 0), L: hand(-1, 0.16) }
  },
})
export const lunge = (amount) => (name, local, t) => {
  if (name === 'Torso' || name === 'Chest') local.q = turned(local.q, [1, 0, 0], amount * (0.55 + 0.45 * wave(t, 0.25)))
  if (name === 'Head') local.q = turned(local.q, [1, 0, 0], -amount * 0.8)
}

export const SHAMBLE = [
  { clip: 'Idle', frames: 8, seconds: 2.8, bend: hunch(0.2, 0.3), ...grope({ out: 0.09, drop: 0.2, apart: 0.1, sway: 0.012 }) },
  { clip: 'Walk', frames: 8, seconds: 1.25, bend: hunch(0.17, 0.25), ...grope({ out: 0.22, drop: 0.02, apart: 0.055, sway: 0.03, limp: 0.12 }) },
  { same: 1, seconds: 0.75 }, // only the runner runs, and it never walks
  { clip: 'Idle', frames: 8, seconds: 0.8, bend: lunge(0.3), ...claw() },
  { clip: 'Death', frames: 9, seconds: 0.8, once: true },
]
export const SPRINT = [
  { ...SHAMBLE[0], bend: hunch(0.3, -0.2) },
  { same: 2, seconds: 0.95 },
  { clip: 'Run', frames: 10, seconds: 0.56, bend: hunch(0.3, 0.1), ...grope({ out: 0.19, drop: 0.08, apart: 0.09, sway: 0.09, lag: 0.5 }) },
  { ...SHAMBLE[3], seconds: 0.55, bend: lunge(0.42) },
  { clip: 'Death', frames: 9, seconds: 0.65, once: true },
]
export const STOMP = (size) => [
  { clip: 'Idle', frames: 8, seconds: 3, bend: hunch(0.16, 0.06), ...grope({ out: 0.12 * size, drop: 0.2 * size, apart: 0.16 * size, sway: 0.012 * size }) },
  { clip: 'Walk', frames: 10, seconds: 1.5, bend: hunch(0.18, 0.05), ...grope({ out: 0.1 * size, drop: 0.17 * size, apart: 0.16 * size, sway: 0.06 * size, lag: 0.5 }) },
  { same: 1, seconds: 0.9 },
  { clip: 'Idle', frames: 10, seconds: 1.1, bend: lunge(0.32), ...claw(size) },
  { clip: 'Death', frames: 10, seconds: 1.3, once: true },
]

// ---- Rags and gore ----

export const BLOOD = 0x450e0b

/** A Santa hat that has been through it. */
export const santaHat = (m) => {
  m.at({ x: 0.024, y: 0.878, rz: 0.12 }, () => {
    m.ink(0xb8b0a4, 'plain').lathe([{ y: 0, r: 0.07 }, { y: 0.026, r: 0.066 }], 7, { cap: false })
    m.ink(0x8a1512, 'canvas').lathe([{ y: 0.022, r: 0.063 }, { y: 0.075, r: 0.036 }], 6)
    m.at({ x: -0.004, y: 0.06, rz: 1.5, ry: 0.5 }, () => m.lathe([{ y: 0, r: 0.043 }, { y: 0.085, r: 0.012 }], 5, { cap: false }))
    m.ink(0xb8b0a4, 'plain').lump(-0.085, 0.052, -0.042, 0.019, { seg: 5, rings: 2 })
  })
}
/** Glowing eyes. With `place` they follow a moved head and lie on its face. */
export const glowingEyes = (glow = 150, place) => (m, front) => {
  m.ink(0xe2e6a8, 'plain', { glow, vary: 0 })
  const on = (p) => {
    if (!place) return p
    const [, y, z] = place(p)
    return [front(y, z) + 0.006, y, z]
  }
  for (const z of [-0.024, 0.024]) m.face([[0.093, 0.854, z + 0.008], [0.093, 0.854, z - 0.008], [0.089, 0.864, z - 0.008], [0.089, 0.864, z + 0.008]].map(on))
}

/** How far a point of the clothes is torn open, 0 to 1. Trouser hems go first. */
const torn = (amount, region, p) => {
  if (!RAGS.has(region)) return 0
  const hem = region === 'trousers' ? Math.max(0, 0.2 - p[1]) * 1.2 : 0
  return Math.min(1, Math.max(0, (noise(p, 1.9) - 0.86 + amount * 0.5 + hem) * 7))
}

/** Where blood has run: mouth, chin and front, and the hands. */
function bloodAt(region, p, bone) {
  if (region === 'hands') return 0.25 + 0.6 * noise(p, 3)
  if (/LowerArm/.test(bone)) return Math.max(0, noise(p, 2) - 0.45) * 1.6
  if (bone === 'Head') return p[0] > 0.055 && p[1] < 0.832 ? 0.85 : 0
  const front = Math.min(1, Math.max(0, (p[0] - 0.035) * 26))
  const height = Math.max(0, 1 - Math.abs(p[1] - 0.68) / 0.17)
  return Math.min(0.9, front * height * (0.2 + 1.1 * noise(p, 2.3)))
}

const COMMON = { hair: 0x2c2620, boots: 0x2a2420, tie: 0x4a1616 }
const RAGS = new Set(['coat', 'trousers', 'shirt', 'vest'])

export function paint(ink, tears) {
  return ({ region, p, bone, n }) => {
    const base = ink[region] ?? COMMON[region] ?? (region === 'hands' ? ink.skin : 0x777066)
    const dirt = 0.62 + 0.42 * noise(p, 2.9)
    const low = Math.max(0, 0.3 - p[1]) * 1.2
    const open = torn(tears, region, p)
    const blood = Math.max(bloodAt(region, p, bone), open * noise(p, 5) * 0.8)
    const shade = [16, 8, 0].map((s, i) => {
      const clean = (((base >> s) & 255) * (1 - open) + ((ink.skin >> s) & 255) * open) * dirt * (0.94 + 0.12 * Math.max(0, n[1]))
      const muddy = clean * (1 - low) + [70, 62, 54][i] * low
      return Math.min(255, Math.round(muddy * (1 - blood) + ((BLOOD >> s) & 255) * blood))
    })
    return { color: (shade[0] << 16) | (shade[1] << 8) | shade[2], layer: RAGS.has(region) ? LAYER.canvas : LAYER.plain, cloth: RAGS.has(region) ? 255 : 0 }
  }
}

export const dear = (bone) => (HANDS.test(bone) ? 0.1 : bone === 'Head' ? 1.6 : /Foot|PT/.test(bone) ? 0.4 : 1)

/** The finished model at another size. */
export function grow(mesh, k) {
  if (k === 1) return mesh
  const frames = mesh.anim.frames.map((f) => ({ ...f, pos: f.pos.map((v) => v * k) }))
  return { ...mesh, pos: frames[0].pos, anim: { ...mesh.anim, frames } }
}

/** The brute's head: nearly full size on a thick neck, clear of the shoulders. */
export const RAISED = (p) => [0.05 + (p[0] - 0.035) * 1.02, 0.795 + (p[1] - 0.78) * 0.94, p[2] * 1.08]

/** Heavy shoulders and thick arms, with the head standing clear of them. */
export function bulk(actor) {
  actor.puff((bone, _, p) => {
    if (bone === 'Head') return 0
    if (bone === 'Neck') return 0.012
    // Less at the top of the chest, so that the shoulders slope up to the neck
    if (/Shoulder|UpperArm|Chest/.test(bone)) return Math.abs(p[2]) < 0.07 && p[1] > 0.72 ? 0.014 : 0.034
    if (/LowerArm|Torso|Abdomen/.test(bone)) return 0.026
    return HANDS.test(bone) ? 0.012 : p[1] < 0.1 ? 0.008 : 0.016
  })
  actor.reshape((p, bone) => {
    if (bone === 'Head') return RAISED(p)
    if (bone === 'Neck') return [p[0] + 0.012, p[1] + 0.012 * Math.min(1, Math.max(0, (p[1] - 0.73) / 0.05)), p[2]]
    if (/Arm|Shoulder/.test(bone) || HANDS.test(bone)) return [p[0], p[1] + 0.012, p[2] + Math.sign(p[2]) * 0.022]
    return p
  })
}
