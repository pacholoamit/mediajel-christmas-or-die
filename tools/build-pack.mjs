// Builds web/pack.bin and web/pack.json from code and the downloads listed in CREDITS.md.
//   node tools/build-pack.mjs <downloads folder>
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Pack } from './lib/pack.mjs'
import { ALSO, MESHES } from './lib/ids.mjs'
import { beasts } from './beasts.mjs'
import { bosses } from './bosses.mjs'
import { kinds } from './kinds.mjs'
import { legends } from './legends.mjs'
import { people } from './people.mjs'
import { still } from './still.mjs'
import { zombies } from './zombies.mjs'

const downloads = process.argv[2]
const out = process.argv[3] ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'web')
const pack = new Pack()
const made = new Map([...still(), ...zombies(downloads), ...kinds(downloads), ...beasts(downloads), ...bosses(downloads), ...people(downloads), ...legends(downloads)])
for (const [id, name] of Object.entries(MESHES)) {
  const mesh = made.get(name)
  pack.add(name, mesh, Number(id))
  const { verts } = pack.meshes[name]
  console.log(name.padEnd(12), mesh.lods.map((l) => l.length / 3).join(' / ').padStart(10), 'triangles', String(verts).padStart(5), 'vertices')
}
for (const [old, name] of Object.entries(ALSO)) pack.meshes[old] = { ...structuredClone(pack.meshes[name]), id: undefined }
console.log(pack.write(out), 'bytes')
