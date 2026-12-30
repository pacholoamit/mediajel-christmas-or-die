// The statistics with the longest texts there can be: many nights, many power-ups, and everybody new at once.
/** The longest game that still gets the power-ups in full size, and one far longer than any so far. */
const GAMES = [{ nights: 40, kinds: 20 }, { nights: 99, kinds: 33 }]

export default async (t) => {
  await t.g(lengthen)
  await t.g(() => { T.run((s) => s.screen === 4 || s.day > 25) })
  t.check('the statistics open', await t.appears('.report'))
  for (const game of GAMES) await oneGame(t, game)
}

async function oneGame(t, game) {
  await t.g((game) => T.statistics(game), game)
  const words = await t.text('.report'), about = `${game.nights} nights`
  t.check(`${about}: the longest texts`, words.includes(`HQ fell on day ${game.nights + 1}`) && words.includes('234,567') && /and \d+ more/.test(words), words)
  t.check(`${about}: every power-up`, await t.count('.taken li') === game.kinds, await t.count('.taken li'))
  await t.atEverySize(async (size) => {
    await t.shot(`${game.nights}-${size}`)
    await fits(t, `${about}, ${size}`, game)
  })
}

async function fits({ g, check }, where, { nights }) {
  const is = await g(measure), narrowest = Math.min(...is.bars)
  check(`${where}: all of it on one screen`, is.high <= is.room + 1 && Math.max(is.story, is.buttons) <= is.screen, `${is.high} in ${is.room}, down to ${is.story} and ${is.buttons} of ${is.screen}`)
  check(`${where}: no text is cut`, !is.cut.length, is.cut.join(' | '))
  check(`${where}: every night has a bar`, is.bars.length === nights && narrowest >= 1, `${is.bars.length}, the narrowest ${narrowest.toFixed(1)}`)
  check(`${where}: no number runs into the next`, !is.collide.length, is.collide.join(' | '))
}

/** In the page: `T.statistics` opens the statistics again as if somebody had played such a game, with the longest names in the team. */
function lengthen() {
  const real = MJ.reportScreen, { app, blood } = MJ.game
  const longest = (list) => list.map((_, i) => i).sort((a, b) => list[b].name.length - list[a].name.length)
  const [who] = longest(app.heroes), mates = longest(app.mates)
  const gifts = Array.from({ length: 45 }, (_, id) => id).filter((id) => MJ.isGift(id) && blood.card(id).name).map((id) => ({ id, name: blood.card(id).name }))
  const large = { score: 9876543, stopped: 234567, bosses: 88, earned: 876543, shots: 8888888, lost: 2345, lostPeople: 3456 }
  const me = { who, stopped: 123456, abilities: 188, downs: 122 }

  const report = (was, nights, kinds) => ({
    ...was, ...large, held: nights, town: was.town.map((_, i) => (i < kinds ? 3 : 0)),
    nights: Array.from({ length: nights }, (_, i) => ({ day: i + 1, stopped: 99 * (i + 1), lost: 120, hq: 1 })),
    sources: [...was.sources].sort((a, b) => b.name.length - a.name.length).map((c, i) => ({ ...c, stopped: 65432 - i * 999 })),
    players: [{ ...was.players[0], ...me, ranks: was.town.map((_, i) => (i < kinds ? 3 : 0)) }],
  })
  const mornings = (nights, given) => Array.from({ length: nights }, (_, i) => ({ cards: given.length ? [given[i % given.length]] : [], boss: i % 3 === 0 }))

  app.career.fresh = () => ({ heroes: app.heroes.map((_, i) => i), mates, places: 2 })
  MJ.reportScreen = (app, kit, facts) => {
    T.statistics = ({ nights, kinds }) => {
      app.team = { who, mates: mates.slice(0, 3), difficulty: MJ.DIFFICULTIES.length - 1 }
      const given = gifts.slice(0, Math.max(0, kinds - facts.report.town.length))
      real(app, kit, { ...facts, day: nights + 1, seconds: nights * 121, report: report(facts.report, nights, kinds), history: mornings(nights, given) })
    }
    real(app, kit, facts)
  }
}

/** In the page: how high the statistics are, how wide the bars, which texts are cut, and which numbers touch. */
function measure() {
  const story = document.querySelector('.story'), all = (q) => [...story.querySelectorAll(q)], box = (e) => e.getBoundingClientRect()
  const bottom = (q) => Math.round(box(document.querySelector(q)).bottom)
  const cut = all('dd, dt, h2, h3, .causes span').filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
  // The words themselves: their boxes are as narrow as the bars.
  const numbers = all('.bars small').filter((e) => e.textContent).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r })
  const end = box(document.querySelector('.causes')).left, next = (i) => (i + 1 < numbers.length ? box(numbers[i + 1]).left - 2 : end)
  return {
    high: story.scrollHeight, room: story.clientHeight, story: bottom('.story'), buttons: bottom('.again'), screen: innerHeight,
    bars: all('.bars i').map((e) => box(e).width), cut: cut.map((e) => e.textContent),
    collide: numbers.filter((e, i) => box(e).right > next(i)).map(String),
  }
}
