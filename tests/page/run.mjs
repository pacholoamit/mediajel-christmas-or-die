// Plays the finished index.html in Chrome and checks it. Build first: ./build.sh
//   npm install, once; then npm test, or node tests/page/run.mjs [suite ...]
// Writes coverage/coverage-final.json for fallow, and what went wrong to the console. Exits 1 on any fault.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { istanbul } from './coverage.mjs'
import { countFrames, player } from './player.mjs'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..')
const DESK = { viewport: { width: 1440, height: 810 } }
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
/** The longest first, so that no lane has to wait for one of them at the end. */
const SUITES = [
  { name: 'endless', on: DESK }, { name: 'endless', on: PHONE, title: 'endless, on a phone' }, { name: 'mornings', on: DESK },
  { name: 'statistics', on: DESK }, { name: 'statistics', on: PHONE, title: 'statistics, on a phone' }, { name: 'touch', on: PHONE },
  { name: 'cards', on: DESK }, { name: 'cards', on: PHONE, title: 'cards, on a phone' },
  { name: 'controls', on: DESK }, { name: 'town', on: DESK }, { name: 'rack', on: DESK }, { name: 'crew', on: DESK },
  { name: 'title', on: DESK }, { name: 'grid', on: DESK }, { name: 'blasts', on: DESK },
]
/** Milliseconds for a click or for loading. Long, because other programs may be keeping the computer busy. */
const PATIENCE = 120000
const FLAGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']

/** What the suites use inside the page. Everything goes through orders and steps, like the page itself. */
function installTools() {
  const { blood } = MJ.game, O = MJ.ORDER, PICKING = 5
  const T = window.T = {
    skipped: 0,
    place: (which, x, y) => blood.order(0, O.PLACE, { which, x, y }),
    /** One of a kind on the first free spot around HQ. */
    fit(which) {
      for (let i = 0; i < 400; i++) if (T.place(which, 50 + i % 20 * 1.5, 54 + Math.floor(i / 20)) === 0) return true
      return false
    },
    pick() { for (let s = blood.stats(); s.screen === PICKING; s = blood.stats()) blood.order(0, O.PICK, { which: Math.max(s.option0, s.own0) }) },
    /** Steps until `stop` says so. The cards of a morning are answered on the way, unless told not to. */
    run(stop, picks = true) {
      const ends = (s) => stop(s) || (s.screen === PICKING && !picks)
      for (let i = 0; i < 90000 && !ends(blood.stats()); i++) { T.pick(); blood.tick() }
      return blood.stats()
    },
  }
}

/** Answers the cards of a morning by itself, for suites about something else. */
function answerMornings() {
  setInterval(() => { if (MJ.game.stats.screen === 5) { T.skipped++; T.pick() } }, 30)
}

async function startGame({ p, until, rest }) {
  await p.goto(pathToFileURL(join(root, 'index.html')).href)
  await p.waitForFunction(() => window.MJ?.game || document.querySelector('.broken'))
  await p.click('.title .go')
  await p.click('.passes li:nth-child(1) .pass')
  await p.click('.shift .go')
  await until(() => MJ.game.stats.screen === MJ.SCREEN.PLAYING)
  await rest()
  await p.evaluate(installTools)
}

/** One suite in a browser window of its own. */
async function play(browser, { name, on, title = name }) {
  const context = await browser.newContext(on), faults = [], lines = []
  context.setDefaultTimeout(PATIENCE)
  await context.addInitScript(countFrames)
  const page = await context.newPage()
  page.on('pageerror', (e) => faults.push(`error in the page: ${e.message}`))
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) faults.push(`console: ${m.text().slice(0, 300)}`) })
  const path = (what) => join(root, 'coverage', `${title.replace(/\W+/g, '-')}-${what}.png`)
  const shot = Object.assign((what) => page.screenshot({ path: path(what) }), { path })
  await page.coverage.startJSCoverage({ resetOnNavigation: false })
  try {
    const hands = player({
      p: page, w: on.viewport.width, h: on.viewport.height, touch: !!on.hasTouch, say: (line) => lines.push(line),
      wait: (ms) => page.waitForTimeout(ms), skipLevels: () => page.evaluate(answerMornings), shot,
    })
    await startGame(hands)
    const suite = await import(`./${name}.mjs`)
    await suite.default(hands)
  } catch (e) {
    faults.push(`stopped: ${e.message}`)
  }
  const failed = [...lines.filter((l) => l.startsWith('FAIL')), ...faults]
  console.log(`${failed.length ? 'FAIL' : 'ok  '} ${title}: ${lines.filter((l) => l.startsWith('ok')).length} checks passed`)
  failed.forEach((l) => console.log(`     ${l}`))
  return { failed: failed.length, coverage: await page.coverage.stopJSCoverage() }
}

const wanted = process.argv.slice(2), suites = SUITES.filter((s) => !wanted.length || wanted.includes(s.name))
mkdirSync(join(root, 'coverage'), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: FLAGS })
// Three at a time: with more, the computer falls behind and checks about time fail for no reason.
const results = [], waiting = [...suites]
await Promise.all(Array.from({ length: 3 }, async () => {
  while (waiting.length) results.push(await play(browser, waiting.shift()))
}))
await browser.close()
writeFileSync(join(root, 'coverage', 'coverage-final.json'), JSON.stringify(istanbul(join(root, 'web'), results.map((r) => r.coverage))))
process.exitCode = results.some((r) => r.failed) ? 1 : 0
