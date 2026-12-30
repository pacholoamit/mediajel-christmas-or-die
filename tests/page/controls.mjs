// Behaviour, through the page itself: real keys and clicks, then what the game says.
export default async (t) => {
  await t.skipLevels()
  for (const part of [time, sound, buildKeys, abilities, aimedStrikes, selecting, heroCard, panning, zooming, map, hiring, selling, pausing]) await part(t)
}

const eye = () => ({ ...MJ.game.camera.eye })
const ground = (at) => MJ.game.camera.pick(...at)
const hero = () => MJ.game.blood.players()[0]
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const runsAt = (want) => document.querySelector('[data-speed][aria-pressed="true"]').dataset.speed === want
/** The words stay in there after the sign has gone, so a slow look still finds them. */
const refuses = (words) => document.querySelector('.nope').textContent.includes(words)

async function time({ g, check, soon, press, wait, shot }) {
  const clock = () => MJ.game.stats.time
  await press('Space')
  await soon('space stops time', runsAt, '0')
  const then = await g(clock)
  await wait(400)
  check('time stands still', await g(clock) === then)
  await shot('stopped')
  await press('Space')
  for (const [what, speed] of [['tab doubles', '2'], ['tab triples', '3'], ['tab goes round', '1']]) {
    await press('Tab')
    await soon(what, runsAt, speed)
  }
}

async function sound({ soon, press }) {
  const ear = (on) => document.querySelector('.ear').getAttribute('aria-pressed') === on
  await press('m')
  await soon('M mutes', ear, 'false')
  await press('m')
  await soon('M again brings it back', ear, 'true')
}

async function buildKeys({ check, soon, press, there }) {
  for (const [key, kind] of [['1', 1], ['9', 9], ['0', 10], ['-', 11]]) {
    await press(key)
    await soon(`${key} builds kind ${kind}`, (kind) => MJ.game.app.mode?.aim === 1 && MJ.game.app.mode.which === kind, kind)
  }
  await press('Escape')
  await soon('escape leaves the mode', () => MJ.game.app.mode === null)
  check('and opens nothing', !await there('.pause'))
}

/** Jake's ability works at once; Ben's needs a spot, in a game of their own. */
async function abilities({ p, w, h, soon, press, frames, start }) {
  await press('q')
  await soon('Q rallies at once', () => MJ.game.stats.rally > 0 && MJ.game.app.mode === null)
  await start(6, 1)
  await press('q')
  await soon('Ben: Q asks for a spot', () => MJ.game.app.mode?.aim === 3)
  await p.mouse.click(w * 0.63, h * 0.5)
  await soon('and fires there', () => MJ.game.app.mode === null && MJ.game.blood.players()[0].rest > 0)
  await frames()
  await press('q')
  await soon('resting ability refuses in words', refuses, 'Not ready yet.')
}

async function aimedStrikes({ p, w, h, soon, press }) {
  await press('h')
  await soon('sleigh refuses before the 20th', refuses, '20 December')
  await press('g')
  await p.mouse.click(w * 0.3, h * 0.3)
  await soon('gift bomb lands', () => MJ.game.stats.bombRest > 0)
}

async function selecting({ p, g, w, h, check, soon, until, press, frames, shot }) {
  await press('t')
  await until(() => MJ.game.stats.guards === 1)
  await p.mouse.move(w * 0.3, h * 0.35)
  await p.mouse.down()
  await p.mouse.move(w * 0.7, h * 0.7, { steps: 5 })
  await shot('boxing')
  await p.mouse.up()
  await soon('box selects hero and guard', () => MJ.game.stats.selected === 2)
  const from = await g(hero)
  await p.mouse.click(w * 0.75, h * 0.3, { button: 'right' })
  await frames()
  check('right click sends without words', await g(() => ['', 'Not ready yet.'].some((w) => document.querySelector('.nope').hidden || document.querySelector('.nope').textContent === w)))
  await soon('and the hero walks', ({ x, y }) => { const h = MJ.game.blood.players()[0]; return Math.hypot(x - h.x, y - h.y) > 0.5 }, from)
}

