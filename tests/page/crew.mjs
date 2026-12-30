// The crew screen of somebody who has never played: who can be picked, and that everybody's picture shows.
const FROM_THE_START = ['Jake', 'Sadie', 'Dana', 'Ben', 'Hannah']

/** Name, whether they can be picked, and how large their picture is, for every card of one kind. */
const readCards = (kind) => [...document.querySelectorAll(`[data-kind="${kind}"]`)].map((card) => ({
  name: card.querySelector('b').textContent,
  locked: card.classList.contains('locked'),
  picture: Math.max(0, ...[...card.querySelectorAll('.photo img')].map((i) => i.naturalWidth)),
  waits: [...card.querySelectorAll('.lacks')].map((e) => e.textContent).join(),
}))
const names = (cards) => cards.map((c) => c.name).join(', ')

export default async ({ p, check, shot }) => {
  const page = await p.context().newPage()
  await page.goto(p.url())
  await page.waitForFunction(() => window.MJ?.game)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.waitForFunction(() => window.MJ?.game)
  await page.click('.title .go')
  await page.waitForSelector('.pass')

  const heroes = await page.evaluate(readCards, 'hero'), free = heroes.filter((h) => !h.locked)
  check('five can be picked from the start', names(free) === FROM_THE_START.join(', '), names(free))
  check('none of them is called new', await page.$('.pass .new') === null)
  const faceless = heroes.filter((h) => h.picture !== 64)
  check('everybody shows their picture, locked or not', heroes.length === 15 && !faceless.length, names(faceless))
  const silent = heroes.filter((h) => h.locked && !/\d+ nights?/.test(h.waits))
  check('a locked one still says when', !silent.length, names(silent))

  await page.click('.pass.locked')
  check('a click on a locked one picks nobody', await page.$('.pass.picked') === null)
  check('and their file shows the picture', await page.$eval('.file .photo img', (i) => i.naturalWidth) === 64)

  const mates = await page.evaluate(readCards, 'mate'), blank = mates.filter((m) => m.picture !== 64)
  check('every contractor shows their picture, locked or not', mates.length === 21 && !blank.length, names(blank))
  await page.screenshot({ path: shot.path('board') })
  await page.close()
}
