// The grid on the ground while building, measured in the picture: lines near the pointer, and marks where the building has no room.
export default async ({ p, g, check, shot, press, frames, spot }) => {
  /** The average colour on the screen of each stretch of ground, given as [x, y, wide, long]. */
  const colours = async (places) => g(async ([png, list]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), { width, height } = image, c = new OffscreenCanvas(width, height).getContext('2d');
    c.drawImage(image, 0, 0);
    const { data } = c.getImageData(0, 0, width, height), at = (x, y) => { const [px, py] = MJ.game.renderer.project(x, y, 0).map(Math.round); return (py * width + px) * 4; };
    return list.map(([x, y, wide, long]) => {
      const spots = Array.from({ length: 121 }, (_, i) => at(x + ((i % 11) / 10 - 0.5) * wide, y + (Math.floor(i / 11) / 10 - 0.5) * long));
      return [0, 1, 2].map((k) => spots.reduce((sum, i) => sum + data[i + k], 0) / spots.length);
    });
  }, [(await p.screenshot()).toString('base64'), places]);
  const light = ([red, green, blue]) => (red + green + blue) / 3, redness = ([red, green, blue]) => red / (green + blue) * 200;

  // Every game has a valley of its own: look for open ground, 7 cells by 6, and put up two houses there with one cell between them.
  const [x, y] = await g(() => {
    const { open } = MJ.game.blood.scene(true), isFree = (left, top) => Array.from({ length: 42 }, (_, i) => open[(top + Math.floor(i / 7)) * 128 + left + (i % 7)]).every(Boolean);
    for (let i = 0; i < open.length; i++) if (isFree(i % 128, Math.floor(i / 128))) return [i % 128, Math.floor(i / 128)];
    throw new Error('no open ground in this valley');
  });
  check('the houses stand', await g(([x, y]) => { MJ.game.camera.place(x + 2, y + 6, 22); return T.place(1, x + 1, y + 1) + T.place(1, x + 4, y + 1); }, [x, y]) === 0);

  // Lines between cells, each with the middle of the cell beside it. All of them are clear of the building in hand.
  const pairs = [[5, 3.5], [6, 3.5], [6, 4.5], [13, 2.5], [13, 3.5], [14, 4.5]].flatMap(([i, j]) => [[x + i, y + j, 0.04, 0.8], [x + i + 0.5, y + j, 0.4, 0.8]]);
  const look = async () => {
    const [gap, ...rest] = await colours([[x + 2.5, y + 1, 0.7, 1.6], ...pairs]), all = rest.map(light), lines = [0, 2, 4, 6, 8, 10].map((i) => all[i] - all[i + 1]);
    return { near: lines.slice(0, 3), away: lines.slice(3), gap: [redness(gap)] };
  };
  /** How much the grid changes the picture: with a building in hand, and as soon as it's put down, before the shadows have moved. */
  const compare = async (key, name) => {
    await press(key);
    const [px, py] = await spot(x + 2.5, y + 4.5);
    await p.mouse.move(px, py, { steps: 3 });
    await frames(30);
    const on = await look();
    await shot(name);
    await press('Escape');
    await frames(30);
    const off = await look();
    return (what) => on[what].map((v, i) => v - off[what][i]).sort((a, b) => Math.abs(b) - Math.abs(a));
  };
  const wall = await compare('5', 'wall'), house = await compare('1', 'house');
  // Snow falls and people walk through the picture, but a grid would change every line.
  const [near, away, gap] = [[wall('near')[0], house('near')[0]], [wall('away').at(-1), house('away').at(-1)], [wall('gap')[0], house('gap')[0]]];
  const figures = ([a, b]) => `${a.toFixed(1)} for a wall, ${b.toFixed(1)} for a house`, sizes = (pair) => pair.map(Math.abs);
  check('lines between the cells near the pointer', Math.min(...sizes(near)) > 4, figures(near));
  check('none further away', Math.max(...sizes(away)) < 3, figures(away));
  check('between the houses a wall has room and another house has none', gap[1] > gap[0] + 3, figures(gap));

  // The game's memory moves whenever it grows, and views from before that are dead: the cells have to come with the rest of the picture.
  await press('1');
  await frames();
  await g(() => {
    const { blood, renderer } = MJ.game, { scene } = blood, { draw } = renderer;
    let last = null;
    blood.scene = (building) => { last = scene(building); return last; };
    renderer.draw = (picture) => { window.together = picture.grid?.open === last.open; draw(picture); };
    window.restore = () => Object.assign(blood, { scene }) && Object.assign(renderer, { draw });
  });
  await frames(5);
  check('the cells come with the rest of the picture', await g(() => { window.restore(); return window.together; }));
};
