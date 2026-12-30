// Checks web/pack.json, web/pack.bin and web/textures against the contract. Prints every fault and exits 1 if there is one.
//   node tools/check-pack.mjs [web folder]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ALSO, BOSSES, CLIPS, MESHES, PEOPLE, TEXTURES, ZOMBIES } from './lib/ids.mjs'

const web = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'web')
// Raised by the team lead, step by step, as people, kinds and bosses came in. The page as a whole may have 16 MB.
const PACK_LIMIT = 8e6
const TEXTURE_LIMIT = 3.5e6
const STRIDE = 24

/** Largest half-width of a footprint and the range its height must fall in. */
const SIZES = {
  hq: [2.05, 3.8, 4.6], bunkhouse: [1.05, 1.6, 2.2], accounts: [1.05, 1.6, 2.3], generator: [1.05, 1.6, 2.2], armory: [1.05, 1.6, 2.2],
  wall: [0.51, 1.1, 1.35], gate: [0.51, 1.1, 1.5], gun_nest: [1.05, 0.6, 1.1], frost_cannon: [1.05, 0.8, 1.6], mortar_pit: [1.1, 0.4, 1.1],
  tesla_tree: [1.05, 2.4, 3.4], floodlight: [0.52, 1.6, 2.1], sentry: [0.52, 0.6, 1],
}
const TRIANGLES = { zombie: [700, 230], people: 2000, still: 2500 }
/** Models whose front must reach further along +X than their back reaches along -X. */
const POINTING = ['nest_gun', 'frost_head', 'mortar_tube', 'sentry_head', 'sleigh']

const faults = []
const expect = (ok, text) => ok || faults.push(text)

const pack = JSON.parse(readFileSync(join(web, 'pack.json'), 'utf8'))
const bin = readFileSync(join(web, 'pack.bin'))

function indicesOf(range) {
  return Array.from({ length: range.count }, (_, i) => bin.readUInt32LE(pack.indices.offset + (range.first + i) * 4))
}

function vertexOf(i) {
  const at = pack.vertices.offset + i * STRIDE
  return {
    p: [0, 4, 8].map((k) => bin.readFloatLE(at + k)), n: [12, 13, 14].map((k) => bin.readInt8(at + k) / 127),
    glow: bin[at + 19], layer: bin[at + 20],
  }
}

function boundsOf(points) {
  const axis = (k, pick) => points.reduce((a, p) => pick(a, p[k]), pick === Math.min ? Infinity : -Infinity)
  return { lo: [0, 1, 2].map((k) => axis(k, Math.min)), hi: [0, 1, 2].map((k) => axis(k, Math.max)) }
}

function checkRange(name, m, range) {
  expect(range.count > 0 && range.count % 3 === 0, `${name}: ${range.count} indices is not whole triangles`)
  if (range.first + range.count > pack.indices.count) return expect(false, `${name}: indices run past the end`)
  const stray = indicesOf(range).filter((i) => i < m.base || i >= m.base + m.verts)
  expect(stray.length === 0, `${name}: ${stray.length} indices point outside its vertices`)
}

function checkVertices(name, m) {
  const all = Array.from({ length: m.verts }, (_, i) => vertexOf(m.base + i))
  expect(all.every((v) => v.p.every(Number.isFinite)), `${name}: a position is not a number`)
  expect(all.every((v) => Math.abs(Math.hypot(...v.n) - 1) < 0.1), `${name}: a normal is not of length 1`)
  expect(all.every((v) => v.layer < TEXTURES.length), `${name}: a texture layer does not exist`)
  return all
}

/** Triangles must face the way their corner normals do. */
function checkWinding(name, m, all) {
  const idx = indicesOf(m).map((i) => all[i - m.base])
  let wrong = 0
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = idx.slice(i, i + 3)
    const [u, v] = [b, c].map((q) => q.p.map((x, k) => x - a.p[k]))
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const mean = [0, 1, 2].map((k) => a.n[k] + b.n[k] + c.n[k])
    if (n[0] * mean[0] + n[1] * mean[1] + n[2] * mean[2] < -1e-7) wrong++
  }
  expect(wrong <= idx.length / 3 / 20, `${name}: ${wrong} of ${idx.length / 3} triangles face inwards`)
}

