// The special dead, each told apart by its shape first and its colour second. Bodies: Quaternius (CC0).
import { turned } from './lib/actor.mjs'
import { build, hands, moves, shriek, throwing } from './lib/dead.mjs'
import { MEN, SHAMBLE, dear, eyes, grope, grow, hunch, lunge, paint, parts, santaHat, wave } from './lib/rot.mjs'
import * as kind from './models/kinds.mjs'

const waddle = (name, local, t) => {
  if (name === 'Torso') local.q = turned(local.q, [0, 0, 1], 0.09 * wave(t))
  if (name === 'Head') local.q = turned(local.q, [1, 0, 0], -0.1)
}
const FAT = hands([0.1, -0.13, 0.27], [0.1, -0.13, 0.27])
/** The head goes back, then forward with everything it has. */
const spitting = (name, local, t) => {
  const k = t < 0.45 ? -t / 0.45 : t < 0.65 ? -1 + (t - 0.45) * 12 : Math.max(0, 1.4 - (t - 0.65) * 4)
  if (name === 'Torso' || name === 'Chest') local.q = turned(local.q, [1, 0, 0], 0.16 + 0.22 * k)
  if (name === 'Neck') local.q = turned(local.q, [1, 0, 0], 0.3 * k)
}
// The shield follows the left hand in every clip, and lies on its face when its owner does.
const place = ([x, y, z], pitch) => [Math.cos(pitch), Math.sin(pitch), 0, 0, -Math.sin(pitch), Math.cos(pitch), 0, 0, 0, 0, 1, 0, x, y, z, 1]
const guarded = (club, push = () => 0) => {
  const prop = (t, at) => { const c = at('Chest'); return place([c[0] + 0.2 + push(t), 0.46 + 0.008 * wave(t), c[2] - 0.05], 0.04) }
  return { prop, reach: (t, at) => ({ R: club(t, at('Chest')), L: prop(t, at).slice(12, 15).map((v, k) => v + [-0.03, 0.04, 0][k]) }) }
}
const DROPPED = {
  prop: (t, at) => {
    const k = Math.min(1, t * 1.8)
    return place([at('Chest')[0] + 0.2 + 0.2 * k, 0.46 * (1 - k * k) + 0.03, -0.05], 0.04 - k * 1.55)
  },
}
const swingUp = (t) => (t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) * 5))

