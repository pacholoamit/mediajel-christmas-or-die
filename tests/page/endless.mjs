// The endless game on nightmare with a full team: sign, companions, posters, boss, calendar, a new day 9, the statistics.
const TOWN = [
  [3, 60, 60], [1, 58, 63], [4, 58, 66], [7, 68, 59], [7, 61, 57], [7, 58, 60], [7, 69, 68], [7, 60, 70], [3, 57, 57], [1, 70, 62],
  [7, 72, 64], [7, 64, 72], [9, 66, 56], [7, 55, 64], [1, 72, 60], [4, 73, 67], [9, 56, 69], [7, 66, 74],
]
const DRONES = 0, SPOT_SKILL = 14, NIGHTS = 12, LOST = 4

export default async (t) => {
  await opening(t)
  await drones(t)
  await aimedSkill(t)
  if (!t.touch) await doors(t)
  const met = { posters: 0, bosses: 0, broke: '' }
  for (let night = 0; night < NIGHTS && await oneNight(t, night, met); night++);
  t.check('the calendar rolls', !met.broke, met.broke || await t.text('.board-line'))
  await statistics(t)
  await backToTheCrew(t)
}

const push = ({ p, touch }, q) => (touch ? p.tap(q) : p.click(q))
const rests = (who) => MJ.game.blood.mates().find((m) => m.who === who).rest > 0

async function opening({ check, soon, text, shot, frames, start }) {
  await start(2, 3, [DRONES, 3, SPOT_SKILL])
  await soon('three companions', () => document.querySelectorAll('.skill').length === 3)
  await frames(12)
  check('the sign', /Day 1/.test(await text('.counter')), `${await text('.board-line')} | ${await text('.tags')}`)
  await shot('day1')
}

async function drones(t) {
  if (t.touch) await t.p.tap('.skill[data-place="0"]')
  else await t.press('e')
  await t.soon('E: the drones are out, the skill rests', rests, DRONES)
}

async function aimedSkill(t) {
  const { p, soon, shot, frames } = t
  if (t.touch) await p.tap('.skill[data-place="2"]')
  else await t.press('f')
  await soon('F asks for a spot', () => MJ.game.app.mode?.aim === 5)
  if (t.touch) await tapAndConfirm(t)
  else {
    await p.mouse.move(700, 300)
    await frames(12)
    await shot('aim')
    await p.mouse.click(700, 300)
  }
  await soon('and goes there', rests, SPOT_SKILL)
  await soon('and nothing is in hand', () => !MJ.game.app.mode)
}

async function tapAndConfirm({ p, shot, appears }) {
  await p.touchscreen.tap(500, 180)
  await appears('.plate .go:not(.waiting)')
  await shot('aim')
  await p.tap('.plate .go')
}

async function doors({ p, soon }) {
  await p.hover('.door:nth-child(3)')
  await soon('a door tells about its night', () => /Night 4/.test(document.querySelector('.card').textContent))
  await p.mouse.move(640, 300)
}

/** Builds what the money allows, waits for dusk and a boss, and takes the morning's cards. False once the game is over. */
async function oneNight(t, night, met) {
  await t.g((town) => { for (const [kind, x, y] of town) T.place(kind, x, y); T.run((s) => s.time > 95 || s.screen > 1, false) }, TOWN)
  await t.frames(20)
  if ((await t.stats()).screen === LOST) return false
  if (!met.posters) await poster(t, met)
  if (!met.bosses) await boss(t, met)
  if (await t.g(() => T.run((s) => s.screen > 1, false).screen) !== 5) return false
  await dawn(t, night, met)
  return true
}

async function poster({ g, check, text, shot }, met) {
  if (await g(() => document.querySelector('.poster').hidden)) return
  met.posters++
  await shot('poster')
  check('a card about somebody new', /\w/.test(await text('.poster')), await text('.poster'))
}

async function boss({ g, check, appears, text, shot }, met) {
  await g(() => { const { blood } = MJ.game; for (let i = 0; i < 900 && !blood.bosses().length && blood.stats().screen === 1; i++) blood.tick() })
  if (!await g(() => MJ.game.blood.bosses().length)) return
  met.bosses++
  check('a bar for the boss', await appears('.bosses li'), await text('.bosses'))
  await shot('boss')
}

async function dawn(t, night, met) {
  if (!await t.appears('.open-now.ajar') || await t.count('.bay') !== 7) met.broke = `calendar on night ${night + 1}`
  const { day } = await t.stats()
  if (day === 1 || day === 5) { await t.settled(); await t.shot(`dawn${day + 1}`) }
  for (const row of [1, 2]) {
    const key = row === 1 ? String(night % 3 + 1) : '1'
    await t.take(() => (t.touch ? t.p.tap(`.cards:nth-of-type(${row}) li:nth-child(1) .punch`, { force: true }) : t.press(key)))
  }
  if (!await t.goes('.calendar') || !await t.until(() => MJ.game.blood.stats().screen === 1)) met.broke = `no day after the cards of day ${day + 1}`
}

/** In the page: what sticks out of the statistics or of the screen. */
function room() {
  const story = document.querySelector('.story'), bottom = (e) => Math.round(e.getBoundingClientRect().bottom)
  const down = Math.max(bottom(story), bottom(document.querySelector('.again')))
  return { fits: story.scrollHeight <= story.clientHeight + 1 && down <= innerHeight, words: `${story.scrollHeight} in ${story.clientHeight}, down to ${down} of ${innerHeight}` }
}

async function statistics({ g, check, appears, settled, text, shot }) {
  await g(() => { T.run((s) => s.screen === 4 || s.day > 25) })
  await appears('.report')
  await settled()
  await shot('report')
  check('statistics', /HQ fell on day/.test(await text('.report')), await text('.report'))
  const { fits, words } = await g(room)
  check('all of it on one screen', fits, words)
}

async function backToTheCrew(t) {
  const kept = await t.g(() => localStorage.getItem('christmas-or-die-career'))
  t.check('kept in the browser', JSON.parse(kept).nights > 0, kept)
  await push(t, '.other')
  t.check('back on the crew board', await t.appears('.board'))
  await t.settled()
  await t.shot('crew-after')
}
