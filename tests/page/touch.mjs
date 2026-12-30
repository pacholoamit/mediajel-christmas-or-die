// Fingers, as the browser reports them: dragging, pinching, building, sending people and looking at things.
const FLOODLIGHT = 11, WALL = 5

export default async (t) => {
  await t.skipLevels()
  const hand = await fingers(t)
  for (const part of [dragging, trembling, pinching, building, draggingInHand, wall, cancelling, shortage, looking, sending]) await part(t, hand)
}

/** Fingers on the glass. Every one is [x, y]; `to` moves them all in small steps. */
async function fingers({ p, frames }) {
  const line = await p.context().newCDPSession(p)
  const touch = (type, at) => line.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) })
  let on = []
  const hand = {
    async down(...at) { for (let i = 0; i < at.length; i++) await touch('touchStart', at.slice(0, i + 1)); on = at },
    async to(...at) {
      for (let k = 1; k <= 8; k++) {
        await touch('touchMove', at.map(([x, y], i) => [on[i][0] + (x - on[i][0]) * k / 8, on[i][1] + (y - on[i][1]) * k / 8]))
        await frames(1)
      }
      on = at
    },
    async up() { await touch('touchEnd', []); on = []; await frames() },
  }
  return hand
}

const eye = () => ({ ...MJ.game.camera.eye })
const ground = (at) => MJ.game.camera.pick(...at)
const built = () => MJ.game.blood.stats().built
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const inHand = () => MJ.game.app.mode

async function dragging({ g, check, frames, rest }, hand) {
  await rest()
  const a = [520, 210], b = [380, 150], held = await g(ground, a), from = await g(eye)
  await hand.down(a)
  await hand.to(b)
  await frames(5)
  const under = await g(ground, b), now = await g(eye)
  await hand.up()
  check('a finger drags the ground along', apart(held, under) < 0.6 && apart([from.x, from.y], [now.x, now.y]) > 2, `${apart(held, under).toFixed(2)} off`)
  check('and looks at nothing', await g(() => MJ.game.blood.stats().inspected) < 0)
}

async function trembling({ g, p, check, rest }, hand) {
  await rest()
  const from = await g(eye)
  await hand.down([420, 180])
  await hand.to([426, 184])
  await hand.up()
  const now = await g(eye)
  check('a trembling finger moves nothing', apart([from.x, from.y], [now.x, now.y]) < 0.01)
}

async function pinching({ g, check, rest }, hand) {
  const middle = [420, 180], pinch = async (from, to) => {
    await rest()
    const before = await g(eye), held = await g(ground, middle)
    await hand.down([420 - from, 180], [420 + from, 180])
    await hand.to([420 - to, 180], [420 + to, 180])
    await rest()
    const after = await g(eye), under = await g(ground, middle)
    await hand.up()
    return { times: after.distance / before.distance, off: apart(held, under) }
  }
  const apartNow = await pinch(60, 90)
  check('spreading two fingers goes closer', Math.abs(apartNow.times - 60 / 90) < 0.05, apartNow.times.toFixed(2))
  check('around the spot between them', apartNow.off < 1, `${apartNow.off.toFixed(2)} off`)
  const together = await pinch(90, 60)
  check('closing them goes back', Math.abs(together.times - 90 / 60) < 0.08, together.times.toFixed(2))
}

/** What the plate says, and whether its first button waits for a spot. */
const plate = () => { const go = document.querySelector('.plate .go'); return { words: document.querySelector('.plate').innerText, waits: go?.classList.contains('waiting') } }

async function building({ p, g, check, soon, spot, rest, frames }) {
  await g(() => MJ.game.app.home())
  await frames()
  await rest()
  await p.tap(`[data-kind="${FLOODLIGHT}"]`)
  await soon('a tap takes a building in hand', (kind) => MJ.game.app.mode?.which === kind, FLOODLIGHT)
  await frames(12)
  const first = await g(plate), had = await g(built)
  check('it asks for a spot', first.waits && /Tap a spot/.test(first.words), first.words)
  await p.tap('.plate .go')
  await soon('and says so when there is none', () => /Tap a spot first/.test(document.querySelector('.nope').textContent))
  await p.touchscreen.tap(...await spot(60, 60))
  await soon('a tap on the ground aims', () => !document.querySelector('.plate .go').classList.contains('waiting'))
  check('and builds nothing yet', await g(built) === had)
  await p.tap('.plate .go')
  await soon('Build here builds', (had) => MJ.game.blood.stats().built === had + 1, had)
}

async function draggingInHand({ g, check }, hand) {
  const had = await g(built), from = await g(eye)
  await hand.down([300, 150])
  await hand.to([420, 190])
  await hand.up()
  const now = await g(eye), { waits } = await g(plate)
  check('dragging with a building in hand only moves the view', now.x < from.x - 1 && waits && await g(built) === had)
}

async function wall({ p, g, soon, spot, press, check }) {
  await g(() => MJ.game.app.home())
  await p.tap(`[data-kind="${WALL}"]`)
  const had = await g(built)
  await p.touchscreen.tap(...await spot(58.5, 58.5))
  await p.touchscreen.tap(...await spot(63.5, 58.5))
  await soon('two taps aim a wall', () => !document.querySelector('.plate .go').classList.contains('waiting'))
  check('that is not there yet', await g(built) === had)
  await p.tap('.plate .go')
  await soon('and the button builds all six', (had) => MJ.game.blood.stats().built === had + 6, had)
}

async function cancelling({ p, g, check, soon, goes }) {
  await p.tap('.plate button:not(.go)')
  await soon('Cancel puts it down', () => MJ.game.app.mode === null)
  check('and the plate goes', await goes('.plate.in-hand'))
}

/** Gun nests until nobody is left, then one more. */
async function shortage({ p, g, soon, check }) {
  await g(() => { for (let i = 0; i < 12; i++) T.fit(7) })
  await p.tap('[data-kind="7"]')
  await soon('says what is missing', () => /Not enough/.test(document.querySelector('.plate .short')?.textContent ?? ''))
  await p.tap('.plate button:last-child')
  await soon('and Cancel puts that down too', () => MJ.game.app.mode === null)
  check('nothing is in hand', await g(inHand) === null)
}

async function looking({ p, g, soon, spot }) {
  await p.touchscreen.tap(...await spot(64, 64, 1))
  await soon('a tap looks at a building', () => MJ.game.blood.stats().inspected === 0 && /HQ/.test(document.querySelector('.plate').innerText))
}

async function sending({ p, g, soon, spot }) {
  await p.tap('.who')
  await soon('a tap on the card selects the hero', () => MJ.game.blood.stats().selected === 1)
  const { x, y } = await g(() => MJ.game.blood.players()[0])
  await p.touchscreen.tap(...await spot(x - 6, y - 2))
  await soon('a tap on the ground sends them', ([x, y]) => { const h = MJ.game.blood.players()[0]; return Math.hypot(h.x - x, h.y - y) > 1 }, [x, y])
  await p.tap('.plate button')
  await soon('Done lets go of them', () => MJ.game.blood.stats().selected === 0)
}
