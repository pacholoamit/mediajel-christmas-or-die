// Every model that doesn't walk: built from code, given its shadows, and turned to face +X.
import { Mesh } from './lib/geo.mjs'
import { bakeShadows } from './lib/ao.mjs'
import { drone } from './models/drone.mjs'
import * as town from './models/town.mjs'
import * as valley from './models/valley.mjs'

/** Turning parts, things in flight and scattered props are drawn facing +X already. */
const FACING_X = ['nest_gun', 'frost_head', 'mortar_tube', 'flood_head', 'sentry_head']
const IN_THE_AIR = ['gift_bomb', 'shell', 'sleigh', 'drone']
const SHRINK = { tesla_tree: 0.9 }

function build(name, draw, { turn = false } = {}) {
  const m = new Mesh(name.length * 7 + name.charCodeAt(0))
  m.at({ ry: turn ? -Math.PI / 2 : 0, s: SHRINK[name] ?? 1 }, draw)
  const loose = FACING_X.includes(name) || IN_THE_AIR.includes(name)
  bakeShadows(m, { ground: !loose, reach: name === 'hq' ? 0.8 : 0.55, strength: loose ? 0.5 : 0.62 })
  return [name, { pos: m.pos, nor: m.nor, col: m.col, mat: m.mat, lods: [m.idx], anim: null }]
}

const PROPS = {
  pine_a: valley.pine_a, pine_b: valley.pine_b, rock: valley.rock, wreck: valley.wreck, container: valley.valleyContainer,
  crate: valley.supplies, pole: valley.pole, fire_barrel: valley.fire_barrel, ruin: valley.ruin,
  gift_bomb: valley.gift_bomb, shell: valley.shell, sleigh: valley.sleigh, drone,
}

/** All still models as [name, mesh]. */
export const still = () => [
  ...Object.entries(town).map(([name, draw]) => build(name, draw, { turn: !FACING_X.includes(name) })),
  ...Object.entries(PROPS).map(([name, draw]) => build(name, draw)),
]
