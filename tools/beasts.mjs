// The dead reindeer: a CC0 stag by Quaternius, thinned, flayed and given antlers made here.
import { join } from 'node:path'
import { Actor } from './lib/actor.mjs'
import { LAYER } from './lib/geo.mjs'
import { BLOOD, grow, noise } from './lib/rot.mjs'
import { antlers, brokenLights, ribs, stare } from './models/antlers.mjs'
import { collarBells, harness } from './models/bosses.mjs'

const HIDES = { 'Material.003': 'pale', Material: 'hide', 'Material.010': 'hide', 'Material.001': 'dark', 'Material.011': null }
const GAIT = [
  { clip: 'Idle_Headlow', frames: 8, seconds: 3.3 },
  { clip: 'Walk', frames: 8, seconds: 1.15 },
  { clip: 'Gallop', frames: 8, seconds: 0.5 },
  { clip: 'Attack_Headbutt', frames: 8, seconds: 0.8 },
  { clip: 'Death', frames: 9, seconds: 1.05, once: true },
]

const isFlank = (p) => p[0] > -0.13 && p[0] < 0.2 && p[1] > 0.42 && p[1] < 0.66 && Math.abs(p[2]) > 0.075
const isSkull = (p) => p[0] > 0.535

function paint(ink) {
  return ({ region, p, n }) => {
    const part = isFlank(p) ? 'flesh' : isSkull(p) ? 'skull' : region
    const blood = part === 'flesh' ? 0.35 : part === 'skull' ? Math.max(0, noise(p, 3) - 0.55) * 1.3 : Math.max(0, noise(p, 1.7) - 0.62) * 1.6
    const k = (0.72 + 0.4 * noise(p, 2.6)) * (0.92 + 0.14 * Math.max(0, n[1]))
    const [r, g, b] = [16, 8, 0].map((s) => Math.min(255, Math.round(((ink[part] >> s) & 255) * k * (1 - blood) + ((BLOOD >> s) & 255) * blood)))
    return { color: (r << 16) | (g << 8) | b, layer: part === 'flesh' || part === 'skull' ? LAYER.plain : LAYER.needles }
  }
}

const dear = (bone) => (bone === 'Head' ? 1.8 : /Leg|Shoulder/.test(bone) ? 1.1 : 1)

function build(downloads, { ink, faces, gear, scale = 1 }) {
  const actor = new Actor({ scale: 0.225 })
  actor.take(join(downloads, 'quaternius-animals/stag.glb'), (p) => HIDES[p.material]).thin(faces, { dear })
  for (const [bone, draw, options] of gear) actor.wear(bone, draw, options)
  const worn = actor.kits.reduce((n, kit) => n + (kit.low === false ? 0 : kit.mesh.idx.length / 3), 0)
  actor.finish({ paint: paint(ink), lower: [{ target: 228 - worn, options: { dear, loose: true, border: 1 } }], shade: 0.6 })
  return grow(actor.bake(GAIT), scale)
}

const RAM = {
  faces: 350, ink: { hide: 0x6b4f3a, pale: 0x8d7a62, dark: 0x2e241d, flesh: 0x6d1f18, skull: 0xc9bea3 },
  gear: [['Head', antlers({ color: 0x9d8a6b })], ['Head', stare(0xff3a20), { low: false }], ['Head', brokenLights, { low: false }], ['Torso2', ribs, { low: false }]],
}

/** One of the eight in harness: bigger, frozen white, with cold eyes. */
const TEAM = {
  faces: 400, scale: 1.4, ink: { hide: 0x8d9298, pale: 0xb4b9bb, dark: 0x33343a, flesh: 0x7a2a26, skull: 0xd4cdb8 },
  gear: [['Head', antlers({ color: 0x6f675c })], ['Head', stare(0x74e4ff), { low: false }], ['Torso2', harness, { low: false }], ['Neck1', collarBells, { low: false }]],
}

export const beasts = (downloads) => [['ram', build(downloads, RAM)], ['dead_reindeer', build(downloads, TEAM)]]
