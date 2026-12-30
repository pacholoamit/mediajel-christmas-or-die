// Made-up bodies for the tests: tubes for limbs, with the bones, part names, materials and clips that the builders look
// for in the downloads. So the tests build the whole pack on a computer that has none of the downloads.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { GlbWriter } from './glb-writer.mjs'

const X = 0, Y = 1, Z = 2
const FRONT = 3
const turn = (axis, angle) => [0, 1, 2].map((k) => (k === axis ? Math.sin(angle / 2) : 0)).concat(Math.cos(angle / 2))

// ---- Skeletons: [bone, the bone it hangs on, where it is] ----

const arm = (side, s) => [
  [`Shoulder.${side}`, 'Chest', [s * 0.1, 1.41, 0.07]], [`UpperArm.${side}`, `Shoulder.${side}`, [s * 0.17, 1.41, 0.07]],
  [`LowerArm.${side}`, `UpperArm.${side}`, [s * 0.42, 1.41, 0.07]], [`Wrist.${side}`, `LowerArm.${side}`, [s * 0.66, 1.41, 0.07]],
  [`Middle1.${side}`, `Wrist.${side}`, [s * 0.74, 1.41, 0.07]],
]
const leg = (side, s) => [
  [`UpperLeg.${side}`, 'Hips', [s * 0.1, 0.94, 0.05]], [`LowerLeg.${side}`, `UpperLeg.${side}`, [s * 0.1, 0.5, 0.05]],
  [`Foot.${side}`, `LowerLeg.${side}`, [s * 0.1, 0.08, 0.03]],
]
const PERSON_BONES = [
  ['Body', null, [0, 0, 0]], ['Hips', 'Body', [0, 0.92, 0.05]], ['Abdomen', 'Hips', [0, 1.0, 0.05]], ['Torso', 'Abdomen', [0, 1.12, 0.05]],
  ['Chest', 'Torso', [0, 1.34, 0.06]], ['Neck', 'Chest', [0, 1.48, 0.06]], ['Head', 'Neck', [0, 1.56, 0.06]],
  ...arm('L', 1), ...arm('R', -1), ...leg('L', 1), ...leg('R', -1),
]
const stagLeg = (end, side, s, z) => [
  [`${end}UpperLeg.${side}`, 'Torso', [s * 0.35, 2.1, z]], [`${end}LowerLeg.${side}`, `${end}UpperLeg.${side}`, [s * 0.35, 1.1, z]],
]
const STAG_BONES = [
  ['Body', null, [0, 0, 0]], ['Torso', 'Body', [0, 2.4, -0.6]], ['Torso2', 'Torso', [0, 2.4, 0.1]], ['Neck1', 'Torso2', [0, 2.5, 1.4]], ['Head', 'Neck1', [0, 3.8, 2.1]],
  ...stagLeg('Front', 'L', 1, 1.1), ...stagLeg('Front', 'R', -1, 1.1), ...stagLeg('Back', 'L', 1, -1.1), ...stagLeg('Back', 'R', -1, -1.1),
]

// ---- Shapes: rings along an axis, [how far along, [half width, half depth], the bones that pull, how strongly] ----

/** A closed tube. `centre` is where the axis crosses 0, `paint(row, column)` names the material of a side. */
function tube(axis, centre, rings, seg, paint) {
  const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
  const points = [], pulls = [], tris = []
  for (const [along, half, ...bones] of rings) {
    for (let i = 0; i < seg; i++) {
      const p = [...centre], a = (i / seg) * Math.PI * 2
      p[axis] += along
      p[u] += Math.cos(a) * half[0]
      p[v] += Math.sin(a) * half[1]
      points.push(p)
      pulls.push(bones)
    }
  }
  const side = (j, i) => [j * seg + i, j * seg + ((i + 1) % seg), (j + 1) * seg + ((i + 1) % seg), (j + 1) * seg + i]
  for (let j = 0; j + 1 < rings.length; j++) {
    for (let i = 0; i < seg; i++) {
      const [a, b, c, d] = side(j, i)
      tris.push([[a, b, c], paint(j, i)], [[a, c, d], paint(j, i)])
    }
  }
  const last = (rings.length - 1) * seg
  for (let i = 2; i < seg; i++) tris.push([[0, i, i - 1], paint(0, i)], [[last, last + i - 1, last + i], paint(rings.length - 2, i)])
  // Rings that run against their axis would come out inside out
  return { points, pulls, tris: rings[1][0] > rings[0][0] ? tris : tris.map(([t, m]) => [[t[0], t[2], t[1]], m]) }
}

