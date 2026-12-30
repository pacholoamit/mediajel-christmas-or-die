// Levels by real kills, which stop nothing, and the one pick after each night.
/** What there is money for first, then the rest. */
const TOWN = [
  [3, 60, 60], [1, 58, 63], [4, 58, 66], [7, 68, 59], [7, 61, 57], [7, 58, 60], [7, 69, 68], [7, 60, 70], [7, 72, 64], [7, 64, 72], [9, 66, 56],
  [1, 55, 66], [3, 55, 62], [7, 64, 55], [7, 56, 57], [7, 73, 60], [7, 73, 69], [7, 56, 70], [7, 68, 73], [1, 55, 59], [4, 62, 74], [9, 70, 72],
  [7, 76, 64], [7, 64, 77], [7, 52, 64], [7, 64, 51], [8, 71, 56], [8, 58, 74],
]
const GUN_NEST = 7, ROUNDS = 14, FIRST_GIFT = 21
/** Stands for chance while a game starts, so that it's always the same map and swarm. On others this town falls on night 4 now and then. */
const KIND_MAP = 0.25

/** On easy, so that the town lives through all of them. */
export default async (t) => {
  await onKindMap(t, () => t.start(0, 0))
  await build(t)
  await firstLevel(t)
  const tally = { seen: new Set(), gifts: 0, multi: 0 }
  for (let round = 0; round < ROUNDS; round++) {
    const s = await t.g(night, TOWN)
    if (s.screen !== 5) { t.say(`     ended on screen ${s.screen}, day ${s.day + 1}`); break }
    await morning(t, { round, s, tally })
    await build(t)
  }
  const { day, level } = await t.stats()
  await t.shot('after')
  t.check('mornings went by', day > 3 && tally.gifts > 1 && tally.multi > 0, `day ${day + 1}, level ${level}, ${tally.seen.size} cards seen, ${tally.gifts} gifts taken, ${tally.multi} mornings with more than one rank`)
}

async function onKindMap({ g }, start) {
  await g((number) => { window.chance = Math.random; Math.random = () => number }, KIND_MAP)
  await start()
  await g(() => { Math.random = window.chance })
}

/** In the page: to the next morning. Whatever there is money for gets built on the way, as players do. */
function night(town) {
  let steps = 0
  return T.run((s) => {
    if (++steps % 300 === 0) for (const [kind, x, y] of town) T.place(kind, x, y)
    return s.screen !== 1
  }, false)
}

const build = ({ g }) => g((list) => { for (const [kind, x, y] of list) T.place(kind, x, y) }, TOWN)
const card = (row, i) => `.cards:nth-of-type(${row + 1}) li:nth-child(${i + 1}) .punch`
const click = ({ p, take }, row, i) => take(() => p.click(card(row, i), { force: true }))
const taken = (ids) => ids.map((i) => MJ.game.blood.card(i).taken)
const untilLevel = () => T.run((s) => s.level > 1 || s.screen !== 1, false)

/** The first level comes in the middle of a night: it lights up, and neither the clock nor the hands stop for it. */
async function firstLevel(t) {
  await t.press(String(GUN_NEST))
  let s = await t.g(untilLevel)
  for (let night = 0; s.screen === 5 && night < 3; night++) {
    for (const row of [0, 1]) await click(t, row, 0)
    await t.goes('.calendar')
    await build(t)
    await t.press(String(GUN_NEST))
    s = await t.g(untilLevel)
  }
  t.check('a level comes at night', s.screen === 1 && s.level > 1, `day ${s.day + 1}, level ${s.level}, owed ${s.owed}`)
  t.check('it lights up', await t.appears('.learned.up'))
  t.check('and says what is owed', /\+\d+ at dawn/.test(await t.text('.learned')), await t.text('.learned'))
  await t.shot('levelup')
  await t.soon('the clock runs', (then) => MJ.game.blood.stats().time > then + 0.5, (await t.stats()).time)
  t.check('and nothing opens', !await t.there('.calendar'))
  t.check('build mode stays in hand', await t.g(() => MJ.game.app.mode?.which) === GUN_NEST)
  t.check('the light goes out', await t.goes('.learned.up'))
}

async function morning(t, { round, s, tally }) {
  await t.appears('.calendar')
  if (round === 0) await tooEarly(t)
  await t.appears('.open-now.ajar')
  await t.settled()
  const offer = await readOffer(t, s)
  await checkOffer(t, offer)
  offer.ids.forEach((i) => tally.seen.add(i))
  if (Math.max(...offer.brings) > 1 && tally.multi++ === 0) await t.shot('dawn-more')
  if (round === 0) await firstMorning(t, s)
  if (await pickBoth(t, offer, round) >= FIRST_GIFT) tally.gifts++
  const { owed, screen } = await t.stats()
  if (screen !== 1) t.check('one screen, then the day', false, `screen ${screen}`)
  if (owed !== Math.max(0, s.owed - 2)) t.check('what is owed', false, `${s.owed} to ${owed}`)
}

