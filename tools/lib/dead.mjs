// Builds one of the special dead from a list of what it's made of, and the poses they share.
import { join } from 'node:path'
import { Actor, turned } from './actor.mjs'
import { SHAMBLE, dear, eyes, grow, paint, wave } from './rot.mjs'

/** Hands at fixed places next to the chest: [forward, up, out], swaying a little. */
export const hands = (right, left, sway = 0.015) => ({
  reach: (t, at) => {
    const c = at('Chest')
    const hand = ([x, y, z], side, phase) => [c[0] + x + sway * wave(t, phase), c[1] + y + sway * wave(t, phase + 0.3), c[2] + side * z]
    return { R: hand(right, 1, 0), L: hand(left, -1, 0.45), elbows: { R: [-0.3, -0.7, 1], L: [-0.3, -0.7, -1] } }
  },
})
/** Both arms from one place to another and back, once. */
export const throwing = (from, to) => ({
  reach: (t, at) => {
    const c = at('Chest')
    const k = 0.5 - 0.5 * Math.cos(t * Math.PI * 2)
    const hand = (side) => [0, 1, 2].map((n) => c[n] + (from[n] * (1 - k) + to[n] * k) * (n === 2 ? side : 1))
    return { R: hand(1), L: hand(-1) }
  },
})
const [IDLE, WALK, , BITE, FALL] = SHAMBLE
/** Clips in the game's order from what stands still, walks, attacks and falls. */
export const moves = ({ idle = {}, walk = {}, bite = {}, fall = {} }) => [{ ...IDLE, ...idle }, { ...WALK, ...walk }, { same: 1, seconds: 0.8 }, { ...BITE, ...bite }, { ...FALL, ...fall }]

export const shriek = (name, local, t) => {
  if (name === 'Chest') local.q = turned(local.q, [1, 0, 0], -0.16)
  if (name === 'Head') local.q = turned(turned(local.q, [1, 0, 0], -0.32), [0, 0, 1], 0.12 * wave(t * 2))
}

const LOW = 228
/** The body, then what it wears, then as many far-off triangles as the gear leaves. What comes alone is always drawn
 * `near`: whole. */
export function build(downloads, k) {
  const actor = new Actor({ scale: 0.505 })
  for (const [file, pick] of k.parts) actor.take(join(downloads, file), (p) => (k.bald && p.material === 'Hair' ? null : pick(p)))
  if (k.puff) actor.puff((bone) => (bone === 'Head' ? 0 : k.puff))
  k.shape?.(actor)
  actor.thin(k.faces, { dear })
  if (k.skirt) actor.skirt(k.skirt)
  if (!k.noEyes) actor.wear('Head', eyes(k.glow, k.place ?? ((p) => p)), { low: false })
  for (const [bone, draw, options] of k.gear) actor.wear(bone, draw, options)
  if (k.hold) actor.hold(k.hold)
  const worn = actor.kits.reduce((n, kit) => n + (kit.low === false ? 0 : kit.mesh.idx.length / 3), 0)
  const inked = paint(k.ink, k.tear)
  actor.finish({ paint: (info) => inked(k.mark ? { ...info, region: k.mark(info.region, info.p) } : info), lower: k.near ? [] : [{ target: LOW - worn, options: { dear, loose: true, border: 1 } }], shade: 0.6 })
  return grow(actor.bake(k.clips), k.scale ?? 1)
}