function checkSize(name, { lo, hi }) {
  if (!SIZES[name]) return
  const [half, low, high] = SIZES[name]
  expect(Math.max(-lo[0], -lo[2], hi[0], hi[2]) <= half, `${name}: wider than its cells (${[...lo, ...hi].map((v) => v.toFixed(2))})`)
  expect(hi[1] >= low && hi[1] <= high, `${name}: ${hi[1].toFixed(2)} tall, expected ${low} to ${high}`)
  expect(Math.abs(lo[1]) < 0.06, `${name}: does not stand on the ground (${lo[1].toFixed(2)})`)
}

/** Walls must fill their cell to the edge on all four sides, so that neighbours meet. */
function checkJoins({ lo, hi }) {
  const reach = [-lo[0], -lo[2], hi[0], hi[2]]
  expect(reach.every((v) => v > 0.495), `wall: leaves a gap to its neighbours (${reach.map((v) => v.toFixed(3))})`)
}

function checkFront(name, all, { lo, hi }) {
  if (POINTING.includes(name)) expect(hi[0] > -lo[0], `${name}: does not point along +X`)
  if (name !== 'hq') return
  const lit = all.filter((v) => v.glow > 0)
  expect(lit.filter((v) => v.p[0] > 0).length > lit.length * 0.6, 'hq: its lights and sign are not on +X')
}

function frameOf(m, frame) {
  const at = m.anim.offset + frame * m.verts * 8
  return Array.from({ length: m.verts }, (_, i) => [0, 1, 2].map((k) => (bin.readInt16LE(at + i * 8 + k * 2) / 32767) * m.anim.scale[k] + m.anim.bias[k]))
}

/** How far the average point moves between two frames. */
const step = (a, b) => a.reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - b[i][k])), 0) / a.length

/** A clip that repeats must end where it begins. */
function checkLoop(name, m, i) {
  const c = m.anim.clips[i]
  expect(c.frames >= 8 && c.frames <= 16 && c.fps > 0, `${name} ${CLIPS[i]}: ${c.frames} frames at ${c.fps}`)
  if (CLIPS[i] === 'fall') return
  const frames = Array.from({ length: c.frames }, (_, k) => frameOf(m, c.first + k))
  const steps = frames.map((f, k) => step(f, frames[(k + 1) % c.frames]))
  const usual = Math.max(...steps.slice(0, -1))
  expect(steps.at(-1) <= usual * 1.6 + 0.004, `${name} ${CLIPS[i]}: jumps when it starts again (${steps.at(-1).toFixed(3)} against ${usual.toFixed(3)})`)
}

function checkAnimation(name, m) {
  if (!m.anim) return expect(false, `${name}: has no animation`)
  const { clips, offset } = m.anim, before = faults.length
  expect(clips.length === CLIPS.length, `${name}: ${clips.length} clips instead of ${CLIPS.length}`)
  const total = clips.reduce((n, c) => Math.max(n, c.first + c.frames), 0)
  expect(offset % 2 === 0 && offset + total * m.verts * 8 <= bin.length, `${name}: animation runs past the end`)
  if (faults.length > before) return // there is nothing to read
  CLIPS.forEach((_, i) => checkLoop(name, m, i))
  checkBody(name, m)
}

