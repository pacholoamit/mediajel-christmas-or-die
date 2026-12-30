// The dead of the first nights: CC0 bodies by Quaternius, thinned, torn, stained and posed here. The Krampus is built up
// from the same rig. The special kinds are in kinds.mjs.
import { join } from 'node:path'
import { Actor } from './lib/actor.mjs'
import { LAYER } from './lib/geo.mjs'
import { BLOOD, HANDS, MEN, RAISED, SHAMBLE, SPRINT, STOMP, WOMEN, bulk, dear, dress, glowingEyes, grope, grow, hunch, noise, paint, parts, santaHat } from './lib/rot.mjs'
import { krampusGear, reshapeKrampus } from './models/krampus.mjs'

const REACHING = SHAMBLE.with(1, { ...SHAMBLE[1], ...grope({ out: 0.25, drop: -0.03, apart: 0.04, sway: 0.035, lag: 0.55 }) })
const DRAGGING = SHAMBLE.with(1, { ...SHAMBLE[1], bend: hunch(0.26, -0.35), ...grope({ out: 0.14, drop: 0.17, apart: 0.09, sway: 0.045, lag: 0.5 }) })

const SKIN = 0x8b9a7c

const DEAD = {
  zombie_a: {
    parts: [parts(MEN('business'), /./)], clips: SHAMBLE, puff: 0.004, tear: 0.32,
    ink: { skin: SKIN, coat: 0x8a8278, shirt: 0xb4ab98, trousers: 0x6c675f },
  },
  zombie_b: {
    parts: [parts(MEN('worker'), /Body|Legs|Feet/), parts(MEN('business'), /Head/)], clips: REACHING, puff: 0.005, tear: 0.3,
    ink: { skin: 0x94987e, coat: 0x857a68, vest: 0xa8703a, trousers: 0x5e6268 }, gear: [['Head', santaHat]], bald: true,
  },
  zombie_c: {
    parts: [parts(WOMEN('punk'), /Body|Legs|Feet/), parts(MEN('business'), /Head/)], clips: DRAGGING, puff: 0.003, tear: 0.36,
    ink: { skin: 0x7f8f80, coat: 0x94707a, vest: 0x6a6468, trousers: 0x57595f },
  },
  runner: {
    parts: [parts(MEN('punk'), /./)], clips: SPRINT, puff: -0.004, tear: 0.42,
    ink: { skin: 0x9a9a86, coat: 0x7c3a30, vest: 0x7c3a30, shirt: 0x9c9484, trousers: 0x4e545c }, glow: 220,
  },
  brute: {
    parts: [parts(MEN('adventurer'), /_(Body|Legs|Feet)/), parts(MEN('punk'), /Head/)], clips: STOMP(1.5), scale: 1.5 / 0.93, puff: 0.012, tear: 0.4,
    ink: { skin: 0x84907a, coat: 0x6d6654, trousers: 0x55524c }, faces: 660, bulk: true, glow: 200,
  },
}

function build(downloads, z) {
  const scale = 0.505
  const actor = new Actor({ scale })
  for (const [file, pick] of z.parts) actor.take(join(downloads, file), (p) => (z.bald && p.material === 'Hair' ? null : pick(p)))
  if (z.bulk) bulk(actor)
  const gear = [['Head', glowingEyes(z.glow, z.bulk && RAISED)], ...(z.gear ?? [])]
  actor.puff((bone) => (bone === 'Head' ? 0 : z.puff)).thin(z.faces ?? (z.gear ? 620 : 690), { dear })
  for (const [bone, draw] of gear) actor.wear(bone, draw)
  actor.finish({ paint: paint(z.ink, z.tear), lower: [{ target: z.gear ? 160 : 210, options: { dear, loose: true, border: 1 } }], shade: 0.6 })
  return grow(actor.bake(z.clips), z.scale ?? 1)
}

export const zombies = (downloads) => [
  ...Object.entries(DEAD).map(([name, z]) => [name, build(downloads, z)]),
  ['krampus', krampus(downloads)],
]

// ---- Krampus ----

const FUR = new Set(['coat', 'trousers', 'shirt', 'vest'])
function krampus(downloads) {
  const actor = new Actor({ scale: 0.505 })
  const hide = (p) => {
    const part = dress(p)
    return part === 'boots' ? 'hoof' : part === 'skin' && /Arm|Shoulder|Leg/.test(p.bone) ? 'fur' : FUR.has(part) ? 'fur' : part === 'hair' ? null : part
  }
  actor.take(join(downloads, MEN('punk')), hide)
  reshapeKrampus(actor)
  actor.thin(560, { dear: (bone) => (HANDS.test(bone) ? 0.35 : bone === 'Head' ? 1.4 : 1) })
  for (const [bone, draw] of krampusGear(actor)) actor.wear(bone, draw)
  const ink = { fur: 0x7a6656, skin: 0x7d6a5c, hands: 0x554840, hoof: 0x2c2622 }
  actor.finish({
    paint: ({ region, p, bone }) => {
      const blood = region === 'hands' ? 0.45 : bone === 'Head' && p[0] > 0.08 && p[1] < 0.8 ? 0.8 : 0
      const c = ink[region] ?? ink.fur
      const k = 0.7 + 0.5 * noise(p, 3)
      const mix = [16, 8, 0].map((s) => Math.round(((c >> s) & 255) * k * (1 - blood) + ((BLOOD >> s) & 255) * blood))
      return { color: (mix[0] << 16) | (mix[1] << 8) | mix[2], layer: region === 'fur' ? LAYER.needles : LAYER.plain }
    },
    lower: [],
    shade: 0.55,
  })
  // It never stands about, so standing borrows the walk
  const clips = STOMP(1.05).with(0, { same: 1, seconds: 2.4 }).map((c) => (c.frames ? { ...c, frames: Math.min(c.frames, 9 - (c.once ? 0 : 1)) } : c))
  return grow(actor.bake(clips), 3.2 / 1.1)
}