const KINDS = {
  bloater: {
    parts: [parts(MEN('business'), /./)], bald: true, shape: kind.bloat, scale: 1.16, faces: 470, tear: 0.24, glow: 90,
    ink: { skin: 0xa3a45c, coat: 0x6f6a58, shirt: 0xb9b08e, trousers: 0x4a4740 }, mark: (region, p) => (kind.isBelly(p) ? 'skin' : region),
    gear: [['Torso', kind.boils]],
    clips: moves({ idle: { bend: waddle, ...FAT }, walk: { seconds: 1.7, bend: waddle, ...FAT }, bite: { seconds: 1, bend: lunge(0.12), ...throwing([0.12, 0.02, 0.27], [0.3, -0.06, 0.12]) }, fall: { seconds: 1 } }),
  },
  spitter: {
    parts: [parts(MEN('punk'), /./)], shape: kind.stretchNeck, scale: 1.06, faces: 500, tear: 0.4, noEyes: true,
    ink: { skin: 0x7fa6ba, coat: 0x3f6274, vest: 0x375364, shirt: 0x5f8494, trousers: 0x33424c },
    gear: [['Head', kind.spitterHead], ['Neck', kind.throat], ['Chest', kind.icicles]],
    clips: moves({ idle: { bend: hunch(0.24, 0.1) }, walk: { bend: hunch(0.26, 0.15), ...grope({ out: 0.12, drop: 0.24, apart: 0.12, sway: 0.03 }) }, bite: { seconds: 1.1, bend: spitting, ...throwing([-0.02, -0.2, 0.16], [-0.12, -0.16, 0.2]) } }),
  },
  caroler: {
    parts: [parts(MEN('business'), /./)], bald: true, shape: kind.singing, faces: 420, tear: 0.12, glow: 230,
    ink: { skin: 0xa8a294, coat: 0xb57f22, shirt: 0xb57f22, trousers: 0x3a3026 },
    skirt: { top: 0.62, bottom: 0.09, wide: [0.1, 0.115], flare: [0.175, 0.165], region: 'coat', seg: 10 },
    gear: [['Head', kind.singerHead], ['Chest', kind.cape(0xa8741e)], ['Wrist.R', kind.bell, { low: false }]],
    clips: moves({ idle: { bend: hunch(0.05, 0.12) }, walk: { bend: hunch(0.06, 0.12), ...hands([0.17, -0.06, 0.1], [0.14, -0.14, 0.07]) }, bite: { seconds: 0.9, bend: shriek, ...throwing([0.14, 0.12, 0.22], [0.06, 0.2, 0.27]) } }),
  },
  riot_santa: {
    parts: [parts(MEN('business'), /./)], bald: true, scale: 1.12, puff: 0.022, faces: 380, tear: 0.08,
    ink: { skin: 0x9a9f86, coat: 0xb3190f, shirt: 0xb3190f, tie: 0xb3190f, trousers: 0x8e1610, trim: 0xd6cebf },
    skirt: { top: 0.54, bottom: 0.3, wide: [0.105, 0.11], flare: [0.135, 0.135], region: 'coat', seg: 10, rows: 3 }, mark: (region, p) => (region === 'coat' && p[1] < 0.32 ? 'trim' : region),
    gear: [['Head', santaHat], ['Head', kind.beard], ['Hips', kind.santaBelt], ['Wrist.R', kind.cane, { low: false }]], hold: kind.shield,
    clips: moves({
      idle: { bend: hunch(0.08, 0.05), ...guarded((t, c) => [c[0] + 0.08, c[1] - 0.14, c[2] + 0.19]) },
      walk: { seconds: 1.4, bend: hunch(0.1, 0.05), ...guarded((t, c) => [c[0] + 0.1 + 0.03 * wave(t), c[1] - 0.1, c[2] + 0.19]) },
      bite: { seconds: 0.95, bend: lunge(0.14), ...guarded((t, c) => [c[0] + 0.24 - 0.2 * swingUp(t), c[1] - 0.06 + 0.24 * swingUp(t), c[2] + 0.17], (t) => 0.05 * swingUp((t + 0.5) % 1)) },
      fall: DROPPED,
    }),
  },
  tunneler: {
    parts: [parts(MEN('worker'), /Body|Legs|Feet/), parts(MEN('business'), /Head/)], bald: true, shape: kind.dig, faces: 375, tear: 0.35, glow: 60,
    ink: { skin: 0xab8d7c, coat: 0x4c3a2a, vest: 0x3b2d21, trousers: 0x3a2f26, hands: 0x8a6d5c, boots: 0x241c16 },
    gear: [['Head', kind.minerHelmet], ['Chest', kind.clods, { low: false }], ['Wrist.R', kind.diggers(1)], ['Wrist.L', kind.diggers(-1)]],
    clips: moves({ idle: { bend: hunch(0.42, 0.1), ...hands([0.2, -0.3, 0.13], [0.2, -0.3, 0.13]) }, walk: { bend: hunch(0.46, 0.06), ...grope({ out: 0.24, drop: 0.24, apart: 0.12, sway: 0.07, lag: 0.5 }) }, bite: { seconds: 0.7, bend: lunge(0.4) } }),
  },
  grave_elf: {
    parts: [parts(MEN('adventurer'), /_(Body|Legs|Feet)/), parts(MEN('business'), /Head/)], bald: true, shape: kind.elfin, scale: 0.8, faces: 430, tear: 0.2, glow: 180,
    ink: { skin: 0x8f9c72, coat: 0x2c7238, shirt: 0x2c7238, trousers: 0x9a3a2a, boots: 0x5a4020 }, place: (p) => [0.045 + (p[0] - 0.045) * 1.28, 0.775 + (p[1] - 0.775) * 1.22, p[2] * 1.28],
    skirt: { top: 0.53, bottom: 0.34, wide: [0.09, 0.095], flare: [0.15, 0.15], region: 'coat', seg: 8 },
    gear: [['Head', kind.elfHead], ['Chest', kind.shovel, { low: false }], ['Wrist.L', kind.lantern]],
    clips: moves({ idle: { bend: hunch(0.12, 0.2), ...hands([0.08, -0.2, 0.13], [0.2, 0.0, 0.1]) }, walk: { seconds: 0.9, bend: hunch(0.14, 0.2), ...hands([0.1, -0.16, 0.13], [0.21, 0.02, 0.1], 0.03) }, bite: { seconds: 1.2, bend: hunch(-0.12, 0.1), ...throwing([0.16, 0.0, 0.14], [0.1, 0.2, 0.16]) } }),
  },
}

export const kinds = (downloads) => Object.entries(KINDS).map(([name, k]) => [name, build(downloads, k)])