/** Within one moment of the page, so that the door can't open between the press and the look. */
async function tooEarly({ g, check }) {
  const { early, took } = await g(() => {
    const early = !document.querySelector('.open-now.ajar')
    document.querySelector('.calendar').dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true }))
    return { early, took: !!document.querySelector('.punch.mine') }
  })
  check('a press before the door is open is ignored', !early || !took, early ? '' : '(the door was open already)')
}

/** What the game offers, and what the cards say about it. */
async function readOffer({ g }, { option0, option1, option2, own0, own1, own2 }) {
  const ids = [option0, option1, option2, own0, own1, own2], words = await g((ids) => ids.map((i) => MJ.game.blood.card(i)), ids)
  const shown = await g(() => [...document.querySelectorAll('.punch')].map((b) => ({
    name: b.querySelector('b').textContent,
    gift: b.classList.contains('gift'),
    more: b.querySelector('.more').textContent,
  })))
  return { ids, words, shown, brings: words.map((w) => w.brings) }
}

const listed = (cards) => cards.map(({ name, more, brings, taken }) => `${name} ${more ?? `${taken}+${brings}`}`).join(', ')

/** Reports only what's wrong: with a line for every morning nobody would read them. */
async function checkOffer({ g, check }, { ids, words, shown }) {
  const says = ({ taken, brings }, gift) => (gift ? `Gift, ${taken ? `${taken} so far` : 'counts once'}` : `+${brings} ${brings === 1 ? 'rank' : 'ranks'}`)
  const wrong = shown.some((c, i) => c.name !== words[i]?.name || c.more !== says(words[i], c.gift))
  if (wrong) check('cards match the game', false, `${listed(shown)} / ${listed(words)}`)
  const gifts = shown.map((c, i) => (c.gift ? i : -1)).filter((i) => i >= 0)
  if (shown.length !== 6 || Math.min(...ids) < 0 || gifts.length !== 1 || gifts[0] > 2) check('three each, one of the first a gift', false, listed(shown))
  const cut = await g(cutCards)
  if (cut.length) check('everything fits', false, cut.join(' | '))
}

/** In the page: cards whose words don't fit on them, and an offer that doesn't fit behind the door. */
function cutCards() {
  const wide = (e) => e.scrollWidth > e.clientWidth + 1, high = (e) => e.scrollHeight > e.clientHeight + 1
  const box = (q) => document.querySelector(q).getBoundingClientRect(), room = box('.open-now .inside'), offer = box('.offer')
  const cards = [...document.querySelectorAll('.punch')].filter((e) => high(e) || wide(e) || [...e.querySelectorAll('.ranks')].some(wide))
  const sticksOut = offer.top < room.top || offer.bottom > room.bottom
  return [...cards.map((e) => e.innerText.replace(/\s+/g, ' ')), ...(sticksOut ? [`room ${Math.round(room.height)}, needs ${Math.round(offer.height)}`] : [])]
}

async function firstMorning({ check, stats, text, wait, shot }, { day }) {
  await shot('dawn')
  const { time } = await stats()
  await wait(400)
  check('time stands still in the morning', (await stats()).time === time)
  check('the headline', new RegExp(`Night ${day} held. Pick one of each.`).test(await text('.offer h2')), `${await text('.offer h2')} ${await text('.offer > p')} ${await text('.levels')}`)
}

/** A gift in every other round and different cards, by keys and by clicks in turn. Gives back the town's card. */
async function pickBoth(t, { ids, brings }, round) {
  const a = ids.slice(0, 3).findIndex((i) => i >= FIRST_GIFT === (round % 2 === 0)), b = round % 3, both = [ids[a], ids[3 + b]]
  const before = await t.g(taken, both)
  if (round % 2) await pickByClicks(t, a, b, round)
  else for (const i of [a, b]) await t.take(() => t.press(String(i + 1)))
  if (!await t.goes('.calendar')) t.check('the calendar goes', false, `round ${round}`)
  await t.until(() => MJ.game.blood.stats().screen !== 5)
  const after = await t.g(taken, both), gain = [brings[a], brings[3 + b]]
  if (after.some((n, i) => n !== before[i] + gain[i])) t.check('both picks bring what they said', false, JSON.stringify([both, before, gain, after]))
  return ids[a]
}

/** The second row first: the morning has to wait for the other one. */
async function pickByClicks(t, a, b, round) {
  await click(t, 1, b)
  await t.frames(12)
  if (!await t.there('.calendar') || (await t.stats()).option0 < 0) t.check('stays open for the other row', false)
  if (round === 1) await t.shot('dawn-half')
  await click(t, 0, a)
}
