// The heroes, the neutral hooded figure and the guard: CC0 bodies by Quaternius in winter gear made here, dressed by job. Heads: looks.mjs.
import { join } from 'node:path'
import { Actor } from './lib/actor.mjs'
import { LAYER } from './lib/geo.mjs'
import * as gun from './models/guns.mjs'
import * as gear from './models/gear.mjs'
import { look } from './looks.mjs'
import { DYE, wrapped } from './models/winter.mjs'
import { MEN, grow, marked } from './lib/rot.mjs'

const SCALE = 0.505
const HANDS = /Wrist|Index|Middle|Ring|Pinky|Thumb/
const FACE = 0xb98f76

/** Which part of the dress a triangle of the source models belongs to. */
const DROP = new Set(['Eyebrows', 'Earrings', 'Moustache', 'Eye', 'Gold'])
function dress({ name, material, bone }) {
  if (DROP.has(material)) return null
  if (name.endsWith('Feet')) return 'boots'
  if (name.endsWith('Legs')) return material === 'Swat_Black' ? 'pads' : 'trousers'
  if (HANDS.test(bone)) return 'gloves'
  if (name.endsWith('Head')) return { Skin: 'face', Hair: 'hair', Worker_Yellow: null, Swat: 'hood', Swat_Black: 'mask', Visor: 'visor' }[material] ?? null
  return { Skin: 'sleeves', Worker_Vest: 'vest', Worker_Yellow: 'stripe', LightBrown: 'coat', Swat: 'coat', Swat_Black: 'vest', Suit: 'coat', White: 'shirt', Tie: 'tie', Green: 'coat', LightGreen: 'shirt' }[material] ?? 'coat'
}

/** A stance built round a gun held in both hands. */
const place = ([x, y, z], yaw, pitch) => {
  const f = [Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)]
  const u = [-Math.sin(pitch) * Math.cos(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.sin(yaw)]
  const r = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]
  return [...f, 0, ...u, 0, ...r, 0, x, y, z, 1]
}
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0))
const on = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r])
const GRIP = [-0.03, -0.012, 0.004]
const FORE = [0.13, -0.012, -0.012]
const READY = place([0.15, 0.6, 0.055], -0.85, 0.35)
const kick = (t) => Math.max(0, 1 - Math.abs(t - 0.2) * 7)

/** Both hands on the gun wherever it goes, fingers along the barrel and up round the stock. */
const gripped = (prop) => ({
  prop,
  reach: (t, at) => {
    const m = prop(t, at)
    const along = (f, u, r) => [0, 1, 2].map((k) => m[k] * f + m[4 + k] * u + m[8 + k] * r)
    return { R: on(m, GRIP), L: on(m, FORE), palms: { R: along(1, -0.35, 0), L: along(0.75, 0.5, 0.25) } }
  },
})
const carried = (rest) => gripped((t, at) => multiply(at.body('Chest'), rest))
const aimed = () => gripped((t, at) => {
  const c = at('Chest')
  return place([c[0] + 0.15 - kick(t) * 0.03, c[1] + 0.055 + kick(t) * 0.006, c[2] + 0.04], 0, kick(t) * 0.07)
})
const TWO_HANDS = [
  { clip: 'Idle_Gun', frames: 8, seconds: 2.4, ...carried(READY) },
  { same: 2, seconds: 0.95 }, // people in the game only ever run
  { clip: 'Run', frames: 8, seconds: 0.62, ...carried(READY) },
  { clip: 'Idle_Gun_Pointing', frames: 8, seconds: 0.45, ...aimed() },
  { clip: 'Death', frames: 9, seconds: 0.95, once: true, ...carried(READY) },
]
const ONE_HAND = [
  { clip: 'Idle_Gun', frames: 8, seconds: 2.4 },
  { same: 2, seconds: 0.95 },
  { clip: 'Run', frames: 8, seconds: 0.62 },
  { clip: 'Idle_Gun_Shoot', frames: 8, seconds: 0.45 },
  { clip: 'Death', frames: 9, seconds: 0.95, once: true },
]

/** Parts of a body by name, dressed. `change` turns one region into another, or into nothing. */
export const dressed = (file, which, change = {}) => [file, (p) => {
  const region = which.test(p.name) ? dress(p) : null
  return region in change ? change[region] : region
}]
const parts = dressed
const SUIT = MEN('business')
const WORKER = MEN('worker')
const SWAT = MEN('swat')
const ADVENTURER = MEN('adventurer')
const COAT = { top: 0.538, bottom: 0.27, wide: [0.08, 0.092], flare: [0.142, 0.124], region: 'coat', seg: 11 }
const PARKA = { ...COAT, bottom: 0.37, flare: [0.118, 0.108] }

