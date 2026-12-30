// The only file that touches WebAssembly memory. Everyone else gets plain values and typed arrays.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  /** In the order of `mj_stats`. */
  const STATS = [
    'screen', 'day', 'time', 'side', 'tonight', 'left', 'cash', 'income', 'ammo', 'ammoStore', 'crew', 'beds', 'draw', 'supply',
    'near', 'killed', 'bombRest', 'bombFull', 'sleighRest', 'sleighFull', 'rally', 'bounty', 'hq', 'output', 'guards', 'selected',
    'inspected', 'lostPeople', 'built', 'unused', 'unused', 'unused', 'night', 'shake', 'hitX', 'hitY', 'sinceHit',
    'level', 'xp', 'nextXp', 'option0', 'option1', 'option2', 'choiceLeft', 'unused', 'unused', 'unused', 'score', 'own0', 'own1', 'own2', 'owed', 'untilDay',
  ];

  MJ.SCREEN = { TITLE: 0, PLAYING: 1, LOST: 4, PICKING: 5 };
  /** What `mj_hover` shows on the ground. */
  MJ.AIM = { NOTHING: 0, BUILD: 1, STRIKE: 2, ABILITY: 3, SELL: 4, SKILL: 5 };

  /** Everything that changes a game, as in orders.blood. */
  MJ.ORDER = { PLACE: 1, SELL: 2, SEND: 3, HIRE: 4, ABILITY: 5, STRIKE: 6, PICK: 8, SKILL: 11 };
  /** What `mj_text` is asked for. */
  const TEXT = { CATALOGUE: 0, REFUSAL: 1, HERO: 3, NEWS: 4, BUILDING: 5, ORDERS: 6, STATUS: 7, CARD: 8, BREED: 9, MATE: 10, COMBO: 11, SOURCE: 12 };
  /** Numbers in one entry of each list. */
  const PLAYER = 12, MATE = 8, NIGHT = 10, BOSS = 5;
  const NOBODY = 255, MOST_NAMES = 64, MESHES = 80;
  /** How the report starts: how many rows there are of each kind, then the whole game in numbers. */
  const REPORT = ['nights', 'sources', 'breeds', 'upgrades', 'players', 'score', 'held', 'stopped', 'bosses', 'earned', 'spent', 'shots', 'strikes', 'built', 'lost', 'lostPeople'], REPORT_NIGHT = 4, REPORT_PLAYER = 6;

  const seed = () => (Math.random() * 2 ** 32) >>> 0;

  MJ.openBlood = async (bytes) => {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = instance.exports, letters = new TextDecoder();
    e.__wasm_call_ctors?.();

    // Memory can grow, and then moves: views are made fresh at every use.
    const room = (n, Type) => {
      const at = e.blood_alloc(n * Type.BYTES_PER_ELEMENT, 16) >>> 0;
      return { at, n, view: (used = n) => new Type(e.memory.buffer, at, used) };
    };
    const instances = room(160000, Float32Array), counts = room(MESHES, Float32Array), sprites = room(72000, Float32Array);
    const stains = room(16384, Float32Array), lights = room(84, Float32Array), stats = room(64, Float32Array);
    const list = room(4096, Float32Array), heard = room(1024, Float32Array), ids = room(512, Uint32Array), teams = room(16, Uint8Array);
    const tones = room(3000, Float32Array), cues = room(256, Float32Array);
    const ground = room(65536, Uint8Array), light = room(49152, Uint8Array), map = room(16384, Uint8Array), open = room(16384, Uint8Array), words = room(8192, Uint8Array);
    const h = e.mj_new(seed());

    const text = (what, i = 0) => letters.decode(words.view(e.mj_text(h, what, i, words.at, words.n)).slice());
    const rows = (what, i) => text(what, i).split('\n').filter(Boolean).map((line) => line.split('\t'));
    /** One entry after the other from an export that fills `list` and answers how many there are. */
    function entries(fill, size, make) {
      const got = list.view(fill(h, list.at, list.n) * size), out = [];
      for (let i = 0; i < got.length; i += size) out.push(make(got.subarray(i, i + size)));
      return out;
    }
    /** Every text of a kind, up to the first number that nobody has. */
    function every(what, make) {
      const out = [], names = new Set();
      for (let i = 0; i < MOST_NAMES; i++) {
        const line = text(what, i), [name] = line.split('\t');
        if (!name || names.has(name)) break;
        names.add(name);
        out.push(make(line.split('\t')));
      }
      return out;
    }
    const firstName = (name) => name.split(' ')[0];

    return {
      title: () => e.mj_title(h),
      /** `team` is a hero and up to three contractors. */
      start(team, difficulty) {
        teams.view(4).set([0, 1, 2, 3].map((i) => team[i] ?? NOBODY));
        if (e.mj_start(h, seed(), teams.at, 4, 0, difficulty)) throw new Error(`Nobody can play as ${team}.`);
      },
      /** One step of the rules. `blend` says how far the next picture is on the way to the next step. */
      tick: () => e.mj_tick(h),
      blend: (part) => e.mj_blend(h, part),
      /** Time for the title, the music and the snow. It never moves a game on. */
      frame: (seconds) => e.mj_frame(h, seconds),
      look: (x, y, reach) => e.mj_look?.(h, x, y, reach),
      /** Says that the page can draw a model, so that the rules stop using a stand-in for it. */
      loaded(mesh) { e.mj_model(h, mesh); },
      hover: (aim, which, x, y) => e.mj_hover(h, aim, which, x, y),

      stats() {
        const got = stats.view(e.mj_stats(h, stats.at, stats.n));
        return Object.fromEntries(STATS.map((name, i) => [name, got[i] ?? 0]));
      },
      players: () => entries(e.mj_players, PLAYER, ([who, health, rest, full, out, isHere, picked, vote, x, y, rank, most]) =>
        ({ who, health, rest, full, out: out > 0, here: isHere > 0, picked: picked > 0, vote, x, y, weapon: { rank, most } })),
      /** How the game stands or ended. */
      result() { const [screen, day, score, stopped, steps, hq] = list.view(e.mj_result(h, list.at, 6)); return { screen, day, score, stopped, steps, hq }; },
      /** The whole game in numbers, for the statistics. Zombies stopped by each source, ranks taken of each upgrade. */
      report() {
        const got = Array.from(list.view(e.mj_report(h, list.at, list.n))), whole = Object.fromEntries(REPORT.map((name) => [name, got.shift()]));
        const nights = Array.from({ length: whole.nights }, () => { const [day, stopped, lost, hq] = got.splice(0, REPORT_NIGHT); return { day, stopped, lost, hq }; });
        const sources = got.splice(0, whole.sources).map((stopped, i) => ({ name: text(TEXT.SOURCE, i), stopped }));
        got.splice(0, whole.breeds);
        const town = got.splice(0, whole.upgrades);
        const players = Array.from({ length: whole.players }, () => { const [who, stopped, orders, downs, abilities, skills] = got.splice(0, REPORT_PLAYER); return { who, stopped, orders, downs, abilities, skills, ranks: got.splice(0, whole.upgrades) }; });
        return { ...whole, nights, sources, town, players };
      },
      /** The contractors in the game, whoever brought them. */
      mates: () => entries(e.mj_mates, MATE, ([who, owner, health, rest, full, out, x, y]) => ({ who, owner, health, rest, full, out: out > 0, x, y })),
      /** Tonight and the nights after it. `sides` has a bit for north, east, south and west, `news` one for each new breed. */
      nights: (n) => entries((g, at) => e.mj_nights(g, at, n * NIGHT), NIGHT, ([day, date, total, sides, side, boss, second, news]) =>
        ({ day, date, total, sides, side, bosses: [boss, second].filter((b) => b >= 0), news })),
      /** `ice` is -1 for a boss without any. */
      bosses: () => entries(e.mj_bosses, BOSS, ([breed, health, ice, x, y]) => ({ breed, health, ice, x, y })),
      /** One bit for every breed that has come so far. */
      met: () => e.mj_met(h) >>> 0,

      /** Buildings by the number of their kind: 0 is HQ, 1 the bunkhouse, 11 the floodlight. */
      catalogue: () => rows(TEXT.CATALOGUE, 0).map(([name, cost, crew, power, beds, size, does]) => ({ name, does, cost: +cost, crew: +crew, power: +power, beds: +beds, size: +size })),
      orders: () => rows(TEXT.ORDERS, 0).map(([name, does, cost]) => ({ name, does, cost: cost ? +cost : 0 })),
      refusal: (i) => text(TEXT.REFUSAL, i),
      /** The heroes. `aims` when their ability needs a spot on the ground. */
      heroes: () => every(TEXT.HERO, ([name, role, about, ability, does, always, legend, weapon, hits, last, aims]) =>
        ({ name, call: legend === '1' ? name : firstName(name), role, about, ability, does, always, legend: legend === '1', weapon, hits, last, aims: aims === '1' })),
      /** The contractors, and what they go by. */
      contractors: () => every(TEXT.MATE, ([name, role, buff, skill, does, aims, call]) => ({ name, call, role, buff, skill, does, aims: aims === '1' })),
      combos: () => every(TEXT.COMBO, ([name, who, mates, adds, hint]) => ({ name, who: +who, mates: mates.split(',').map(Number), adds, hint })),
      breed(i) { const [name, does, helps] = text(TEXT.BREED, i).split('\t'); return { name, does, helps }; },
      /** `taken` can go beyond `most`, in small ranks. */
      /** An upgrade or a gift. `most` is how many full ranks there are, `brings` how many of them it's worth now. */
      card(i) { const [name, does, taken, most, brings] = text(TEXT.CARD, i).split('\t'); return { name, does, taken: +taken, most: +most, brings: +brings }; },
      news: () => text(TEXT.NEWS),
      building(i) { const [name, health, full, detail] = text(TEXT.BUILDING, i).split('\t'); return name ? { name, detail, health: +health, full: +full } : null; },
      status: () => text(TEXT.STATUS),

      /** Everything the renderer needs for one picture. `ground` and `light` are null while they stay the same; `open`, 1 for every cell where something may be built, is only kept up to date while `building`. */
      scene(building) {
        const total = e.mj_instances(h, instances.at, instances.n, counts.at, counts.n);
        const spriteCount = e.mj_sprites(h, sprites.at, sprites.n), lightCount = e.mj_lights(h, lights.at, lights.n);
        const stainCount = e.mj_stains(h, stains.at, stains.n);
        const newGround = e.mj_ground(h, ground.at, ground.n), newLight = e.mj_lightmap(h, light.at, light.n);
        if (building) e.mj_buildable(h, open.at, open.n);
        return {
          total, spriteCount, lightCount, stainCount,
          instances: instances.view(), counts: counts.view(), sprites: sprites.view(), lights: lights.view(), stains: stains.view(),
          ground: newGround ? ground.view() : null, light: newLight ? light.view() : null, open: open.view(),
        };
      },
      minimap() { e.mj_minimap(h, map.at, map.n); return map.view(); },
      tones: () => tones.view(e.mj_tones(h, tones.at, tones.n)),
      /** Where something happened: kind, x, y, size. */
      heard: () => heard.view(e.mj_heard(h, heard.at, heard.n) * 4),
      cues: () => (e.mj_cues ? cues.view(e.mj_cues(h, cues.at, cues.n)) : []),
      ownCues: (mask) => e.mj_own_cues?.(h, mask),

      /** Every order goes through here. Answers 0, or the number of a refusal. */
      order(player, kind, { which = 0, x = 0, y = 0, who = [] } = {}) {
        const n = Math.min(who.length, ids.n);
        ids.view(n).set(who.slice(0, n));
        return e.mj_order(h, player, kind, which, x, y, ids.at, n);
      },

      // Looking and selecting belong to this page only.
      select: (x0, y0, x1, y1, add) => e.mj_select(h, x0, y0, x1, y1, add ? 1 : 0),
      selectHero: () => e.mj_select_hero(h),
      selected: () => Array.from(ids.view(e.mj_selected(h, ids.at, ids.n))),
      inspect: (x, y) => e.mj_inspect(h, x, y),
    };
  };
})();