async function heroCard({ p, g, soon, press, frames }) {
  await g(() => MJ.game.blood.select(-9, -9, -8, -8, false))
  await press('F1')
  await soon('F1 selects the hero', () => MJ.game.stats.selected === 1)
  await soon('and the card shows it', () => document.querySelector('.who').getAttribute('aria-pressed') === 'true')
  // The hero stops where they are, and the camera looks elsewhere.
  await g(() => { const { blood, camera } = MJ.game, { x, y } = blood.players()[0]; blood.order(0, MJ.ORDER.SEND, { x, y, who: blood.selected() }); camera.jump(20, 20) })
  await frames()
  await p.dblclick('.who')
  await soon('double click goes to the hero', () => { const h = MJ.game.blood.players()[0], e = MJ.game.camera.eye; return Math.hypot(h.x - e.x, h.y + 1 - e.y) < 1 })
}

async function panning({ p, g, w, h, check, until, frames, rest }) {
  await rest()
  const from = await g(eye)
  await p.keyboard.down('d')
  check('D moves east', await until((x) => MJ.game.camera.eye.x > x + 2, from.x))
  await p.keyboard.up('d')
  await rest()
  const a = [w * 0.4, h * 0.4], b = [w * 0.55, h * 0.5]
  await p.mouse.move(...a)
  const held = await g(ground, a)
  await p.mouse.down({ button: 'middle' })
  await p.mouse.move(...b, { steps: 6 })
  await frames(5)
  const now = await g(ground, b)
  await p.mouse.up({ button: 'middle' })
  check('middle drag holds the ground', apart(held, now) < 0.6, apart(held, now).toFixed(2))
}

async function zooming({ p, g, w, h, check, rest, frames }) {
  const at = [w * 0.2, h * 0.2]
  await p.mouse.move(...at)
  await rest()
  const before = await g(eye), under = await g(ground, at)
  await p.mouse.wheel(0, 400)
  await frames()
  await rest()
  const after = await g(eye), now = await g(ground, at)
  check('wheel zooms out', after.distance > before.distance + 5)
  check('towards the pointer', apart(under, now) < 3, apart(under, now).toFixed(2))
}

async function map({ p, g, soon, press, rest }) {
  const near = ([x, y]) => Math.abs(MJ.game.camera.eye.x - x) < 2 && Math.abs(MJ.game.camera.eye.y - y) < 2
  await press('Home')
  await soon('Home goes to HQ', near, [64, 65])
  await rest()
  const box = await g(() => { const { x, y, width, height } = document.querySelector('.map').getBoundingClientRect(); return { x, y, width, height } })
  await p.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.75)
  await soon('the map moves the camera', near, [32, 96])
  await press('Home')
}

async function hiring({ p, stats, soon }) {
  const { guards } = await stats()
  await p.click('.hire')
  await soon('hires a guard', (had) => MJ.game.stats.guards === had + 1, guards)
}

async function selling({ p, g, spot, soon, stats, frames, shot }) {
  await g(() => T.place(1, 59, 61))
  await frames()
  await p.mouse.click(...await spot(59, 61, 1))
  await soon('a click looks at a building', () => MJ.game.stats.inspected > 0)
  await shot('sell')
  const { cash } = await stats()
  await p.click('.plate button')
  await soon('and sells it', (had) => MJ.game.stats.cash > had + 20, cash)
}

async function pausing({ g, check, soon, press, wait, frames }) {
  const clock = () => MJ.game.stats.time
  await frames()
  await press('Escape')
  await soon('Escape pauses', () => !!document.querySelector('.pause'))
  const then = await g(clock)
  await wait(300)
  check('paused means paused', await g(clock) === then)
  await press('Escape')
  await soon('Escape goes on', () => !document.querySelector('.pause'))
}
