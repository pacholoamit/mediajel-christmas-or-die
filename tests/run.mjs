// npm test: plays the finished page, then tests the tools that build its models.
// What both ran ends up in coverage/coverage-final.json, for fallow. Exits 1 on any fault.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fileCoverage } from './page/coverage.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), counts = join(root, 'coverage', 'v8'), result = join(root, 'coverage', 'coverage-final.json')
const OURS = ['tools/', 'tests/'].map((folder) => pathToFileURL(join(root, folder)).href)

rmSync(counts, { recursive: true, force: true })
const node = (...args) => spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit', env: { ...process.env, NODE_V8_COVERAGE: counts } }).status
const page = node('tests/page/run.mjs')
const tools = node('--test', '--test-reporter=dot', 'tests/tools/*.test.mjs')

/** What Node counted for our own files, one entry for every program that ran one. */
const counted = readdirSync(counts)
  .flatMap((name) => JSON.parse(readFileSync(join(counts, name), 'utf8')).result)
  .filter(({ url }) => OURS.some((folder) => url.startsWith(folder)))
const all = JSON.parse(readFileSync(result, 'utf8'))
for (const [url, runs] of Map.groupBy(counted, (entry) => entry.url)) {
  const path = fileURLToPath(url)
  all[path] = fileCoverage(path, readFileSync(path, 'utf8'), 0, runs.map((entry) => entry.functions))
}
writeFileSync(result, JSON.stringify(all))
process.exitCode = page || tools ? 1 : 0
