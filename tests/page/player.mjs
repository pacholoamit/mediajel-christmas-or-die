// The hands and eyes of every suite. What should happen is waited for, and the wait is counted in frames that the page
// has drawn: a busy computer gives it fewer in a second, and that must never make a check fail.
const PATIENCE = 360

/** Runs before the page's own scripts. */
export const countFrames = () => {
  window.framesDrawn = 0
  const next = () => { window.framesDrawn++; requestAnimationFrame(next) }
  requestAnimationFrame(next)
}

/** In the page: done once the camera has stood still for five frames, or after ten seconds of them. */
const standStill = () => new Promise((done) => {
  let was = '', still = 0, frames = 0
  const look = () => {
    const now = Object.values(MJ.game.camera.eye).map((v) => v.toFixed(3)).join()
    still = now === was ? still + 1 : 0
    was = now
    if (still < 5 && frames++ < 600) requestAnimationFrame(look)
    else done()
  }
  look()
})

/** In the page: done after so many frames, which is after the game has seen everything pressed before. */
const passFrames = (n) => new Promise((done) => {
  const next = () => (n-- > 0 ? requestAnimationFrame(next) : done())
  next()
})

/** In the page: done when nothing moves any more, except what moves for ever. */
const finishMoving = async () => {
  const moving = document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity)
  await Promise.allSettled(moving.map((a) => a.finished))
}

/** Window sizes that everything has to fit in. */
const DESKS = [[1920, 1080], [1440, 810], [1280, 720], [1024, 640]], PHONES = [[844, 390]]

export function player({ p, say, touch, ...more }) {
  const g = (f, a) => p.evaluate(f, a)
  const check = (what, ok, detail = '') => say(`${ok ? 'ok  ' : 'FAIL'} ${what} ${detail}`)
  const drawn = () => g(() => window.framesDrawn)
  const until = async (f, a) => {
    for (const end = await drawn() + PATIENCE; await drawn() < end; await p.waitForTimeout(30)) if (await g(f, a)) return true
    return !!await g(f, a)
  }
  const count = (q) => g((q) => document.querySelectorAll(q).length, q)
  const press = (key) => p.keyboard.press(key)

  return {
    ...more, p, say, touch, g, check, until, count, press,
    /** A check on what should be so any moment now. */
    soon: async (what, f, a) => check(what, await until(f, a)),
    appears: (q) => until((q) => !!document.querySelector(q), q),
    goes: (q) => until((q) => !document.querySelector(q), q),
    there: async (q) => await count(q) > 0,
    text: (q) => g((q) => document.querySelector(q)?.innerText.replace(/\s+/g, ' ') ?? '', q),
    stats: () => g(() => ({ ...MJ.game.blood.stats() })),
    frames: (n = 3) => g(passFrames, n),
    rest: () => g(standStill),
    /** Another game: who plays, with whom, and how hard. */
    async start(who, difficulty, mates = []) {
      await g((game) => MJ.game.app.start(game), { who, mates, difficulty })
      await g(passFrames, 12)
    },
    settled: () => g(finishMoving),
    /** Does `look` at every size, once everything has found its place. */
    async atEverySize(look) {
      for (const [width, height] of touch ? PHONES : DESKS) {
        await p.setViewportSize({ width, height })
        await g(passFrames, 3)
        await g(finishMoving)
        await look(`${width}x${height}`)
      }
    },
    /** Where a spot of the valley is on the screen, once the camera has stopped. */
    async spot(x, y, z = 0) {
      await g(standStill)
      return g((at) => MJ.game.renderer.project(...at), [x, y, z])
    },
    /** Does `act` until one more card of the morning is taken: the cards don't listen before the door is open. */
    async take(act) {
      const had = await count('.punch.mine')
      for (let i = 0; i < 60 && await count('.punch.mine') === had; i++) {
        await act()
        await g(passFrames, 3)
      }
    },
  }
}