const half = (a, b) => [[a, 0.5], [b, 0.5]]
const whole = (a) => [[a, 1]]

// Round the y axis a ring starts at +z and goes on to +x, so the front is at 0
const trunk = (paint) => tube(Y, [0, 0, 0.06], [
  [0.98, [0.11, 0.15], ...whole('Hips')], [1.06, [0.12, 0.16], ...half('Hips', 'Abdomen')], [1.14, [0.12, 0.16], ...whole('Torso')], [1.24, [0.125, 0.18], ...half('Torso', 'Chest')],
  [1.34, [0.125, 0.23], ...whole('Chest')], [1.42, [0.11, 0.22], ...whole('Chest')], [1.49, [0.075, 0.1], ...half('Chest', 'Neck')], [1.55, [0.065, 0.065], ...whole('Neck')],
], 12, paint)
const skull = (paint) => tube(Y, [0, 0, 0.06], [
  [1.52, [0.06, 0.05], ...whole('Head')], [1.58, [0.1, 0.08], ...whole('Head')], [1.64, [0.115, 0.1], ...whole('Head')], [1.7, [0.12, 0.11], ...whole('Head')],
  [1.76, [0.115, 0.11], ...whole('Head')], [1.82, [0.09, 0.09], ...whole('Head')], [1.86, [0.03, 0.03], ...whole('Head')],
], 12, paint)
const sleeve = (side, s, paint) => tube(X, [0, 1.41, 0.07], [
  [0.15, [0.065, 0.065], ...half('Chest', `UpperArm.${side}`)], [0.28, [0.055, 0.055], ...whole(`UpperArm.${side}`)], [0.42, [0.05, 0.05], ...half(`UpperArm.${side}`, `LowerArm.${side}`)],
  [0.54, [0.045, 0.045], ...whole(`LowerArm.${side}`)], [0.66, [0.035, 0.035], ...half(`LowerArm.${side}`, `Wrist.${side}`)], [0.74, [0.025, 0.045], ...whole(`Wrist.${side}`)], [0.84, [0.015, 0.035], ...whole(`Middle1.${side}`)],
].map(([along, ...rest]) => [s * along, ...rest]), 8, paint)
const trouser = (side, s, paint) => tube(Y, [s * 0.1, 0, 0.05], [
  [1.02, [0.1, 0.085], ...whole('Hips')], [0.9, [0.09, 0.085], ...half('Hips', `UpperLeg.${side}`)], [0.7, [0.08, 0.075], ...whole(`UpperLeg.${side}`)], [0.5, [0.065, 0.06], ...half(`UpperLeg.${side}`, `LowerLeg.${side}`)],
  [0.3, [0.06, 0.055], ...whole(`LowerLeg.${side}`)], [0.13, [0.055, 0.05], ...whole(`LowerLeg.${side}`)],
], 7, paint)
const shoe = (side, s, paint) => tube(Z, [s * 0.1, 0.07, 0], [
  [-0.02, [0.045, 0.07], ...whole(`Foot.${side}`)], [0.1, [0.05, 0.07], ...whole(`Foot.${side}`)], [0.22, [0.05, 0.07], ...whole(`Foot.${side}`)], [0.28, [0.03, 0.05], ...whole(`Foot.${side}`)],
], 8, paint)

/** `front` is how many columns of a ring of 12 to each side of the middle count as its front. */
const stripes = (coat, shirt, tie) => (_, i) => {
  const off = Math.min(i, 11 - i)
  return off < 1 ? tie : off < FRONT ? shirt : coat
}
const face = (skin, hair) => (j, i) => (j > 3 || Math.min(i, 11 - i) > FRONT ? hair : skin)
/** Something small in front of the forehead, which most builders leave out. */
const brows = (paint) => tube(X, [0, 1.71, 0.17], [[-0.05, [0.01, 0.02], ...whole('Head')], [0.05, [0.01, 0.02], ...whole('Head')]], 4, paint)
const upTo = (row, one, other) => (j) => (j < row ? one : other)

const person = ({ name, coat, sleeves = coat[0], legs, feet, head }) => [
  [`${name}_Body`, trunk(stripes(...coat))], [`${name}_Body`, sleeve('L', 1, upTo(4, sleeves, 'Skin'))], [`${name}_Body`, sleeve('R', -1, upTo(4, sleeves, 'Skin'))],
  [`${name}_Legs`, trouser('L', 1, upTo(2, ...legs))], [`${name}_Legs`, trouser('R', -1, upTo(2, ...legs))],
  [`${name}_Feet`, shoe('L', 1, () => feet)], [`${name}_Feet`, shoe('R', -1, () => feet)], [`${name}_Head`, skull(face(...head))], [`${name}_Head`, brows(() => head[2])],
]