function checkBody(name, m) {
  const idle = boundsOf(frameOf(m, 0))
  const tall = { brute: [1.3, 1.65], krampus: [3, 4.2], ram: [1, 1.5], grave_elf: [0.75, 1], butcher: [2.1, 2.7], dead_reindeer: [1.4, 2.1], colossus: [3.5, 4.8], choir_queen: [2.1, 3.1], krampus_turned: [1.1, 1.5] }[name] ?? [0.85, 1.35]
  expect(idle.hi[1] >= tall[0] && idle.hi[1] <= tall[1], `${name}: ${idle.hi[1].toFixed(2)} tall`)
  expect(Math.abs(idle.lo[1]) < 0.08 * idle.hi[1], `${name}: feet at ${idle.lo[1].toFixed(2)}`)
  const attack = m.anim.clips[3]
  const arms = boundsOf(frameOf(m, attack.first + 1).filter((p) => p[1] > idle.hi[1] * 0.4))
  expect(arms.hi[0] > -arms.lo[0], `${name}: does not attack towards +X`)
  const fall = m.anim.clips[4]
  const down = boundsOf(frameOf(m, fall.first + fall.frames - 1))
  expect(down.hi[1] < idle.hi[1] * 0.75, `${name}: still stands after falling`)
}

function checkTriangles(name, m) {
  const [full, ...lower] = [m, ...m.lod].map((r) => r.count / 3)
  const undead = ZOMBIES.includes(name) && !BOSSES.includes(name)
  const most = undead ? TRIANGLES.zombie[0] : PEOPLE.includes(name) ? TRIANGLES.people : TRIANGLES.still
  expect(full <= most, `${name}: ${full} triangles, at most ${most}`)
  if (undead) expect(lower.length === 1 && lower[0] <= TRIANGLES.zombie[1], `${name}: lower level has ${lower} triangles`)
}

function checkMesh([id, name]) {
  const m = pack.meshes[name]
  if (!m) return expect(false, `${name}: missing`)
  expect(m.id === Number(id), `${name}: has the number ${m.id}, not ${id}`)
  const before = faults.length
  expect(m.base + m.verts <= pack.vertices.count, `${name}: vertices run past the end`)
  for (const range of [m, ...m.lod]) checkRange(name, m, range)
  if (faults.length > before) return // the rest would read the wrong triangles
  const all = checkVertices(name, m)
  const bounds = boundsOf(all.map((v) => v.p))
  checkTriangles(name, m)
  if (ZOMBIES.includes(name) || PEOPLE.includes(name)) return checkAnimation(name, m)
  expect(m.anim === null, `${name}: should stand still`)
  checkWinding(name, m, all)
  checkSize(name, bounds)
  checkFront(name, all, bounds)
  if (name === 'wall') checkJoins(bounds)
}

/** Width and height of a lossy, lossless or extended webp. */
function webpSize(file) {
  const b = readFileSync(file)
  const kind = b.toString('latin1', 12, 16)
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (kind === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1]
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
}

function checkTextures() {
  const folder = join(web, 'textures')
  const wanted = TEXTURES.flatMap((n, i) => [`${i}-${n}.webp`, `${i}-${n}-n.webp`])
  for (const name of wanted) {
    const file = join(folder, name)
    if (!existsSync(file)) expect(false, `${name}: missing`)
    else expect(webpSize(file).every((v) => v === 512), `${name}: is ${webpSize(file)}, not 512 x 512`)
  }
  const extra = readdirSync(folder).filter((n) => !wanted.includes(n))
  expect(extra.length === 0, `textures: unexpected files ${extra}`)
  const size = readdirSync(folder).reduce((s, n) => s + statSync(join(folder, n)).size, 0)
  expect(size <= TEXTURE_LIMIT, `textures: ${size} bytes`)
  return size
}

Object.entries(MESHES).forEach(checkMesh)
const textures = checkTextures()
expect(Object.keys(pack.meshes).length === Object.keys({ ...MESHES, ...ALSO }).length, 'pack: number of meshes differs from the contract')
expect(bin.length <= PACK_LIMIT, `pack.bin: ${bin.length} bytes`)
for (const f of faults) console.log('FAULT', f)
console.log(`${Object.keys(pack.meshes).length} meshes, ${pack.vertices.count} vertices, ${pack.indices.count / 3} triangles; pack.bin ${bin.length}, textures ${textures} bytes; ${faults.length} faults`)
process.exit(faults.length ? 1 : 0)
