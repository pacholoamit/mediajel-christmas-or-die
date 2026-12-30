// Every card a morning can offer, with the longest line it can carry: chance alone would take many games to show them all.
export default async (t) => {
  await t.g(() => { T.run((s) => s.screen > 1, false) })
  t.check('a morning opens', await t.appears('.open-now.ajar'))
  await t.atEverySize(async (size) => {
    const { tried, cut } = await t.g(tryAll)
    await t.shot(size)
    t.check(`${size}: every card fits`, tried > 30 && !cut.length, `${tried} tried. ${cut.join(' | ')}`)
  })
}

/** In the page: writes one card after the other on the ones that are open, and gives back those that are too small for it. */
function tryAll() {
  const { blood } = MJ.game, ids = Array.from({ length: 45 }, (_, id) => id).filter((id) => blood.card(id).name)
  const over = (e) => Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight)
  const write = (card, words) => Object.entries(words).forEach(([q, text]) => { card.querySelector(q).textContent = text })
  const small = ids.map((id) => {
    const { name, does } = blood.card(id), gift = MJ.isGift(id)
    const cards = [...document.querySelectorAll(gift ? '.punch.gift' : '.punch:not(.gift)')]
    cards.forEach((card) => write(card, { b: name, '.what': does, '.more': gift ? 'Gift, 12 so far' : '+3 ranks' }))
    const most = Math.max(...cards.flatMap((card) => [over(card), over(card.querySelector('.ranks'))]))
    return { name, most }
  })
  return { tried: ids.length, cut: small.filter((c) => c.most > 1).map((c) => `${c.name} by ${c.most}`) }
}
