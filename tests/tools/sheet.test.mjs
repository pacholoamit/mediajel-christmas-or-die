// Draws models of web/pack.bin in Chrome with tools/viewer.js, as tools/sheet.mjs does, and looks at the pictures.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { TEXTURES } from '../../tools/lib/ids.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), web = join(root, 'web'), viewer = join(root, 'tools', 'viewer.js')
const folder = mkdtempSync(join(tmpdir(), 'sheet-test-'))
const base64 = (name) => readFileSync(join(web, name)).toString('base64')
const SCENE = { width: 160, height: 120, camera: { at: [0, 0.5, 0], distance: 4, yaw: 0.6, pitch: 0.3 } }

let browser, page
before(async () => {
  browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  page = await browser.newPage()
  await page.coverage.startJSCoverage({ reportAnonymousScripts: true })
  await page.addScriptTag({ path: viewer })
  await page.evaluate((data) => { window.data = data }, {
    pack: JSON.parse(readFileSync(join(web, 'pack.json'), 'utf8')), bin: base64('pack.bin'),
    colours: TEXTURES.map((n, i) => base64(`textures/${i}-${n}.webp`)), details: TEXTURES.map((n, i) => base64(`textures/${i}-${n}-n.webp`)),
  })
})
after(async () => {
  const entries = await page.coverage.stopJSCoverage(), text = readFileSync(viewer, 'utf8')
  await browser.close()
  rmSync(folder, { recursive: true })
  // Next to Node's own counts, in the same form
  if (!process.env.NODE_V8_COVERAGE) return
  const { functions } = entries.find((e) => e.source?.startsWith(text))
  writeFileSync(join(process.env.NODE_V8_COVERAGE, `viewer-${process.pid}.json`), JSON.stringify({ result: [{ url: pathToFileURL(viewer).href, functions }] }))
})

/** Draws a scene and answers its pixels as [r, g, b], row by row. */
const draw = (scene) => page.evaluate(async (s) => {
  const { image, error } = await window.drawSheet({ ...window.data, scene: s })
  if (error) throw new Error(`GL error ${error}`)
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob()), c = new OffscreenCanvas(s.width, s.height).getContext('2d')
  c.drawImage(bitmap, 0, 0)
  const { data } = c.getImageData(0, 0, s.width, s.height)
  return Array.from({ length: data.length / 4 }, (_, i) => [...data.subarray(i * 4, i * 4 + 3)])
}, { ...SCENE, ...scene })
const light = (pixels) => pixels.flat().reduce((a, b) => a + b, 0) / pixels.length / 3
const changed = (a, b) => a.filter((p, i) => p.some((v, k) => Math.abs(v - b[i][k]) > 12)).length

test('a model stands on the ground, and leaves the corners free', async () => {
  const [empty, jake] = [await draw({ things: [] }), await draw({ things: [{ name: 'jake', x: 0, z: 0 }] })]
  assert.ok(changed(empty, jake) > 300, `${changed(empty, jake)} pixels`)
  assert.ok(changed([jake[0]], [empty[0]]) === 0)
})

test('clips move it, a fall stays down, and far versions look much the same', async () => {
  const shot = (more) => draw({ things: [{ name: 'runner', x: 0, z: 0, yaw: 0.5, ...more }] })
  const [idle, run, fallen, later, far] = [await shot({}), await shot({ clip: 2, time: 0.2 }), await shot({ clip: 4, time: 9 }), await shot({ clip: 4, time: 90 }), await shot({ lod: 1 })]
  assert.ok(changed(idle, run) > 100)
  assert.ok(changed(run, fallen) > 100)
  assert.equal(changed(fallen, later), 0)
  assert.ok(changed(idle, far) > 0 && changed(idle, far) < changed(idle, fallen))
})

test('nights are darker', async () => {
  const things = [{ name: 'hq', x: 0, z: 0, scale: 0.4 }]
  assert.ok(light(await draw({ things, night: 1 })) < light(await draw({ things })) * 0.6)
})

test('sheet.mjs writes one picture for each scene, of the size asked for', () => {
  const scenes = join(folder, 'scenes.json'), out = join(folder, 'out.png')
  writeFileSync(scenes, JSON.stringify([{ ...SCENE, things: [{ name: 'pine_a', x: 0, z: 0 }] }, { ...SCENE, width: 200, things: [] }]))
  const { status, stderr } = spawnSync(process.execPath, [join(root, 'tools', 'sheet.mjs'), scenes, out], { encoding: 'utf8' })
  assert.deepEqual([status, stderr], [0, ''])
  const sizes = [0, 1].map((i) => readFileSync(out.replace('.png', `-${i}.png`))).map((png) => [png.readUInt32BE(16), png.readUInt32BE(20)])
  assert.deepEqual(sizes, [[160, 120], [200, 120]])
})