const hoof = (end, side, s, z) => ['Stag', tube(Y, [s * 0.35, 0, z], [
  [2.2, [0.2, 0.16], ...whole('Torso')], [1.6, [0.14, 0.12], ...whole(`${end}UpperLeg.${side}`)], [1.1, [0.1, 0.09], ...half(`${end}UpperLeg.${side}`, `${end}LowerLeg.${side}`)],
  [0.3, [0.08, 0.08], ...whole(`${end}LowerLeg.${side}`)], [0, [0.09, 0.09], ...whole(`${end}LowerLeg.${side}`)],
], 6, upTo(3, 'Material', 'Material.001'))]
const stag = () => [
  ['Stag', tube(Z, [0, 2.35, 0], [
    [-1.6, [0.2, 0.25], ...whole('Torso')], [-1.1, [0.45, 0.5], ...whole('Torso')], [-0.4, [0.5, 0.5], ...half('Torso', 'Torso2')], [0.3, [0.5, 0.5], ...whole('Torso2')],
    [1, [0.5, 0.55], ...whole('Torso2')], [1.5, [0.25, 0.35], ...half('Torso2', 'Neck1')],
  ], 12, (_, i) => (i > 5 ? 'Material.003' : 'Material'))],
  ['Stag', tube(Y, [0, 0, 1.75], [[2.3, [0.4, 0.3], ...whole('Neck1')], [3, [0.3, 0.22], ...whole('Neck1')], [3.6, [0.3, 0.2], ...half('Neck1', 'Head')]], 8, () => 'Material.010')],
  ['Stag', tube(Z, [0, 3.8, 0], [[1.6, [0.2, 0.2], ...whole('Head')], [2.1, [0.3, 0.3], ...whole('Head')], [2.6, [0.22, 0.2], ...whole('Head')], [3, [0.12, 0.12], ...whole('Head')]], 10, upTo(2, 'Material.003', 'Material.011'))],
  hoof('Front', 'L', 1, 1.1), hoof('Front', 'R', -1, 1.1), hoof('Back', 'L', 1, -1.1), hoof('Back', 'R', -1, -1.1),
]

// ---- Clips: for each bone the turns it goes through, evenly spread over the seconds ----

const still = (q) => [q, q]
const sway = (axis, size, from = 0) => [0, 1, 0, -1, 0].map((k) => turn(axis, from + k * size))
const arms = (down) => ({ 'UpperArm.L': still(turn(Z, -down)), 'UpperArm.R': still(turn(Z, down)) })
const POINTING = { 'UpperArm.L': still(turn(Z, -1.3)), 'UpperArm.R': still(turn(Y, 1.45)) }
const stride = (size) => ({ 'UpperLeg.L': sway(X, size), 'UpperLeg.R': sway(X, -size), 'LowerLeg.L': sway(X, size / 2, size / 2), 'LowerLeg.R': sway(X, -size / 2, size / 2) })
/** Over backwards, down to the ground. */
const FALL = { Body: [turn(X, 0), turn(X, -0.8), turn(X, -Math.PI / 2)] }
const PERSON_CLIPS = {
  Idle: [2, { ...arms(1.3), Abdomen: still(turn(X, 0.16)), Chest: sway(X, 0.03) }], Walk: [1, { ...arms(1.3), ...stride(0.5) }], Run: [0.6, { ...arms(1), ...stride(0.8) }], Death: [1, { ...arms(0.9), ...FALL }],
  Idle_Gun: [2, { ...POINTING, Chest: sway(X, 0.02) }], Idle_Gun_Pointing: [1, POINTING], Idle_Gun_Shoot: [0.5, { ...POINTING, Chest: sway(X, 0.05) }],
}
const trot = (size) => ({ 'FrontUpperLeg.L': sway(X, size), 'FrontUpperLeg.R': sway(X, -size), 'BackUpperLeg.L': sway(X, -size), 'BackUpperLeg.R': sway(X, size) })
const STAG_CLIPS = {
  Idle_Headlow: [3, { Neck1: sway(X, 0.05, 0.2) }], Walk: [1, trot(0.4)], Gallop: [0.5, trot(0.8)], Attack_Headbutt: [0.8, { Neck1: sway(X, 0.3, 0.2) }],
  Death: [1, { Body: [turn(Z, 0), turn(Z, 0.9), turn(Z, Math.PI / 2)] }],
}

