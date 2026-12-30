// The bosses. The dead reindeer of the team is in beasts.mjs. Bodies: Quaternius (CC0); the Colossus has only the bones.
import { turned } from './lib/actor.mjs'
import { build, hands, moves, shriek, throwing } from './lib/dead.mjs'
import { MEN, STOMP, WOMEN, between, hunch, lunge, noise, parts, wave } from './lib/rot.mjs'
import * as boss from './models/bosses.mjs'

const [, TREAD, , SMASH, TOPPLE] = STOMP(1)
/** Nobody ever sees a boss stand about, so standing borrows the walk. */
const heavy = ({ walk, bite, fall = {} }) => [{ same: 1, seconds: 2.4 }, { ...TREAD, frames: 8, ...walk }, { same: 1, seconds: 0.9 }, { ...SMASH, frames: 9, ...bite }, { ...TOPPLE, frames: 9, ...fall }]

/** The cleaver comes down from behind the shoulder while the hook swings along. */
const chop = {
  reach: (t, at) => {
    const c = at('Chest')
    const up = t < 0.45 ? t / 0.45 : Math.max(0, 1 - (t - 0.45) * 5)
    return { L: [c[0] + 0.28 - 0.26 * up, c[1] - 0.12 + 0.36 * up, c[2] - 0.17], R: [c[0] + 0.2 + 0.06 * wave(t), c[1] - 0.1, c[2] + 0.24] }
  },
}
const sweep = (name, local, t) => {
  if (name === 'Torso') local.q = turned(local.q, [0, 1, 0], 0.16 * wave(t))
  if (name === 'Chest') local.q = turned(local.q, [1, 0, 0], 0.1)
}

const isGory = (p) => p[0] > 0.06 && noise(p, 2.2) + between(p[1], 0.3, 0.62) * 0.3 > 0.6
/** Rolled-up sleeves, and an apron that has seen a long night. */
function butcherCloth(region, p) {
  if (region === 'coat' && Math.abs(p[2]) > 0.21) return 'skin'
  if (region !== 'apron' && !boss.isBib(p)) return region
  return isGory(p) ? 'gore' : 'apron'
}

const BOSSES = {
  butcher: {
    parts: [parts(MEN('adventurer'), /_(Body|Legs|Feet)/)], shape: boss.paunch, scale: 2.45, faces: 560, tear: 0.1, noEyes: true,
    ink: { skin: 0x9c8a74, coat: 0x6e1f1a, shirt: 0x6e1f1a, trousers: 0x2f2b29, apron: 0xa39478, gore: 0x5e1711, hands: 0x8e6b58 },
    mark: butcherCloth,
    skirt: { top: 0.55, bottom: 0.17, wide: [0.135, 0.13], flare: [0.17, 0.16], region: 'apron', seg: 12, rows: 4 },
    gear: [['Head', boss.sackHead], ['Hips', boss.hams], ['Wrist.R', boss.meatHook], ['Wrist.L', boss.cleaver]],
    clips: heavy({ walk: { bend: sweep, ...hands([0.26, -0.06, 0.2], [0.16, -0.2, 0.2], 0.03) }, bite: { bend: lunge(0.2), ...chop } }),
  },
  colossus: {
    parts: [[MEN('adventurer'), () => null]], scale: 4, faces: 0, noEyes: true, ink: {}, tear: 0, gear: boss.colossus(),
    clips: heavy({ walk: { seconds: 2, bend: hunch(0.14, 0.03), ...hands([0.1, -0.17, 0.33], [0.1, -0.17, 0.33], 0.04) }, bite: { seconds: 1.5, bend: lunge(0.3), ...throwing([0.26, -0.18, 0.2], [0.05, 0.3, 0.27]) }, fall: { seconds: 1.7 } }),
  },
  choir_queen: {
    parts: [parts(WOMEN('punk'), /Body|Legs|Feet/), parts(MEN('business'), /Head/)], bald: true, shape: boss.wail, scale: 2.25, faces: 300, tear: 0, glow: 255,
    ink: { skin: 0xb9b2bd, coat: 0xd8d0c0, vest: 0xd8d0c0, shirt: 0xd8d0c0, trousers: 0x3a3440, gown: 0x5b3474, hem: 0x5c0f14, stole: 0xd8c9a0, hands: 0xa9a2ad },
    skirt: { top: 0.64, bottom: 0.015, wide: [0.085, 0.09], flare: [0.31, 0.26], region: 'gown', seg: 12, rows: 4 }, mark: (region, p) => (region !== 'gown' ? region : p[1] < 0.13 ? 'hem' : p[0] > 0.05 && Math.abs(p[2]) < 0.05 ? 'stole' : region),
    gear: [['Head', boss.queenHead], ['Head', boss.candleCrown], ['Chest', boss.organPipes]],
    // She doesn't walk, she glides
    clips: heavy({ walk: { clip: 'Idle', seconds: 2.4, bend: hunch(0.02, 0.08), ...hands([0.17, -0.02, 0.2], [0.17, -0.02, 0.2], 0.03) }, bite: { seconds: 1.3, bend: shriek, ...throwing([0.16, 0.06, 0.2], [0.05, 0.24, 0.26]) } }),
  },
}

export const bosses = (downloads) => Object.entries(BOSSES).map(([name, b]) => [name, build(downloads, { ...b, near: true })])
