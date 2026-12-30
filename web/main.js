// Opens the page's own data, starts Blood and the renderer, and runs the loop between them and the interface.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { SCREEN, AIM, ORDER } = MJ;
  /** Seconds in one step of the rules, and the player at this page. */
  const STEP = 1 / 30, ME = 0;
  const LAYERS = 15, LONGEST_STEP = 0.05, HUD_SECONDS = 0.1, WALL = 5, HQ = 64;
  /** Mesh ids of the swarm, for how loud it is: the old kinds, and the new ones with the bosses. */
  const isHorde = (mesh) => (mesh >= 30 && mesh <= 35) || (mesh >= 54 && mesh <= 64);
  const FLOATS = 10, SPRITE = 12, EARSHOT = 26;
  /** The upgrade that gets a hero up again before dawn, as in levels.blood. */
  const SECOND_WIND = 17;
  /** Ranks a card brings at most, as in cards.blood. */
  const MOST_RANKS = 3;
  /** The number sound.js has for each boss: the Butcher, Krampus, the Dead Team, the Snow Colossus, the Choir Queen. */
  const ROARS = { 12: 1, 3: 2, 13: 3, 14: 4, 15: 5 };
  /** The model of every breed, by its number, and how many nights ahead the page looks. */
  const BREEDS = ['zombie_a', 'runner', 'brute', 'krampus', 'zombie_b', 'bloater', 'spitter', 'caroler', 'riot_santa', 'ram', 'tunneler', 'grave_elf', 'butcher', 'dead_reindeer', 'colossus', 'choir_queen'];
  const NIGHTS_AHEAD = 12, SHAMBLER = 1, STAND_IN = 'spare';
  /** Textures that the interface is made of. */
  const MATERIALS = { corrugated: 4, rust: 5, paint: 6, concrete: 7, planks: 9, burlap: 10, plain: 13 };

  const NOWHERE = [-9, -9, -8, -8];

  const $ = (id) => document.getElementById(id);
  const root = document.documentElement, quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let screens = null;

  // ---- Loading ----

  function bytesOf(id) {
    const tag = $(id);
    if (!tag) throw new Error(`The page has no "${id}" in it.`);
    const packed = atob(tag.textContent.trim()), bytes = new Uint8Array(packed.length);
    for (let i = 0; i < packed.length; i++) bytes[i] = packed.charCodeAt(i);
    tag.remove();
    return bytes;
  }

  const breathe = () => new Promise((done) => setTimeout(done, 0));

  /** Whether there's a town that could be lost. */
  let town = false;

  async function open() {
    const bar = $('loading-bar'), steps = LAYERS + 4;
    let step = 0;
    const next = async () => { bar.value = ++step / steps; await breathe(); };
    await Promise.all(['800 40px "Stick No Bills"', '600 16px "Sofia Sans Condensed"', '600 16px "Sofia Sans Extra Condensed"'].map((f) => document.fonts.load(f).catch(() => {})));
    await next();
    const blood = await MJ.openBlood(bytesOf('wasm'));
    await next();
    if (!window.DecompressionStream) throw new Error("This browser can't unpack the game. A current Chrome, Edge, Firefox or Safari can.");
    const unzip = (bytes) => new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const textures = {}, how = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
    for (let i = 0; i < LAYERS; i++) {
      const [color, detail] = ['color', 'detail'].map((part) => new Blob([bytesOf(`texture-${i}-${part}`)], { type: 'image/webp' }));
      const [a, b] = await Promise.all([createImageBitmap(color, how), createImageBitmap(detail, how)]);
      textures[i] = { color: a, detail: b };
      const material = Object.keys(MATERIALS).find((name) => MATERIALS[name] === i);
      if (material) root.style.setProperty(`--${material}`, `url("${URL.createObjectURL(color)}")`);
      await next();
    }
    root.style.setProperty('--smear', `url("${MJ.paintSmear(360, 720, [[0.33, 0.44, 0.21, -0.16], [0.70, 0.66, 0.20, 0.14]])}")`);
    const pack = JSON.parse($('pack').textContent), bin = await unzip(bytesOf('pack-bin'));
    await next();
    const renderer = MJ.createRenderer($('view'), { pack, bin, textures });
    for (const mesh of renderer.loaded ?? []) blood.loaded(mesh);
    await next();
    const files = {};
    for (const tag of document.querySelectorAll('[id^="sound-"]')) files[tag.id.slice(6)] = bytesOf(tag.id).buffer;
    return { blood, renderer, files };
  }

  // ---- The game ----

  function play({ blood, renderer, files }) {
    const career = MJ.createCareer();
    const view = $('view'), hudRoot = $('hud'), live = $('say');
    const camera = MJ.createCamera(renderer);
    const sound = MJ.createSound({ files, ready: (mask) => blood.ownCues(mask) });
    const heroes = blood.heroes(), breeds = {}, figures = {}, photos = {};
    let s = blood.stats(), hero = null, heroId = -1, owed = 0, speed = 1, paused = false, playing = false, over = false, screen = -1, wasNight = false;
    let time = 0, last = performance.now(), since = 1, hush = '', building = null, inspectedAt = null, aimedAt = null, lineFrom = null, lastPress = 0;
    let mates = [], nights = [], bosses = [], history = [], met = 0, wasReady = true;

    const say = (words) => { if (words && words !== hush) { hush = words; live.textContent = words; } };
    const here = () => (input.pointer.inside || input.pointer.touch ? [input.pointer.x, input.pointer.y] : [innerWidth / 2, innerHeight * 0.4]);
    /** Shows why not, if not. Answers whether it worked. */
    function done(code) {
      if (!code) return true;
      const words = blood.refusal(code);
      hud.refuse(words, ...here(), code);
      sound.play('refuse');
      say(words);
      return false;
    }

    /** Everything this player wants changed goes through here. */
    const give = (kind, what) => blood.order(ME, kind, what);

    const app = {
      options: { edges: false },
      heroes, mates: blood.contractors(), combos: blood.combos(), career,
      /** Who plays, or played last: `who` is the hero, `mates` the contractors, all by number. */
      team: career.team,
      mode: null,
      get calm() { return quiet.matches; },
      get muted() { return sound.muted; },
      get touch() { return input.pointer.touch; },
      /** Whether clicks and keys belong to the town, and not to a screen in front of it. */
      playing: () => playing && !paused && !over && s.screen === SCREEN.PLAYING,
      covered(on) { hudRoot.inert = on; },

      card: (id) => blood.card(id),
      breed: (i) => (breeds[i] ??= blood.breed(i)),
      figure: (mesh) => (figures[mesh] ??= renderer.portrait(mesh, 192, MJ.HEROES.includes(mesh) || mesh === STAND_IN ? { zoom: 1.55, rise: 0.20, yaw: 0.4 } : {})),
      /** The figure of a hero, or the neutral one while theirs is missing. */
      heroFigure: (i) => app.figure(MJ.HEROES[i]) || app.figure(STAND_IN),
      // Without a picture, null: then the crew board writes their initials.
      matePhoto(i) { const tag = $(`photo-mate-${i}`); return tag && `data:image/webp;base64,${tag.textContent.trim()}`; },
      photo(i) { const tag = $(`photo-${i}`); return (photos[i] ??= tag && `data:image/webp;base64,${tag.textContent.trim()}`); },

      // Screens
      toTitle() {
        playing = paused = over = town = false;
        app.clear();
        blood.title();
        renderer.clearStains();
        hudRoot.hidden = true;
        camera.place(HQ, HQ, 34);
        screens.title();
      },
      toCrew() { if (over) app.toTitle(); screens.crew(); },
      start(team) {
        app.team = team;
        career.remember(team);
        blood.start([team.who, ...team.mates], team.difficulty);
        blood.selectHero();
        [heroId] = blood.selected();
        blood.select(...NOWHERE, false);
        owed = 0;
        renderer.clearStains();
        camera.place(HQ, HQ + 2, 30);
        app.clear();
        hud.reset();
        history = [{ cards: [] }];
        nights = bosses = [];
        met = SHAMBLER;
        speed = 1;
        playing = town = true;
        paused = over = wasNight = false;
        screen = SCREEN.PLAYING;
        inspectedAt = null;
        since = 1;
        screens.hide();
        hudRoot.hidden = false;
      },
      // These only give the order. `follow` closes the screen once the game goes on, or opens the next one.
      takeCard({ id, name }) { if (s.screen === SCREEN.PICKING && done(give(ORDER.PICK, { which: id }))) history[s.day - 1].cards.push({ id, name }); },
      pause() { if (!playing || over || paused || s.screen !== SCREEN.PLAYING) return; paused = true; app.clear(); input.forget(); hudRoot.hidden = true; screens.pause(); },
      resume() { paused = false; hudRoot.hidden = false; since = 1; screens.hide(); },

      // Time and sound
      wake: () => sound.wake(),
      play(name) { sound.wake(); sound.play(name); },
      clang: (gain) => sound.play('clang', gain),
      get volumes() { return sound.volumes; },
      volume: (part, value) => sound.volume(part, value),
      mute() { sound.wake(); sound.mute(!sound.muted); since = 1; },
      setSpeed(n) { speed = n; since = 1; },
      hold() { app.setSpeed(speed ? 0 : 1); },
      nextSpeed() { app.setSpeed(speed % 3 + 1); },

      // The camera
      look: (x, y) => camera.jump(x, y),
      home: () => camera.go(HQ, HQ),
      jump() { if (s.sinceHit < 60) camera.go(s.hitX, s.hitY); },

      // What the next click does
      clear() { hud.hush(); app.mode = null; aimedAt = lineFrom = null; since = 1; },
      set(aim, which) {
        const same = app.mode && app.mode.aim === aim && app.mode.which === which;
        app.clear();
        if (!same) app.mode = { aim, which };
      },
      build: (kind) => app.set(AIM.BUILD, kind),
      sell: () => app.set(AIM.SELL, 0),
      strike(which) {
        if (which === 1 && s.sleighFull < 0) { done(9); return; }
        if ((which ? s.sleighRest : s.bombRest) > 0) { done(8); return; }
        app.set(AIM.STRIKE, which);
      },
      ability() {
        if (!hero) return;
        if (hero.out) { done(10); return; }
        if (hero.rest > 0) { done(8); return; }
        if (heroes[hero.who].aims) app.set(AIM.ABILITY, 0); else done(give(ORDER.ABILITY, { x: hero.x, y: hero.y }));
      },
      /** The skill of the contractor in this place, counted from 0. */
      skill(place) {
        const mate = mates[place];
        if (!mate) return;
        if (mate.out) { done(10); return; }
        if (mate.rest > 0) { done(8); return; }
        if (app.mates[mate.who].aims) app.set(AIM.SKILL, mate.who); else done(give(ORDER.SKILL, { which: mate.who, x: hero.x, y: hero.y }));
      },
      selectHero() {
        const now = performance.now(), again = now - lastPress < 380;
        lastPress = now;
        app.clear();
        blood.selectHero();
        if (again) app.goToHero();
      },
      goToHero() { if (hero) camera.go(hero.x, hero.y); },
      hire: () => done(give(ORDER.HIRE)),
      send: (x, y) => done(give(ORDER.SEND, { x, y, who: blood.selected() })),

      // Clicks on the ground
      drawsLines: () => app.mode?.aim === AIM.BUILD && app.mode.which === WALL,
      act(x, y) {
        const { aim, which } = app.mode;
        if (aim === AIM.BUILD) return done(give(ORDER.PLACE, { which, x, y }));
        if (aim === AIM.SELL) return done(give(ORDER.SELL, { x, y }));
        const ok = done(give({ [AIM.STRIKE]: ORDER.STRIKE, [AIM.ABILITY]: ORDER.ABILITY, [AIM.SKILL]: ORDER.SKILL }[aim], { which, x, y }));
        if (ok) app.clear();
        return ok;
      },
      /** Places every cell it can, and says once what stopped the others. */
      wall(cells) {
        let built = 0, why = 0;
        for (const [x, y] of cells) { const code = give(ORDER.PLACE, { which: WALL, x: x + 0.5, y: y + 0.5 }); if (code) why ||= code; else built++; }
        if (why && (built === 0 || cells.length > 1)) {
          const words = blood.refusal(why);
          hud.refuse(built ? `${built} of ${cells.length} built. ${words}` : words, ...here(), why);
        }
      },
      second(x, y) {
        if (input.cancel()) return;
        if (app.mode) app.clear();
        else if (s.selected > 0 && x !== undefined) app.send(x, y);
        else if (s.selected > 0) blood.select(...NOWHERE, false);
      },
      inspect(x, y) {
        blood.inspect(x, y);
        inspectedAt = [x, y];
        // Roofs hide the ground behind them, so a click on one lands north of the building.
        for (let reach = 0.7; reach < 2.2 && nothing(); reach += 0.7) { inspectedAt = [x, y + reach]; blood.inspect(...inspectedAt); }
        since = 1;
      },
      selectBox([x0, y0, x1, y1], add) { blood.select(x0, y0, x1, y1, add); since = 1; },
      sellInspected() { if (inspectedAt) done(give(ORDER.SELL, { x: inspectedAt[0], y: inspectedAt[1] })); since = 1; },
      showBox: (...at) => hud.box(...at),

      // Fingers: the first tap aims, the button confirms.
      tap(x, y) {
        if (app.mode) {
          if (app.drawsLines() && !lineFrom) lineFrom = [x, y];
          aimedAt = [x, y];
          since = 1;
        } else if (s.selected > 0 && blood.select(x - 0.9, y - 0.9, x + 0.9, y + 0.9, true) <= s.selected) app.send(x, y);
        else app.inspect(x, y);
      },
      confirm() {
        if (!app.mode || !aimedAt) { hud.refuse('Tap a spot first.', innerWidth / 2, innerHeight / 2); return; }
        if (app.drawsLines()) app.wall(input.line(lineFrom, aimedAt)); else app.act(...aimedAt);
        aimedAt = lineFrom = null;
        since = 1;
      },
      escape() {
        if (s.screen === SCREEN.PICKING) return;
        if (paused) app.resume();
        else if (app.mode) { input.cancel(); app.clear(); }
        else app.pause();
      },
    };

    const hud = MJ.createHud(hudRoot, app);
    const input = MJ.createInput(view, camera, app);
    screens = MJ.createScreens($('screens'), app);

    const nothing = () => { const now = blood.stats(); return now.inspected < 0 && now.selected < 1; };

    let scene = null;
    function loudness() {
      const { x, y } = camera.eye, data = scene.instances;
      let near = 0, at = 0;
      scene.counts.forEach((many, mesh) => {
        for (let i = isHorde(mesh) ? at : at + many; i < at + many; i++) {
          const far = Math.hypot(data[i * FLOATS] - x, data[i * FLOATS + 1] - y);
          if (far < EARSHOT) near += 1 - far / EARSHOT;
        }
        at += many;
      });
      return near;
    }

    // ---- The loop ----

    /** Another night held. */
    function newDay() {
      history.push({ cards: [] });
      career.dawn(app.team.difficulty, s.day);
      look();
    }
    const look = () => { nights = blood.nights(NIGHTS_AHEAD); history[history.length - 1].boss = nights[0].bosses.length > 0; };

    /** "240 come from the north and the east tonight, and The Butcher with them." */
    function tonight() {
      const [{ total, sides, bosses: led }] = nights, names = led.map((b) => app.breed(b).name).join(' and ');
      return `${total.toLocaleString('en-US')} come from ${MJ.words.sides(sides)} tonight${names ? `, and ${names} with them` : ''}.`;
    }
    /** The levels of the night, which make every pick worth more. What doesn't fit into one morning waits for the next. */
    function levels() {
      const { owed } = s, wait = owed - (MOST_RANKS - 1);
      if (!owed) return '';
      return `${MJ.words.plural(owed, 'level', 'levels')} up, so a card brings up to ${Math.min(1 + owed, MOST_RANKS)} ranks.${wait > 0 ? ` ${wait} more tomorrow.` : ''}`;
    }
    function morning() {
      const deal = (...ids) => ids.filter((id) => id >= 0).map((id) => ({ id, ...blood.card(id) })), { who } = blood.players()[ME];
      const rows = [
        { whom: 'the town', cards: deal(s.option0, s.option1, s.option2) },
        { whom: heroes[who].call, hero: who, cards: deal(s.own0, s.own1, s.own2) },
      ].filter((row) => row.cards.length);
      screens.dawn({ nights, day: s.day, taken: history.map((n) => n.cards), tonight: tonight(), levels: levels(), rows });
    }
    const poster = (breed, head) => hud.poster({ head, picture: app.figure(BREEDS[breed]), ...app.breed(breed) });
    /** A card for whoever comes for the first time. A boss is told in advance. */
    function warn() {
      if (nights.length && !s.night) for (const breed of nights[0].bosses) if (!(met >> breed & 1)) { met |= 1 << breed; poster(breed, 'Coming tonight'); }
      const now = blood.met() & ~met;
      for (let breed = 0; now >> breed; breed++) if (now >> breed & 1) poster(breed, 'New');
      met |= now;
    }

    function follow() {
      if (!playing || over) return;
      while (s.day >= history.length) newDay();
      if (s.screen !== screen) {
        ({ screen } = s);
        say(blood.status());
        if (screen === SCREEN.PLAYING) {
          screens.hide();
          since = 1;
        } else if (screen === SCREEN.PICKING) {
          app.clear();
          input.forget();
          if (paused) app.resume();
          morning();
        } else if (screen === SCREEN.LOST) {
          over = true;
          app.clear();
          input.forget();
          hudRoot.hidden = true;
          screens.end({ day: s.day + 1, date: nights[0].date, s, seconds: blood.result().steps * STEP, report: blood.report(), history });
        }
      }
      const night = s.time >= MJ.DUSK;
      if (night !== wasNight) { wasNight = night; say(blood.status()); }
    }

    /** The price of the wall being drawn, and its cells as squares on the ground. */
    function drawWall(cells, price) {
      if (!cells) { hud.note(''); return 0; }
      const total = cells.length * price, able = total <= s.cash, at = scene.spriteCount;
      const [r, g, b] = able ? [0.04, 0.44, 0.20] : [0.55, 0.06, 0.03];
      const room = Math.min(cells.length, Math.floor(scene.sprites.length / SPRITE) - at);
      for (let i = 0; i < room; i++) scene.sprites.set([cells[i][0] + 0.5, cells[i][1] + 0.5, 0.06, 1, 1, 0, r, g, b, 0.58, 10, 0], (at + i) * SPRITE);
      if (!input.pointer.touch) hud.note(`${MJ.words.plural(cells.length, 'wall', 'walls')}, ${MJ.words.money(total)}`, input.pointer.x, input.pointer.y);
      return room;
    }

    function refresh() {
      since = 0;
      if (!nights.length) look();
      hero = blood.players()[ME];
      bosses = blood.bosses();
      const mine = blood.mates().filter((m) => m.owner === ME);
      mates = app.team.mates.map((who) => mine.find((m) => m.who === who)).filter(Boolean);
      warn();
      const isReady = !hero.out && hero.rest <= 0;
      if (isReady && !wasReady) sound.play('ready');
      wasReady = isReady;
      const winds = hero.out && blood.card(SECOND_WIND).taken > 0, selected = blood.selected().includes(heroId);
      building = s.inspected >= 0 ? blood.building(s.inspected) : null;
      const w = innerWidth, h = innerHeight;
      hud.update({
        s, hero: { ...hero, winds, selected }, mates, nights, bosses, building, speed, time, mode: app.mode, muted: sound.muted, touch: input.pointer.touch, aimed: aimedAt,
        catalogue: blood.catalogue(), orders: blood.orders(), map: blood.minimap(), project: renderer.project,
        corners: [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => camera.pick(x, y)),
      });
      for (let line = blood.news(); line; line = blood.news()) { hud.news(line); say(line); }
      sound.surround({ ...s, near: loudness(), running: s.supply > 12 && !paused, playing: true, paused, boss: ROARS[bosses[0]?.breed] ?? 0 });
    }

    /** The rules move in exact steps, so that every page that gets the same orders sees the same game. */
    function pass(dt) {
      if (!playing || paused) return;
      // The cards have a clock of their own, which the speed doesn't change.
      owed += dt * (s.screen === SCREEN.PLAYING ? speed : 1);
      for (; owed >= STEP; owed -= STEP) blood.tick();
      blood.blend(owed / STEP);
    }

    function step(dt) {
      time += dt;
      pass(dt);
      blood.frame(paused ? 0 : dt);
      s = blood.stats();
      follow();

      if (app.playing()) input.update(dt);
      camera.update(dt, app.calm);
      if (!playing || over) drift();
      drawScene(aim());
      playSounds();
      since += dt;
      if (since >= HUD_SECONDS) refreshAll();
    }

    /** Tells the rules what is on the screen, and where the thing in hand would land: under the mouse, or where a finger tapped.
     *  Answers the grid to draw around a building in hand. */
    function aim() {
      const { mode } = app, { touch, inside } = input.pointer, [x, y] = touch ? aimedAt ?? [-99, -99] : input.spot;
      const aiming = mode && app.playing() && (touch ? aimedAt : inside);
      blood.look(camera.eye.x, camera.eye.y, camera.eye.distance * 1.7 + 10);
      blood.hover(aiming ? mode.aim : AIM.NOTHING, mode?.which ?? 0, x, y);
      return aiming && mode.aim === AIM.BUILD ? { size: blood.catalogue()[mode.which].size, x, y } : null;
    }

    function drawScene(grid) {
      // The price comes first: it is a text from the rules, and one more text can move their memory from under the scene.
      const cells = lineFrom && aimedAt ? input.line(lineFrom, aimedAt) : input.wall, price = cells ? blood.catalogue()[WALL].cost : 0;
      scene = blood.scene(!!grid);
      if (scene.ground) renderer.setGround(scene.ground);
      if (scene.light) renderer.setLight(scene.light);
      if (scene.stainCount) renderer.addStains(scene.stains, scene.stainCount);
      const extra = drawWall(cells, price);
      const dusk = playing && !over ? Math.max(0, 1 - Math.abs(s.time - MJ.DUSK) / 14) : 0;
      renderer.draw({
        camera: camera.eye, time, night: s.night, dusk, weather: 0.35 + s.night * 0.25, shake: app.calm ? 0 : Math.min(s.shake, 1), calm: app.calm,
        instances: scene.instances, counts: scene.counts, sprites: scene.sprites, spriteCount: scene.spriteCount + extra,
        lights: scene.lights, lightCount: scene.lightCount, grid: grid && { ...grid, open: scene.open },
      });
    }

    function playSounds() {
      sound.listen?.(camera.eye);
      const heard = blood.heard();
      sound.heard?.(heard);
      sound.tones(blood.tones());
      sound.cues(blood.cues(), Math.min(1, 16 / camera.eye.distance));
    }

    /** The interface while a game runs; behind the title and the end only the sound of the place. */
    function refreshAll() {
      if (playing && !over) { refresh(); return; }
      since = 0;
      blood.news();
      sound.surround({ ...s, near: loudness(), running: true, playing: false, paused, boss: 0 });
    }

    /** Behind the title and the end, the camera walks slowly around HQ. */
    function drift() {
      const { eye } = camera, t = app.calm ? 0 : time * 0.045;
      const aside = innerWidth > innerHeight ? eye.distance * 0.26 : 0;
      eye.x = HQ - aside + Math.sin(t) * 7;
      eye.y = HQ + 1 + Math.cos(t * 0.8) * 5;
    }

    function frame(now) {
      const dt = Math.min(Math.max(now - last, 0) / 1000, LONGEST_STEP);
      last = now;
      try { step(dt); } catch (e) { fail(e); return; }
      requestAnimationFrame(frame);
    }

    const fit = () => renderer.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
    addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => { sound.sleep(document.hidden); if (document.hidden) app.pause(); });
    fit();
    app.toTitle();
    requestAnimationFrame((now) => { last = now; frame(now); hud.stock(app.figure); });
    MJ.game = { app, blood, camera, renderer, input, hud, get stats() { return s; } };
  }

  function fail(e) {
    console.error(e);
    const words = e instanceof WebAssembly.RuntimeError ? `Blood stopped: ${e.message}` : e.message || String(e);
    $('hud').hidden = true;
    (screens ?? MJ.createScreens($('screens'), {})).broken(words, town);
  }
  addEventListener('error', (e) => { if (e.error instanceof WebAssembly.RuntimeError) fail(e.error); });

  open().then(play).catch(fail);
})();
