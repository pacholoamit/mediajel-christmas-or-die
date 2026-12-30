import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { Actor, turned } from '../../tools/lib/actor.mjs'
import { personGlb } from './puppets.mjs'
import { bounds, near } from './surface.mjs'

const folder = mkdtempSync(join(tmpdir(), 'actor-test-')), FILE = join(folder, 'person.glb')
writeFileSync(FILE, personGlb())
after(() => rmSync(folder, { recursive: true }))

const region = ({ name }) => ({ Suit_Head: 'face', Suit_Legs: 'trousers', Suit_Feet: 'boots' })[name] ?? 'coat'
const person = () => new Actor({ scale: 0.5 }).take(FILE, region)
const GREY = { color: 0x808080 }
const STAND = { clip: 'Idle', frames: 2, seconds: 1 }
const drop = [0, 1, 2]
const spots = (list) => Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3))
const furthest = (points, pick) => points.reduce((best, p) => (pick(p) > pick(best) ? p : best))
const box = (m) => m.box(0.3, 0.8, 0, 0.1, 0.1, 0.1, { skip: '' })

test('a body is taken over facing +X, at its new size, with every part in its region', () => {
  const a = person(), { lo, hi } = bounds(a.points.flat())
  assert.ok(near([hi[1], hi[2], lo[2]], [0.93, 0.42, -0.42], 1e-3), 'as high and wide as half the source')
  assert.ok(near([hi[0]], [0.14], 1e-3), 'with its toes in front')
  assert.deepEqual([...a.regions].sort(), ['boots', 'coat', 'face', 'trousers'])
  assert.ok(a.skin.every((s) => Math.abs(s.weights.reduce((x, y) => x + y, 0) - 1) < 1e-6))
  const headless = new Actor({ scale: 0.5 }).take(FILE, (p) => (p.bone === 'Head' ? null : 'coat'))
  assert.ok(headless.faces.length < a.faces.length && headless.faces.length > 0)
})

test('puffing up moves every point by the amount asked for, and only where it was asked for', () => {
  const a = person(), before = structuredClone(a.points)
  a.puff((bone, regions) => (regions.has('coat') ? 0.02 : 0))
  const moved = a.points.map((p, i) => Math.hypot(...drop.map((k) => p[k] - before[i][k])))
  const coat = new Set(a.faces.filter((f) => a.regions[f[3]] === 'coat').flatMap((f) => f.slice(0, 3)))
  assert.ok(moved.every((d, i) => Math.abs(d - (coat.has(i) ? 0.02 : 0)) < 1e-9))
  assert.ok(bounds(a.points.flat()).hi[2] > bounds(before.flat()).hi[2])
})

test('reshaping gives every point to the caller, with its bone', () => {
  const a = new Actor({ scale: 0.5 })
  a.take(FILE, region)
  a.reshape((p, bone) => (bone === 'Head' ? [p[0], p[1] + 1, p[2]] : p))
  const heads = a.points.filter((_, i) => a.boneOf(i) === 'Head')
  assert.ok(heads.length > 0 && heads.every((p) => p[1] > 1.7))
  assert.ok(a.points.every((p, i) => a.boneOf(i) === 'Head' || p[1] < 0.9))
})

test('a skirt hangs where it was told to, between the hips and the legs', () => {
  const a = person(), first = a.points.length, sizes = { top: 0.5, bottom: 0.2, wide: [0.1, 0.1], flare: [0.2, 0.3], region: 'coat', x: 0 }
  a.skirt({ ...sizes, seg: 8, rows: 3 })
  const { lo, hi } = bounds(a.points.slice(first).flat())
  assert.ok(near([lo[1], hi[1], hi[0], hi[2]], [0.2, 0.5, 0.2, 0.3]))
  assert.ok(a.skin.slice(first).every((s) => Math.abs(s.weights.reduce((x, y) => x + y, 0) - 1) < 1e-9 && s.weights.every((w) => w >= 0)))
  const closed = a.faces.length
  a.skirt({ ...sizes, seg: 8, rows: 3, open: 0.4 })
  assert.equal(a.faces.length - closed, 2 * 7 * 3, 'an open one lacks one side')
})

test('gear goes along with its bone, and far away only if it should', () => {
  const a = person().wear('Head', box).wear('Chest', box, { low: false })
  a.finish({ paint: () => GREY, lower: [{ target: 100, options: { loose: true } }] })
  const [near_, far] = a.out.lods.map((l) => l.length / 3)
  assert.equal(near_, a.faces.length + 24)
  assert.ok(far <= 112 && far > 12)
  const nod = (name, local, t) => { if (name === 'Head') local.q = turned(local.q, [1, 0, 0], t) }
  const mesh = a.bake([{ ...STAND, bend: nod }]), gear = a.out.pos.length / 3 - 16
  const at = (f) => spots(f.pos).slice(gear, gear + 8)
  assert.ok(Math.min(...at(mesh.anim.frames[0]).map((p) => p[1])) > Math.min(...at(mesh.anim.frames[1]).map((p) => p[1])) + 0.05, 'it goes down with the nodding head')
})