// ---- Files ----

function addSkeleton(glb, bones) {
  const at = new Map(bones.map(([name, , place]) => [name, place]))
  const index = new Map(bones.map(([name], i) => [name, i]))
  glb.json.nodes = bones.map(([name, up, place]) => {
    const children = bones.flatMap(([, parent], i) => (parent === name ? [i] : []))
    return { name, translation: up ? place.map((v, k) => v - at.get(up)[k]) : place, ...(children.length && { children }) }
  })
  const away = bones.map(([, , [x, y, z]]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1])
  glb.json.skins.push({ joints: bones.map((_, i) => i), inverseBindMatrices: glb.store(away, 'MAT4') })
  return index
}

const four = (list) => [0, 1, 2, 3].map((k) => list[k] ?? 0)
function addPart(glb, bone, [name, { points, pulls, tris }]) {
  const attributes = {
    POSITION: glb.store(points, 'VEC3'), JOINTS_0: glb.store(pulls.map((p) => four(p.map(([b]) => bone.get(b)))), 'VEC4', Uint8Array),
    WEIGHTS_0: glb.store(pulls.map((p) => four(p.map(([, w]) => w))), 'VEC4'), TEXCOORD_0: glb.store(points.map(([x, y]) => [x, y]), 'VEC2'),
  }
  const primitives = [...new Set(tris.map(([, m]) => m))].map((material) => ({
    attributes, material: glb.material(material), indices: glb.store(tris.filter(([, m]) => m === material).flatMap(([t]) => t), 'SCALAR', Uint16Array),
  }))
  glb.json.nodes.push({ name, mesh: glb.json.meshes.push({ primitives }) - 1, skin: 0 })
}

function addClip(glb, bone, [name, [seconds, turns]]) {
  const samplers = Object.values(turns).map((keys) => ({ input: glb.store(keys.map((_, i) => (i / (keys.length - 1)) * seconds), 'SCALAR'), output: glb.store(keys, 'VEC4') }))
  const channels = Object.keys(turns).map((b, sampler) => ({ sampler, target: { node: bone.get(b), path: 'rotation' } }))
  glb.json.animations.push({ name: `Armature|${name}`, samplers, channels })
}

function puppet(bones, parts, clips) {
  const glb = new GlbWriter()
  const bone = addSkeleton(glb, bones)
  for (const part of parts) addPart(glb, bone, part)
  for (const clip of Object.entries(clips)) addClip(glb, bone, clip)
  return glb.bytes()
}

const PEOPLE = {
  'men/business': { name: 'Suit', coat: ['Suit', 'White', 'Tie'], legs: ['Suit', 'Suit'], feet: 'Black', head: ['Skin', 'Hair', 'Eyebrows'] },
  'men/punk': { name: 'Punk', coat: ['Black', 'White', 'White'], sleeves: 'Skin', legs: ['LightBlue', 'Skin'], feet: 'Black', head: ['Skin', 'Red', 'Eyebrows'] },
  'men/worker': { name: 'Worker', coat: ['LightBrown', 'Worker_Vest', 'Worker_Yellow'], legs: ['Brown', 'Brown2'], feet: 'Grey', head: ['Skin', 'Worker_Yellow', 'Eye'] },
  'men/swat': { name: 'Swat', coat: ['Swat', 'Swat_Black', 'Swat_Black'], legs: ['Swat', 'Swat_Black'], feet: 'Swat_Black', head: ['Swat', 'Swat_Black', 'Visor'] },
  'men/adventurer': { name: 'Adventurer', coat: ['Green', 'LightGreen', 'LightGreen'], legs: ['Brown', 'Brown2'], feet: 'Grey', head: ['Skin', 'Hair', 'Eyebrows'] },
  'women/punk': { name: 'Punk', coat: ['Pink', 'Black', 'Black'], sleeves: 'Skin', legs: ['Black', 'Skin'], feet: 'Black', head: ['Skin', 'Pink', 'Hair_Brown'] },
}

/** One person's file, as bytes. */
export const personGlb = (who = 'men/business') => puppet(PERSON_BONES, person(PEOPLE[who]), PERSON_CLIPS)

/** Everything build-pack.mjs asks for, in a folder like the downloads'. */
export function writeDownloads(folder) {
  const put = (name, bytes) => {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), bytes)
  }
  for (const who of Object.keys(PEOPLE)) put(`quaternius-${who}.glb`, personGlb(who))
  put('quaternius-animals/stag.glb', puppet(STAG_BONES, stag(), STAG_CLIPS))
}
