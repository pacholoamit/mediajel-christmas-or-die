// Walls, selling and hiring by keys, the cards of a morning by keys, the options, and the way back to the crew board.
export default async (t) => {
  for (const part of [wallAcross, droppedLine, sellByKey, morningByKeys, edges, startOver, crewBoard, contractors, playAgain]) await part(t)
}

const refusal = () => { const n = document.querySelector('.nope'); return n.hidden ? '' : n.textContent }
const picked = () => [...document.querySelectorAll('.pass')].findIndex((b) => b.classList.contains('picked'))

async function wallAcross({ p, w, h, soon, press, shot }) {
  await press('5')
  await p.mouse.move(w * 0.36, h * 0.36)
  await p.mouse.down()
  await p.mouse.move(w * 0.64, h * 0.36, { steps: 6 })
  await p.mouse.up()
  await soon('a wall across HQ says so once', () => /of \d+ built\. Something/.test(document.querySelector('.nope').textContent))
  await shot('partly')
}

/** The wall is still in hand from the line before. */
async function droppedLine({ p, g, w, h, check, soon, there, press, frames }) {
  const built = () => MJ.game.blood.stats().built
  await p.mouse.move(w * 0.3, h * 0.2)
  await p.mouse.down()
  await p.mouse.move(w * 0.4, h * 0.2, { steps: 3 })
  await soon('a line follows the mouse', () => MJ.game.input.wall?.length > 3)
  const before = await g(built)
  await press('Escape')
  await p.mouse.up()
  await frames()
  check('escape drops the line', await g(built) === before && await g(() => !MJ.game.input.wall && !MJ.game.app.mode))
  check('and opens no menu', !await there('.pause'))
}

async function sellByKey({ p, g, check, soon, press, spot, stats }) {
  await g(() => T.place(7, 68, 59))
  await press('x')
  await soon('X takes the sign in hand', () => MJ.game.app.mode?.aim === MJ.AIM.SELL)
  const at = await spot(68, 59, 0.3), { cash } = await stats()
  await p.mouse.click(...at)
  await soon('X sells', (had) => MJ.game.stats.cash > had + 20, cash)
  check('without a word', await g(refusal) === '', await g(refusal))
  await press('Escape')
  await soon('escape puts it down', () => MJ.game.app.mode === null)
  await press('t')
  await soon('T hires', () => MJ.game.stats.guards === 1)
}

async function morningByKeys({ g, check, soon, appears, goes, there, press, take }) {
  const focused = () => [...document.querySelectorAll('.punch')].indexOf(document.activeElement)
  await g(() => { T.run((s) => s.screen > 1, false) })
  check('calendar is open', await appears('.calendar .open-now.ajar'))
  await press('Tab')
  await press('Tab')
  check('tab moves to the second card', await g(focused) === 1, await g(focused))
  await press('ArrowDown')
  check('arrow down goes to the second row', await g(focused) === 4, await g(focused))
  await press('ArrowUp')
  await press('ArrowRight')
  check('arrows go up and right', await g(focused) === 2, await g(focused))
  await press('Escape')
  check('escape leaves it open', await there('.calendar') && !await there('.pause'))
  await take(() => press('Space'))
  check('space takes the third for the town', await there('.cards:nth-of-type(1) li:nth-child(3) .mine') && await g(() => MJ.game.blood.stats().option0) < 0)
  // The calendar goes by itself after the last card, so what counts is what the game has.
  const second = await g(() => { const { blood } = MJ.game, id = blood.stats().own1; return { id, taken: blood.card(id).taken } })
  await take(() => press('2'))
  await soon('2 takes the second for the character', ({ id, taken }) => MJ.game.blood.card(id).taken > taken, second)
  check('and the calendar goes', await goes('.calendar') && await g(() => MJ.game.app.mode) === null)
  await soon('the day goes on', () => MJ.game.stats.screen === 1)
}

/** Escape first puts down what is in hand, so it may take more than one. */
async function pause({ there, press, frames }) {
  for (let i = 0; i < 5 && !await there('.over'); i++) {
    await press('Escape')
    await frames(5)
  }
}

async function edges(t) {
  await t.skipLevels()
  await pause(t)
  await t.p.click('.tick input')
  await t.press('Escape')
  await t.goes('.pause')
  await t.p.mouse.move(2, t.h * 0.5)
  await t.soon('edges pan when asked', (x) => MJ.game.camera.eye.x < x - 2, await t.g(() => MJ.game.camera.eye.x))
}

async function startOver(t) {
  await pause(t)
  await t.p.click('.over')
  t.check('start over asks first', /Yes/.test(await t.text('.over')))
  await t.p.click('.over')
  t.check('and goes to the title', await t.appears('.title'))
}

async function crewBoard(t) {
  const { p, g, check, count, text } = t
  await p.click('.title .go')
  check('the last hero is remembered', await g(picked) === 0)
  await boardByKeys(t)
  await p.click('.passes li:nth-child(2) .pass')
  check('another pick replaces the first', await count('.pass.picked') === 1 && await g(picked) === 1)
  await p.click('.pass.locked')
  check('a locked one says when, and is not picked', await g(picked) === 1 && /Joins after \d+ more night/.test(await text('.file')), await text('.file .lacks'))
}

async function boardByKeys({ g, check, count, press }) {
  await press('3')
  check('a digit picks a hero', await g(picked) === 2)
  const focused = () => [...document.querySelectorAll('.pass')].indexOf(document.activeElement)
  await press('ArrowRight')
  check('arrow right goes to the next pass', await g(focused) === 3, await g(focused))
  for (let i = 0; i < 4; i++) await press('ArrowLeft')
  check('and left from the first to the last', await g(focused) === await count('.pass') - 1, await g(focused))
  check('arrows pick nobody', await g(picked) === 2)
}

async function contractors({ p, g, check, count, there, text }) {
  await p.click('.mate[data-i="0"]')
  await p.click('.mate[data-i="2"]')
  check('one place: the second contractor replaces the first', await count('.mate.picked') === 1 && await there('.fits'), await text('.along'))
  await p.click('[data-out]')
  check('a click on the seat sends them home', await count('.mate.picked') === 0)
  const before = await g(picked)
  await p.click('.random')
  check('random takes somebody else and fills every place', await g(picked) !== before && await count('.mate.picked') === 1)
}

async function playAgain({ p, soon }) {
  await p.click('.shift .go')
  await soon('plays again', () => MJ.game.stats.screen === 1 && document.querySelector('.counter b')?.textContent === 'Day 1')
}
