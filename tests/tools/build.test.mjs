// Builds the whole pack from made-up bodies, checks it, and then checks that the checker finds what's wrong with a bad one.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ALSO, MESHES } from '../../tools/lib/ids.mjs'
import { writeDownloads } from './puppets.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), web = join(root, 'web')
const folder = mkdtempSync(join(tmpdir(), 'build-test-')), downloads = join(folder, 'downloads'), out = join(folder, 'web')
after(() => rmSync(folder, { recursive: true }))

const run = (tool, ...args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(root, 'tools', tool), ...args], { encoding: 'utf8', maxBuffer: 1e8 })
  return { status, stderr, faults: stdout.split('\n').filter((l) => l.startsWith('FAULT')).map((l) => l.slice(6)), last: stdout.trim().split('\n').at(-1) }
}
const texturesTo = (to) => {
  mkdirSync(join(to, 'textures'), { recursive: true })
  for (const name of readdirSync(join(web, 'textures'))) copyFileSync(join(web, 'textures', name), join(to, 'textures', name))
}
writeDownloads(downloads)
texturesTo(out)
const built = run('build-pack.mjs', downloads, out)

test('every model is built, under its number, and is sound', () => {
  assert.equal(built.stderr, '')
  const { meshes } = JSON.parse(readFileSync(join(out, 'pack.json'), 'utf8'))
  assert.deepEqual(Object.keys(meshes), [...Object.values(MESHES), ...Object.keys(ALSO)])
  for (const [id, name] of Object.entries(MESHES)) assert.equal(meshes[name].id, Number(id))
  assert.equal(meshes.spare.id, undefined, 'the older name has no number of its own')
  // Made-up bodies thin out a little differently: how many triangles there may be is checked on the real pack below
  assert.deepEqual(run('check-pack.mjs', out).faults.filter((f) => !f.includes('triangles, at most')), [])
})

test('building again gives the same bytes', () => {
  const again = join(folder, 'again')
  mkdirSync(again)
  run('build-pack.mjs', downloads, again)
  for (const name of ['pack.bin', 'pack.json']) assert.ok(readFileSync(join(out, name)).equals(readFileSync(join(again, name))), name)
})

test('the pack in web/ has no fault', () => {
  const { status, faults } = run('check-pack.mjs')
  assert.deepEqual([status, faults], [0, []])
})

/** Checks a copy of the built pack after `spoil(json, bin)` has been at it. */
function spoilt(name, spoil) {
  const to = join(folder, name), json = JSON.parse(readFileSync(join(out, 'pack.json'), 'utf8')), bin = readFileSync(join(out, 'pack.bin'))
  texturesTo(to)
  spoil(json, bin, to)
  writeFileSync(join(to, 'pack.json'), JSON.stringify(json))
  writeFileSync(join(to, 'pack.bin'), bin)
  const { status, faults } = run('check-pack.mjs', to)
  assert.equal(status, 1)
  return (words) => assert.ok(faults.some((f) => f.includes(words)), `"${words}" is not among: ${faults.join('; ')}`)
}
const eachVertex = (json, m, change) => { for (let i = 0; i < m.verts; i++) change(json.vertices.offset + (m.base + i) * 24) }

test('the checker sees missing meshes, wrong numbers and broken ranges', () => {
  const says = spoilt('ranges', ({ meshes, indices }) => {
    delete meshes.rock
    meshes.crate.id = 99
    meshes.wreck.count -= 1
    meshes.pole.first = indices.count
    meshes.ruin.base += 100000
    meshes.pine_a.base += 5
  })
  says('rock: missing')
  says('crate: has the number 99, not 25')
  says('wreck: ')
  says('pole: indices run past the end')
  says('ruin: vertices run past the end')
  says('pine_a: ')
})

test('the checker sees wrong shapes', () => {
  const says = spoilt('shapes', (json, bin) => {
    const { wall, hq, gate, crate, shell, nest_gun } = json.meshes
    eachVertex(json, wall, (at) => bin.writeFloatLE(bin.readFloatLE(at) * 0.5, at))
    eachVertex(json, hq, (at) => { bin.writeFloatLE(bin.readFloatLE(at + 4) * 2 + 1, at + 4); bin.writeFloatLE(-bin.readFloatLE(at), at) })
    eachVertex(json, gate, (at) => bin.writeFloatLE(bin.readFloatLE(at + 8) * 3, at + 8))
    eachVertex(json, crate, (at) => { bin[at + 20] = 200; bin.writeInt8(0, at + 13) })
    eachVertex(json, nest_gun, (at) => bin.writeFloatLE(-bin.readFloatLE(at), at))
    bin.writeFloatLE(NaN, json.vertices.offset + shell.base * 24)
  })
  says('wall: leaves a gap to its neighbours')
  says('hq: 9')
  says('hq: does not stand on the ground')
  says('hq: its lights and sign are not on +X')
  says('gate: wider than its cells')
  says('crate: a texture layer does not exist')
  says('crate: a normal is not of length 1')
  says('nest_gun: does not point along +X')
  says('triangles face inwards')
  says('shell: a position is not a number')
})

test('the checker sees figures that move wrongly', () => {
  const says = spoilt('clips', (json) => {
    const { jake, sadie, dana, jenny, runner, zombie_a, rock, brute } = json.meshes
    jake.anim = null
    sadie.anim.clips.pop()
    dana.anim.offset = 1e9
    jenny.anim.scale[1] *= 3
    ;[runner.anim.clips[2], runner.anim.clips[4]] = [{ ...runner.anim.clips[4], first: runner.anim.clips[4].first }, runner.anim.clips[0]]
    zombie_a.lod = []
    rock.anim = brute.anim
  }, false)
  says('jake: has no animation')
  says('sadie: 4 clips instead of 5')
  says('dana: animation runs past the end')
  says('jenny: ')
  says('runner run: jumps when it starts again')
  says('runner: still stands after falling')
  says('zombie_a: lower level has')
  says('rock: should stand still')
})

test('the checker sees textures that are missing, of the wrong size, or not asked for', () => {
  const says = spoilt('pictures', (json, bin, to) => {
    const at = (name) => join(to, 'textures', name)
    rmSync(at('0-snow.webp'))
    const small = readFileSync(at('1-asphalt.webp'))
    small.writeUInt16LE(256, 26)
    writeFileSync(at('1-asphalt.webp'), small)
    writeFileSync(at('holiday.webp'), Buffer.alloc(4e6))
  })
  says('0-snow.webp: missing')
  says('1-asphalt.webp: is ')
  says('unexpected files holiday.webp')
  says('textures: 5')
})