const HEROES = {
  jake: {
    parts: [parts(SUIT, /Body/), parts(SWAT, /Legs|Feet/)], skirt: { ...COAT, bottom: 0.24 }, puff: 0.014, gun: gun.rifle,
    ink: { coat: 0xa3221b, sleeves: 0xa3221b, trousers: 0x3a3d44, pads: 0x24262a, shirt: 0xe6e4dc, tie: 0xe6e4dc },
    gear: [gear.banner(0x1f5a3c, 0xe9e4d8)],
  },
  sadie: {
    parts: [parts(SWAT, /Body|Legs|Feet/)], skirt: PARKA, puff: 0.012, gun: gun.smg,
    ink: { coat: 0x2b4a86, sleeves: 0x2b4a86, vest: 0x1c2a48, trousers: 0x3b414c, pads: 0x22252b, gloves: 0x1f2126 },
    gear: [gear.headset(0xe8e4da), gear.radio(0x3c4a3a), gear.belt(0x1c2a48)],
  },
  dana: {
    parts: [parts(WORKER, /Body|Legs|Feet/)], puff: 0.013, gun: gun.coilGun,
    ink: { coat: 0x30343a, sleeves: 0x30343a, vest: 0x22262b, stripe: { color: 0x3fb8dc, glow: 90 }, trousers: 0x30343a, gloves: 0xc87a2a },
    gear: [gear.goggles(0x7fe4ff, 160), gear.cableSpool(0xb08a5a, 0xd07028), gear.belt(0x5a3f2a)],
  },
  jenny: {
    parts: [parts(ADVENTURER, /_(Body|Legs|Feet)/)], skirt: PARKA, puff: 0.013, gun: gun.launcher,
    ink: { coat: 0x74408c, sleeves: 0x74408c, shirt: 0x5a2f70, trousers: 0x3c3a44 },
    gear: [gear.shellRack(0x5b6a48), gear.binoculars(), gear.belt(0x3c3630)],
  },
  cortney: {
    parts: [parts(SUIT, /Body/), parts(SWAT, /Legs|Feet/)], skirt: PARKA, puff: 0.014, hand: [gun.flareGun, gear.megaphone],
    ink: { coat: 0xe06a1c, sleeves: 0xe06a1c, shirt: 0xe9e4d8, tie: 0xe9e4d8, trousers: 0x2f3640, pads: 0x20242a, gloves: 0x26282c },
    gear: [gear.loudspeaker(), gear.flares(0xd22a1c)],
  },
  megan: {
    parts: [parts(ADVENTURER, /_(Body|Legs|Feet)/)], skirt: PARKA, puff: 0.013, gun: gun.smg,
    ink: { coat: 0xe4e6e2, sleeves: 0xe4e6e2, shirt: 0xc8d4d2, trousers: 0x466a70, gloves: 0x3a8a90 },
    gear: [gear.medicBag(0xf0eee6, 0xd0261c)],
  },
  ben: {
    parts: [parts(WORKER, /Body|Legs|Feet/)], puff: 0.013, gun: gun.nailGun,
    ink: { coat: 0x5d6875, sleeves: 0x5d6875, vest: 0xd4e61e, stripe: 0xf2f2ec, trousers: 0x39404c, gloves: 0xb08a4a },
    gear: [gear.tablet(), gear.sentryPack(0xd4e61e), gear.belt(0x8a5a34)],
  },
  hannah: {
    parts: [parts(SUIT, /Body/), parts(SUIT, /Legs|Feet/)], skirt: { ...COAT, bottom: 0.2 }, puff: 0.014, gun: gun.shotgun,
    ink: { coat: 0xb08652, sleeves: 0xb08652, shirt: 0xb08652, tie: 0xf5f3ee, trousers: 0x3a3434, gloves: 0x4a3426 },
    gear: [gear.briefcase(0xb4b8bc)],
  },
  // Everybody whose looks we don't know: hood, scarf and goggles, told apart by the colour the game gives the coat
  hooded: {
    parts: [parts(ADVENTURER, /_(Body|Legs|Feet)/)], skirt: PARKA, puff: 0.017, gun: gun.shotgun,
    ink: { coat: DYE, sleeves: DYE, shirt: DYE, trousers: 0x3a3e45, gloves: 0x26282c },
    head: wrapped({ scarf: 0x4a4d53, lens: 0xd9a04a, trim: 0xb7ae9c }), gear: [gear.pack(0x4c4a3e, 0x5d5a50), gear.belt(0x34322c)],
  },
  // Contractors who come along: the same figure in a hi-vis vest
  companion: {
    parts: [parts(WORKER, /Body|Legs|Feet/)], puff: 0.016, gun: gun.smg,
    ink: { coat: DYE, sleeves: DYE, vest: 0xe8641c, stripe: 0xf0eee4, trousers: 0x3a3e45, gloves: 0x26282c },
    head: wrapped({ scarf: 0x4a4d53, lens: 0xd9a04a, trim: 0xb7ae9c }), gear: [gear.hiVis(0xe8641c, 0xf0eee4), gear.belt(0x34322c)],
  },
  guard: {
    parts: [parts(SWAT, /Body|Legs|Feet|Head/)], puff: 0.009, gun: gun.rifle, faces: 600, head: [],
    ink: { coat: { color: 0x6d7266, cloth: 255 }, sleeves: { color: 0x6d7266, cloth: 255 }, vest: 0x3d4238, trousers: 0x54584f, pads: 0x2c2f2b, hood: 0x565b50, mask: 0x2a2c2a, visor: 0x16181a },
    gear: [gear.eyes(), gear.belt(0x4a4538)],
  },
}

