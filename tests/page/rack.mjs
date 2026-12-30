// What the build rack says about a building: its price, what it needs, and what stops it, with time standing still.
const BUNKHOUSE = 1, GENERATOR = 3, GUN_NEST = 7, TESLA_TREE = 10

export default async (t) => {
  await t.start(0, 0)
  await t.press('Space')
  for (const part of [prices, noPower, noPeople, noMoney, otherButtons]) await part(t)
}

/** The card of one building while the mouse is on it. */
async function cardOf({ p, g, frames }, kind) {
  await p.mouse.move(700, 200)
  await p.hover(`[data-kind="${kind}"]`)
  await frames(12)
  return g(() => { const word = (q) => document.querySelector(`.card ${q}`)?.textContent ?? ''; return { title: word('b'), needs: word('.needs'), stop: word('.stop') } })
}

async function prices(t) {
  const plans = await t.g(() => MJ.game.blood.catalogue()), wants = {
    [TESLA_TREE]: `$${plans[TESLA_TREE].cost}, ${plans[TESLA_TREE].crew} people, ${plans[TESLA_TREE].power} power`,
    [GENERATOR]: `$${plans[GENERATOR].cost}, ${plans[GENERATOR].crew} people, makes ${-plans[GENERATOR].power} power`,
    [BUNKHOUSE]: `$${plans[BUNKHOUSE].cost}, ${plans[BUNKHOUSE].power} power, ${plans[BUNKHOUSE].beds} beds`,
  }
  for (const [kind, needs] of Object.entries(wants)) {
    const card = await cardOf(t, kind)
    t.check(`${card.title}: price and needs`, card.title === plans[kind].name && card.needs === needs && !card.stop, `${card.needs} ${card.stop}`)
  }
}

const buy = (t, kind, times = 1) => t.g(([kind, times]) => { for (let i = 0; i < times; i++) T.fit(kind) }, [kind, times])
const spare = ({ g }) => g(() => { const s = MJ.game.blood.stats(); return { people: s.beds - s.crew, power: s.supply - s.draw, cash: s.cash, income: s.income } })

async function noPower(t) {
  await buy(t, TESLA_TREE)
  const { stop } = await cardOf(t, TESLA_TREE)
  t.check('says that power is missing, and what makes it', stop === 'Not enough power. A generator makes 16.', stop)
}

async function noPeople(t) {
  const { people } = await spare(t)
  await buy(t, GUN_NEST, Math.floor(people / 2))
  const { stop } = await cardOf(t, GUN_NEST)
  t.check('says that people are missing, and who has beds', stop === 'Not enough people. A bunkhouse has beds for 8.', stop)
}

async function noMoney(t) {
  await buy(t, BUNKHOUSE, 4)
  const { cash, income } = await spare(t), { cost } = (await t.g(() => MJ.game.blood.catalogue()))[BUNKHOUSE], short = cost - cash
  const seconds = Math.ceil(short / income * 60), { stop } = await cardOf(t, BUNKHOUSE)
  t.check('says how much money is missing, and for how long', short > 0 && stop === `$${Math.ceil(short)} short, about ${seconds} ${seconds === 1 ? 'second' : 'seconds'} of income.`, stop)
}

async function otherButtons({ p, soon, press }) {
  const says = ([title, words]) => { const c = document.querySelector('.card'); return !c.hidden && c.querySelector('b').textContent === title && c.textContent.includes(words) }
  await p.hover('.sell')
  await soon('Sell says what it gives back', says, ['Sell', 'Half its price comes back.'])
  await p.hover('.hire')
  await soon('Hire says how many there are', says, ['Hire a guard', '0 guards so far'])
  await p.hover('.who')
  await soon('the hero says what the last rank brings', says, ['Hand cannon', 'With the last rank'])
  await press('Space')
}
