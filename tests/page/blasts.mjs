// Fire, measured in the picture: a gift bomb from the key to the last of its smoke, the same with less motion, and one among the swarm.
const BLAST = 3, BURNING = 6, PIECES = 7, FLOATS = 12;
/** Where to look, east of the crater and above it: into the fire, three times into the smoke past the blackened ground, and at the snow beside it. */
const PLACES = [[0, 2.5], [-1.5, 6], [0, 6], [1.5, 6], [7, 0]], SMOKE = [1, 2, 3], SNOW = 4;

/** In the page: writes down for every frame which messages the rules send, and the colours at all places. */
function watch({ at: [x, y], places, floats }) {
  const { renderer } = MJ.game, draw = window.unwatched ??= renderer.draw, gl = document.querySelector('canvas').getContext('webgl2');
  const size = 24, pixels = new Uint8Array(size * size * 4), list = window.seen = [];
  const average = (k) => { let sum = 0; for (let i = k; i < pixels.length; i += 4) sum += pixels[i]; return sum / size / size; };
  const colour = ([east, height]) => {
    const [px, py] = renderer.project(x + east, y, height), scale = gl.drawingBufferWidth / innerWidth;
    gl.readPixels(px * scale - size / 2, gl.drawingBufferHeight - py * scale - size / 2, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return [0, 1, 2].map(average);
  };
  renderer.draw = (picture) => {
    draw(picture);
    list.push({ shapes: Array.from({ length: picture.spriteCount }, (_, i) => picture.sprites[i * floats + 10]), colours: places.map(colour) });
  };
}

const mean = (list, place) => [0, 1, 2].map((k) => list.reduce((sum, f) => sum + f.colours[place][k] / list.length, 0));
const far = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));

/** A gift bomb on a quiet valley, by key and click. Answers how much warmer it got over the crater, and how much brighter beside it. */
async function dropped({ p, g, until, press, frames, shot, spot }, at, name) {
  const [px, py] = await spot(...at), frame = async () => (await g(() => window.seen.slice(-1)))[0];
  await g(watch, { at, places: PLACES, floats: FLOATS });
  await frames(12);
  const before = await g(() => window.seen.slice(-10)), was = PLACES.map((_, place) => mean(before, place));
  await press('g');
  await p.mouse.click(px, py);
  const fell = await until((shape) => window.seen.at(-1).shapes.includes(shape), BLAST);
  await frames(14);
  await shot(name);
  const gone = await until((shape) => !window.seen.at(-1).shapes.includes(shape), BLAST);
  const { colours } = await frame(), smoke = Math.max(...SMOKE.map((place) => far(colours[place], was[place])));
  await shot(`${name}-smoke`);
  // Whoever walks by covers one place for a while, so one clear place is enough. The smoke of a gift bomb outlasts a single wait.
  const isClear = ({ was, places }) => places.some((place) => window.seen.at(-1).colours[place].every((v, k) => Math.abs(v - was[place][k]) < 3)), what = { was, places: SMOKE };
  const clear = await until(isClear, what) || await until(isClear, what), seen = await g(() => window.seen);
  const warmth = ([red, , blue]) => red - blue, light = (c) => (c[0] + c[1] + c[2]) / 3;
  return {
    fell: fell && gone, smoke, clear,
    fire: Math.max(...seen.map((f) => warmth(f.colours[0]))) - warmth(was[0]),
    glare: Math.max(...seen.map((f) => light(f.colours[SNOW]))) - light(was[SNOW]),
  };
}

/** In the page: lets the night go on until so many zombies stand close together, and drops a gift bomb there. Answers whether it came to that. */
function strikeTheSwarm(enough) {
  const { blood, camera } = MJ.game, SIZE = 10, CLIP = 5, FALLEN = 4, KINDS = [30, 35], sum = (list) => list.reduce((a, b) => a + b, 0);
  const crowded = () => {
    const { instances, counts } = blood.scene(), first = sum(counts.slice(0, KINDS[0]));
    const standing = Array.from({ length: sum(counts.slice(...KINDS)) }, (_, i) => instances.slice((first + i) * SIZE, (first + i + 1) * SIZE)).filter((z) => z[CLIP] !== FALLEN);
    return standing.find(([x, y]) => standing.filter(([a, b]) => Math.hypot(a - x, b - y) < 3).length >= enough);
  };
  let spot = null, steps = 0;
  const due = (s) => s.night > 0.9 && s.bombRest <= 0 && steps++ % 60 === 0;
  T.run((s) => {
    if (due(s)) spot = crowded();
    return spot || s.screen === MJ.SCREEN.LOST;
  });
  if (!spot) return false;
  camera.place(spot[0], spot[1], 20);
  blood.order(0, MJ.ORDER.STRIKE, { which: 0, x: spot[0], y: spot[1] });
  return true;
}

export default async (t) => {
  const { p, g, check, soon, shot, frames } = t, at = [55, 71], one = await dropped(t, at, 'fire');
  check('a gift bomb falls where it was sent', one.fell);
  check('fire over the crater', one.fire > 60, `${one.fire.toFixed(0)} warmer`);
  check('smoke is still there when the rules have forgotten the blast', one.smoke > 8, `changed by ${one.smoke.toFixed(1)}`);
  check('then the view is clear again', one.clear);

  await g(() => { T.run((s) => s.bombRest <= 0); });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  const quiet = await dropped(t, at, 'calm');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  check('with less motion it flashes less', quiet.fire > 60 && quiet.glare < one.glare * 0.8, `${quiet.glare.toFixed(1)} instead of ${one.glare.toFixed(1)}`);

  check('a swarm comes', await g(strikeTheSwarm, 14));
  const sent = (shape) => window.seen.some((f) => f.shapes.includes(shape));
  await soon('a blast tears the dead to pieces', sent, PIECES);
  await soon('and leaves somebody burning', sent, BURNING);
  await frames(20);
  await shot('swarm');
};