const COMMON = { boots: 0x2e2824, gloves: 0x2c2a28, face: FACE, hair: 0x3a2e28, vest: 0x30343a }

const MUD = [96, 86, 76]
const speck = (p) => Math.abs(Math.sin(p[0] * 311 + p[1] * 173 + p[2] * 237) * 43758.5) % 1

/** Feet and hems pick up snow and dirt. */
function paint(ink) {
  return ({ region, p, n }) => {
    const set = ink[region] ?? COMMON[region] ?? 0x808080
    const { color, ...rest } = typeof set === 'object' ? set : { color: set }
    const wear = Math.min(1, 0.7 + p[1] * 0.45) * (0.93 + 0.1 * Math.max(0, n[1])) * (0.94 + 0.12 * speck(p))
    const muddy = Math.max(0, 0.45 - p[1]) * 0.9
    const rgb = [16, 8, 0].map((s) => (color >> s) & 255)
    const grey = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11
    const shade = rgb.map((c, i) => Math.min(255, Math.round(((c * 0.84 + grey * 0.16) * (1 - muddy) + MUD[i] * muddy) * wear)))
    return { layer: region === 'face' ? LAYER.plain : LAYER.canvas, ...rest, color: (shade[0] << 16) | (shade[1] << 8) | shade[2] }
  }
}

const dear = (bone) => (HANDS.test(bone) ? 0.12 : bone === 'Head' ? 2.5 : /Foot|PT/.test(bone) ? 0.5 : 1)
const swell = (d, coat) => (bone, regions) => {
  if (regions.has('face') || regions.has('hair') || regions.has('hood') || regions.has('mask')) return 0
  if (regions.has('boots')) return d * 0.6
  if (regions.has('trousers') || regions.has('pads')) return coat ? 0 : d * 0.7
  return HANDS.test(bone) ? 0.004 : d
}

function body(downloads, hero) {
  const actor = new Actor({ scale: SCALE })
  for (const [file, pick] of hero.parts) actor.take(join(downloads, file), pick)
  hero.shape?.(actor)
  return actor.puff(swell(hero.puff, hero.skirt)).thin(hero.faces ?? 520, { dear })
}

export function buildPerson(downloads, name, hero) {
  const actor = body(downloads, hero)
  if (hero.skirt) actor.skirt(hero.skirt)
  for (const [bone, draw, options] of [...(hero.head ?? look(name)), ...hero.gear]) actor.wear(bone, draw, options)
  if (hero.gun) actor.hold(hero.gun)
  if (hero.hand) armBothHands(actor, hero.hand)
  actor.finish({ paint: marked(paint(hero.ink), hero.mark) })
  return grow(actor.bake(hero.gun ? TWO_HANDS : ONE_HAND), hero.scale ?? 1)
}

/** A gun in the right hand, something else in the left, put there while the figure stands and aims. */
function armBothHands(actor, [right, left]) {
  const held = { clip: 'Idle_Gun_Shoot', time: 0 }
  const at = actor.globals(actor.skin[0].glb, held, 0, 0).at
  const [r, l] = [at('Middle1.R'), at('Middle1.L')]
  actor.wear('Wrist.R', (m) => m.at({ x: r[0] + 0.02, y: r[1] - 0.005, z: r[2] }, right), { held })
  actor.wear('Wrist.L', (m) => m.at({ x: l[0], y: l[1], z: l[2], rz: -1.2 }, left), { held })
}

/** All people as [name, mesh]. */
export const people = (downloads) => Object.entries(HEROES).map(([name, hero]) => [name, buildPerson(downloads, name, hero)])