test('gear shared by two bones, and gear drawn at a moment of a clip', () => {
  const share = (p) => (p[2] > 0 ? 1 : 0)
  const a = person().wear('Chest', box, { also: 'Head', share }).wear('Wrist.R', (m) => m.box(0.2, 0.7, 0.1, 0.05, 0.05, 0.05), { held: { clip: 'Idle', time: 0 } })
  a.finish({ paint: () => GREY })
  const [both, held] = a.kits
  assert.deepEqual(both.skin([0, 0, 1]).weights, [0, 1])
  assert.deepEqual(both.skin([0, 0, -1]).weights, [1, 0])
  const first = a.out.pos.length / 3 - held.mesh.verts, { lo, hi } = bounds(a.bake([STAND]).pos.slice(first * 3))
  assert.ok(near([lo[1], hi[1]], [0.7, 0.75], 1e-3), 'in that moment it is where it was drawn')
})

test('hands reach the place they are sent to, and what they hold follows the prop', () => {
  const goal = (s) => [0.2, 0.75, s * 0.1]
  const prop = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 0.25, 0, 1]
  const a = person().wear('Wrist.R', (m) => m.lump(0.035, 0.705, 0.33, 0.001, { seg: 3, rings: 2 })).hold((m) => m.box(0, 0, 0, 0.1, 0.1, 0.1))
  a.finish({ paint: () => GREY })
  const frame = a.bake([{ ...STAND, prop, reach: () => ({ L: goal(-1), R: goal(1), palms: { L: [1, 0, 0], R: [1, 0, 0] } }) }]).pos
  const [wrist, held] = [a.kits[0], a.kits[1]].map((k) => k.mesh.verts), end = frame.length / 3
  assert.ok(Math.hypot(...spots(frame)[end - held - wrist].map((v, k) => v - goal(1)[k])) < 0.005)
  const { lo } = bounds(frame.slice((end - held) * 3))
  assert.ok(near(lo, [0.45, 0.25, -0.05], 1e-6))
  assert.ok(near([furthest(spots(frame).slice(0, end - held), (p) => p[0])[1]], [0.75], 0.05), 'fingers point forward')
})

test('a falling figure shuts its eyes', () => {
  const eye = (look, y) => [(m) => m.face([[0.1, y, 0], [0.1, y, -0.01], [0.1, y + 0.01, 0]]), { eyes: look }]
  const a = person().wear('Head', ...eye('open', 0.8)).wear('Head', ...eye('shut', 0.85))
  a.finish({ paint: () => GREY })
  const mesh = a.bake([{ clip: 'Idle_Gun_Pointing', frames: 3, seconds: 1, once: true }])
  const [open, shut] = [-6, -3].map((from) => mesh.anim.frames.map((f) => spots(f.pos).at(from)[0]))
  assert.ok(near([open[2] - open[0], shut[2] - shut[0]], [-0.02, 0.02], 1e-3))
})

test('clips: frames in order, borrowed frames, and what comes after the pose', () => {
  const a = person().finish({ paint: () => GREY })
  const up = (p, t) => [p[0], p[1] + t, p[2]]
  const { anim } = a.bake([{ ...STAND, frames: 4, seconds: 2 }, { same: 0, seconds: 1 }, { ...STAND, frames: 3, once: true, after: up }])
  assert.equal(anim.frames.length, 7)
  assert.deepEqual(anim.clips, [{ first: 0, frames: 4, fps: 2 }, { first: 0, frames: 4, fps: 4 }, { first: 4, frames: 3, fps: 2 }])
  const top = (i) => bounds(anim.frames[i].pos).hi[1]
  assert.ok(near([top(5) - top(4), top(6) - top(4)], [0.5, 1], 0.02))
  assert.ok(anim.frames.every((f) => spots(f.nor).every((n) => Math.abs(Math.hypot(...n) - 1) < 1e-6)))
})

test('paint, layers and glow end up in the mesh, and closed-in places are darker', () => {
  const a = person().finish({ paint: ({ region: r }) => (r === 'face' ? { color: 0xffffff, glow: 50, layer: 3, cloth: 9 } : { color: 0xffffff }) })
  const { col, mat } = a.out, grey = col.filter((_, i) => i % 4 === 0)
  assert.ok(col.every((c) => c >= 0 && c <= 255))
  assert.ok(Math.min(...grey) < 200 && Math.max(...grey) > 240)
  const lit = grey.map((_, i) => i).filter((i) => col[i * 4 + 3] === 50)
  assert.ok(lit.length > 0 && lit.every((i) => col[i * 4] === 255 && mat[i * 2] === 3 && mat[i * 2 + 1] === 9))
})
