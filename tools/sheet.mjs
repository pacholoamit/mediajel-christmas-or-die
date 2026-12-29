// Draws models from web/pack.bin into a picture, to look them over.
//   [WEB=<another web folder>] PLAYWRIGHT=<folder with node_modules/playwright-core> node tools/sheet.mjs <scene.json> <out.png>
// The scene format is described at drawSheet in viewer.js.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEXTURES } from './lib/ids.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const web = process.env.WEB ?? join(here, '..', 'web')
const { chromium } = createRequire(join(process.env.PLAYWRIGHT ?? here, 'x.js'))('playwright-core')
const base64 = (name) => readFileSync(join(web, name)).toString('base64')

const [, , sceneFile, out] = process.argv
const scenes = [JSON.parse(readFileSync(sceneFile, 'utf8'))].flat()
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const data = {
  pack: JSON.parse(readFileSync(join(web, 'pack.json'), 'utf8')),
  bin: base64('pack.bin'),
  colours: TEXTURES.map((n, i) => base64(`textures/${i}-${n}.webp`)),
  details: TEXTURES.map((n, i) => base64(`textures/${i}-${n}-n.webp`)),
}
for (const [i, scene] of scenes.entries()) {
  const page = await browser.newPage()
  await page.addScriptTag({ path: join(here, 'viewer.js') })
  const { image, error } = await page.evaluate((d) => window.drawSheet(d), { ...data, scene })
  if (error) console.error('GL error', error)
  writeFileSync(scenes.length > 1 ? out.replace('.png', `-${i}.png`) : out, Buffer.from(image, 'base64'))
  await page.close()
}
await browser.close()
