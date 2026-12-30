// The title: blood that keeps coming, on the name and on the snow behind it; a still picture when the window changes; and
// nothing left running once it's gone.
export default async ({ p, say, shot, wait, w, h }) => {
  const g = (f, a) => p.evaluate(f, a), check = (n, ok, m = '') => say(`${ok ? 'ok  ' : 'FAIL'} ${n} ${m}`);
  const stains = () => g(() => MJ.game.renderer.stats().stains);
  /** How much of the title's canvas is red, in thousandths. */
  const red = () => g(() => {
    const from = document.querySelector('.title canvas'), c = new OffscreenCanvas(320, 180).getContext('2d');
    c.drawImage(from, 0, 0, 320, 180);
    const { data } = c.getImageData(0, 0, 320, 180), isBlood = (i) => data[i + 3] > 100 && data[i] > 40 && data[i] > data[i + 1] * 3;
    return Math.round(Array.from({ length: 320 * 180 }, (_, i) => i * 4).filter(isBlood).length / (320 * 180) * 1000);
  });
  /** Resolves once `test` holds, or answers false after `most` milliseconds. */
  const until = async (test, most) => { for (let t = 0; t < most; t += 100) { if (await test()) return true; await wait(100); } return false; };

  /** Long, because other programs may be keeping the computer busy. */
  const PATIENCE = 60000;

  // The first burst comes right away, so what was there before it is watched from inside the page.
  await g(() => { window.fewest = Infinity; const look = () => { window.fewest = Math.min(window.fewest, MJ.game.renderer.stats().stains); requestAnimationFrame(look); }; look(); });
  await p.keyboard.press('Escape');
  await p.click('.over');
  await p.click('.over');
  await p.waitForSelector('.title canvas');
  check('the first burst stains the snow', await until(async () => await stains() > 0, PATIENCE), await stains());
  const clean = await g(() => window.fewest);
  check('which was clean before', clean === 0, clean);
  check('and leaves blood on the name', await until(async () => await red() > 5, PATIENCE), `${await red()} thousandths`);
  const first = await stains();
  check('another one follows by itself', await until(async () => await stains() > first, PATIENCE), `${first} to ${await stains()} stains`);
  await shot('bleeding');

  const covers = () => g(() => { const r = document.querySelector('.title canvas').getBoundingClientRect(); return [r.left, r.top, r.width - innerWidth, r.height - innerHeight].every((v) => Math.abs(v) < 1.5) && document.documentElement.scrollWidth <= innerWidth; });
  check('the blood can reach the whole window', await covers());
  await p.setViewportSize({ width: w - 300, height: h - 90 });
  check('in a smaller window too', await until(covers, PATIENCE));
  const picture = () => g(() => document.querySelector('.title canvas').toDataURL());
  /** Whether nothing moves for half a second. */
  const still = async () => { const before = await picture(); await wait(500); return before === await picture(); };
  check('there it stands still', await until(still, PATIENCE) && await red() > 5, `${await red()} thousandths`);

  const canvas = await p.$('.title canvas');
  await p.click('.title .go');
  check('leaving gives the graphics card its memory back', await until(() => canvas.evaluate((c) => c.getContext('webgl2').isContextLost()), PATIENCE));
};
