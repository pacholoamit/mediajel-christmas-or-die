// Everything you hear. Recordings in a cold outdoor space, beds of wind, engine and crowd, and music that follows the night.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  /**
   * The kinds of sound. `files`: how many recordings there are (`gun-1` to `gun-5`). `gain`: in decibels, on files that are
   * all equally loud. `gap`: least seconds between two. `voices`: how many at once. `loose`: how far the pitch wanders.
   * `space`: how much of it goes into the echo. `duck`: how many decibels the music steps back, and for how long.
   */
  const KINDS = {
    gun: { files: 5, gain: -5, gap: 0.045, voices: 5, loose: 0.06, space: 0.22 },
    mortar: { files: 2, gain: -4, gap: 0.10, voices: 3, loose: 0.06, space: 0.30 },
    blast: { files: 3, gain: 1, gap: 0.09, voices: 4, loose: 0.10, space: 0.38, duck: [7, 0.35] },
    zap: { files: 2, gain: -5, gap: 0.10, voices: 3, loose: 0.10, space: 0.25 },
    frost: { files: 2, gain: -17, gap: 0.22, voices: 2, loose: 0.10, space: 0.25 },
    wall: { files: 4, gain: -6, gap: 0.16, voices: 3, loose: 0.10, space: 0.25 },
    bite: { files: 2, gain: -12, gap: 0.45, voices: 1, loose: 0.10, space: 0.15 },
    groan: { files: 7, gain: -8, gap: 0.45, voices: 3, loose: 0.10, space: 0.40 },
    hurt: { files: 2, gain: -5, gap: 0.40, voices: 2, loose: 0.06, space: 0.20 },
    collapse: { files: 2, gain: -1, gap: 0.25, voices: 2, loose: 0.06, space: 0.38, duck: [5, 0.5] },
    siren: { gain: -11, gap: 24, voices: 1, loose: 0, space: 0.55 },
    horn: { gain: -5, gap: 4, voices: 2, loose: 0, space: 0.60, duck: [4, 2.2] },
    sleigh: { gain: -3, gap: 1, voices: 1, loose: 0.02, space: 0.35, duck: [3, 1.5] },
    ability: { gain: -4, gap: 0.3, voices: 2, loose: 0.01, space: 0.35, duck: [3, 0.5] },
    dawn: { gain: -5, gap: 2, voices: 1, loose: 0, space: 0.60 },
    dusk: { gain: -3, gap: 2, voices: 1, loose: 0, space: 0.45, duck: [4, 1] },
    level: { gain: -6, gap: 0.5, voices: 1, loose: 0, space: 0.40, duck: [4, 0.8] },
    place: { files: 2, gain: -7, gap: 0.07, voices: 3, loose: 0.07, space: 0.18 },
    sell: { gain: -9, gap: 0.1, voices: 2, loose: 0.04, space: 0.18 },
    cash: { gain: -9, gap: 0.12, voices: 2, loose: 0.05, space: 0.12 },
    refuse: { gain: -9, gap: 0.12, voices: 1, loose: 0.02, space: 0.05 },
    button: { gain: -6, gap: 0.03, voices: 2, loose: 0.05, space: 0.03 },
    pick: { gain: -8, gap: 0.05, voices: 2, loose: 0.03, space: 0.12 },
    door: { gain: -6, gap: 0.1, voices: 2, loose: 0.03, space: 0.25 },
    ready: { gain: -9, gap: 0.3, voices: 2, loose: 0, space: 0.20 },
    warn: { gain: -10, gap: 4, voices: 1, loose: 0, space: 0.25 },
    box: { gain: -9, gap: 0, voices: 12, loose: 0.001, space: 0.75 },
    milestone: { gain: -5, gap: 5, voices: 1, loose: 0, space: 0, music: true, duck: [22, 5] },
    end: { gain: -4, gap: 5, voices: 1, loose: 0, space: 0, music: true, duck: [30, 10] },
    clang: { files: 2, gain: -4, gap: 0.05, voices: 2, loose: 0.03, space: 0.30 },

    // The heroes' own weapons, a little in front of the nests.
    cannon: { gain: -2, gap: 0.12, voices: 2, loose: 0.04, space: 0.35 },
    pistol: { files: 2, gain: -8, gap: 0.05, voices: 4, loose: 0.05, space: 0.15 },
    arc: { files: 2, gain: -5, gap: 0.10, voices: 3, loose: 0.08, space: 0.25 },
    launcher: { gain: -4, gap: 0.12, voices: 2, loose: 0.06, space: 0.22 },
    flare: { gain: -6, gap: 0.20, voices: 2, loose: 0.06, space: 0.30 },
    nail: { files: 2, gain: -8, gap: 0.07, voices: 3, loose: 0.06, space: 0.12 },
    heavy: { files: 2, gain: -6, gap: 0.05, voices: 5, loose: 0.04, space: 0.20 },
    rifle: { files: 2, gain: -2, gap: 0.12, voices: 2, loose: 0.03, space: 0.45 },
    shotgun: { gain: -2, gap: 0.12, voices: 2, loose: 0.05, space: 0.32 },
    beam: { gain: -15, gap: 0.22, voices: 3, loose: 0.02, space: 0.15 },
    flame: { files: 2, gain: -9, gap: 0.20, voices: 3, loose: 0.08, space: 0.15 },
    ice: { gain: -9, gap: 0.10, voices: 2, loose: 0.10, space: 0.25 },
    chains: { gain: -7, gap: 0.15, voices: 2, loose: 0.07, space: 0.25 },
    skill: { gain: -7, gap: 0.3, voices: 2, loose: 0.02, space: 0.25 },

    // The dead that came later. One of each has to be heard through a crowd, twenty of them mustn't fill the night.
    burst: { gain: -3, gap: 0.18, voices: 3, loose: 0.12, space: 0.30 },
    spit: { gain: -10, gap: 0.30, voices: 2, loose: 0.12, space: 0.20 },
    shriek: { gain: -7, gap: 1.6, voices: 2, loose: 0.06, space: 0.55 },
    shield: { gain: -14, gap: 0.14, voices: 2, loose: 0.10, space: 0.25 },
    ram: { gain: -4, gap: 0.5, voices: 2, loose: 0.06, space: 0.35 },
    tunneler: { gain: -5, gap: 0.8, voices: 2, loose: 0.06, space: 0.30 },
    elf: { gain: -7, gap: 1.2, voices: 2, loose: 0.05, space: 0.50 },

    // Bosses: once as they come, and with their trick.
    butcher: { gain: 1, gap: 6, voices: 1, loose: 0.03, space: 0.55, duck: [6, 1.6] },
    krampus: { gain: 1, gap: 6, voices: 1, loose: 0.02, space: 0.60, duck: [6, 1.8] },
    team: { gain: 1, gap: 6, voices: 1, loose: 0.03, space: 0.45, duck: [6, 1.8] },
    colossus: { gain: 2, gap: 6, voices: 1, loose: 0.03, space: 0.55, duck: [7, 1.8] },
    queen: { gain: -1, gap: 7, voices: 1, loose: 0.005, space: 0.70, duck: [6, 2] },
    down: { gain: 2, gap: 3, voices: 1, loose: 0.02, space: 0.60, duck: [8, 2] },
  };

  /** What the game's cues sound like, in the order of `Cue` in world.blood. */
  const CUES = ['gun', 'mortar', 'blast', 'zap', 'frost', 'wall', 'groan', 'horn', 'place', 'sell', 'refuse', 'collapse', 'cash', 'ability', 'sleigh', 'dawn', 'dusk', 'hurt', 'milestone', 'end', 'button', 'level', 'shriek', 'burst', 'ram', 'boss', 'down'];
  /**
   * What happens somewhere in town: up to 13 in the order of `Fx` in world.blood, 14 a bite, from 20 the heroes' shots in the
   * order of the heroes, from 40 the new dead, from 50 the bosses, 60 a contractor's skill.
   */
  const PLACES = {
    0: 'gun', 1: 'blast', 2: 'zap', 3: 'frost', 8: 'frost', 12: 'collapse', 13: 'sleigh', 14: 'wall',
    20: 'cannon', 21: 'pistol', 22: 'arc', 23: 'launcher', 24: 'flare', 25: 'nail', 26: 'heavy', 27: 'rifle', 28: 'shotgun', 29: 'beam', 30: 'flame',
    31: 'ice', 32: 'mortar', 33: 'heavy', 34: 'chains',
    40: 'burst', 41: 'spit', 42: 'shriek', 43: 'shield', 44: 'ram', 45: 'tunneler', 46: 'elf',
    50: 'butcher', 51: 'krampus', 52: 'team', 53: 'colossus', 54: 'queen', 60: 'skill',
  };
  /** What the game always gives a place, as soon as it gives any. */
  const ALWAYS = ['gun', 'blast', 'zap', 'frost', 'collapse', 'sleigh'];
  /** A cue that comes along with one of these is the same thing told twice. */
  const TWICE = { launcher: 'mortar', mortar: 'mortar', skill: 'ability' };
  const BOSSES = ['butcher', 'krampus', 'team', 'colossus', 'queen'];
  /** Straight ahead, for bosses that don't say where they are. */
  const AHEAD = { pan: 0, near: 0.9, rate: 1 };
  /** For sounds of the interface: as near as can be, whatever the camera does. */
  const NOWHERE = { pan: 0, near: 1, rate: 1, stage: 1, height: 1, echo: 1 };
  /** Interface sounds come from nowhere in town. */
  const FLAT = new Set(['refuse', 'button', 'pick', 'door', 'ready', 'warn', 'clang', 'level', 'cash', 'dawn', 'dusk', 'horn', 'siren', 'box', 'milestone', 'end']);

  /**
   * The music, all of it in E minor. The four parts of the night have bars of the same length, start together and run on under
   * each other; only their loudness changes. `boss` replaces the strings, the drums stay.
   */
  const SCORE = { quiet: 32, 'night-low': 34.4, 'night-drums': 17.2, 'night-high': 34.4, boss: 17.2 };
  const NIGHT = ['night-low', 'night-drums', 'night-high', 'boss'];
  /** How slowly each part of the night comes and goes, in seconds. */
  const PACE = { 'night-low': 0.8, 'night-drums': 0.8, 'night-high': 1.2, boss: 0.6 };
  /** How loud each part is, in decibels; null is silence. The more heat, from 0 to 1, the more of them play. */
  const swarmMix = (heat) => ({
    'night-low': -1,
    'night-drums': heat > 0.06 ? -8 + 8 * Math.min(1, heat * 1.3) : null,
    'night-high': heat < 0.4 ? null : -9 + 10 * heat,
    boss: null,
  });
  const BOSS_MIX = { 'night-low': null, 'night-drums': 1, 'night-high': null, boss: 2 };
  /** Broken bits of the two carols for the day, in hertz, one note a beat. */
  const SCRAPS = [[659, 988, 988, 880, 784, 740, 659, 587], [784, 740, 784, 659, 784, 740, 784, 659], [988, 1047, 880, 988, 1047, 1175], [659, 784, 740, 659]];
  const BOX = 1054;

  /** Loops: their length without the bit of the other end that every file has on both sides. */
  const LOOPS = { wind: 10, swarm: 10, diesel: 4, ...SCORE }, PAD = 0.1;
  /** Both compressors make up for what they take away: this keeps a busy night near -16 LUFS all the same. */
  const TRIM = 0.29, MUSIC = 0.24;
  /** How many placed sounds at once, and how many more when it's something that happens seldom: a boss, a shriek, a collapse. */
  const VOICES = 18, SELDOM = 6, ALL_CUES = 0x7ffffff, KEEP = 'christmas-or-die-sound';
  const db = (v) => 10 ** (v / 20), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /** `files` maps names to ArrayBuffers. `ready(mask)` hears which cues are played here, one bit each: all of them. */
  MJ.createSound = ({ files = {}, ready = () => {} } = {}) => {
    const buffers = {}, state = {}, ear = { x: 64, y: 64, distance: 30 }, saved = recall();
    let ctx = null, desk = null, beds = null, score = null, asleep = false, sounding = 0, stage = 1, foe = null, awaited = 0, solo = 0, carol = [];
    /** Kinds that the game has told a place for. Their cues have said their part. */
    const told = new Set(), twice = new Set();

    // ---- Remembered between visits ----

    function recall() {
      const start = { music: 0.8, effects: 0.8, muted: false };
      try { return { ...start, ...JSON.parse(localStorage.getItem(KEEP) ?? '{}') }; } catch { return start; }
    }
    function remember() { try { localStorage.setItem(KEEP, JSON.stringify(saved)); } catch { /* A page opened from a file may not keep anything. */ } }
    /** A slider's middle should sound like half as loud. 0.8 is the mix as it was made. */
    const loudness = (part) => (saved[part] / 0.8) ** 2;

    // ---- The desk ----

    function level(value, to) {
      const g = ctx.createGain();
      g.gain.value = value;
      if (to) g.connect(to);
      return g;
    }
    function filter(type, hertz, q, to) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hertz;
      f.Q.value = q;
      if (to) f.connect(to);
      return f;
    }
    function press(threshold, ratio, knee, attack, release, to) {
      const c = ctx.createDynamicsCompressor();
      Object.entries({ threshold, ratio, knee, attack, release }).forEach(([k, v]) => { c[k].value = v; });
      c.connect(to);
      return c;
    }

    /** Rounds off whatever the limiter lets through, so that nothing passes -1 dB. */
    function ceiling(to) {
      const s = ctx.createWaveShaper(), curve = new Float32Array(2049), knee = 0.6, top = 0.88;
      for (let i = 0; i < curve.length; i++) {
        const x = i / 1024 - 1, m = Math.abs(x);
        curve[i] = m < knee ? x : Math.sign(x) * (knee + (top - knee) * Math.tanh((m - knee) / (top - knee)));
      }
      s.curve = curve;
      s.connect(to);
      return s;
    }

    /** A snowed-in street between iron halls: a few hard echoes, then a short dark tail that snow swallows. */
    function outdoors() {
      const seconds = 1.3, rate = ctx.sampleRate, room = ctx.createBuffer(2, seconds * rate, rate);
      for (let side = 0; side < 2; side++) {
        const out = room.getChannelData(side);
        let slow = 0;
        for (let i = 0; i < out.length; i++) {
          const t = i / rate, dull = 0.55 * Math.exp(-t * 2.6) + 0.05;
          slow += dull * ((Math.random() * 2 - 1) - slow);
          out[i] = t < 0.018 ? 0 : slow * Math.exp(-t * 4.2) * Math.min(1, (t - 0.018) * 30);
        }
        for (const [at, loud] of [[0.043, 0.5], [0.081, 0.42], [0.137, 0.34], [0.214, 0.22]]) {
          const from = Math.floor((at + side * 0.0061) * rate);
          for (let i = 0; i < 90; i++) out[from + i] += loud * (Math.random() * 2 - 1) * (1 - i / 90);
        }
      }
      return room;
    }

    function build() {
      const out = level(saved.muted ? 0 : 1, ctx.destination);
      const last = press(-7, 20, 0, 0.002, 0.09, ceiling(out)), glue = press(-20, 2, 12, 0.012, 0.22, last);
      const effects = level(loudness('effects'), glue), music = level(loudness('music'), glue);
      const step = level(MUSIC, music), echo = ctx.createConvolver();
      echo.buffer = outdoors();
      echo.connect(level(TRIM * 1.5, effects));
      // Low notes in an echo only make mud.
      return { out, effects, music, step, dry: level(TRIM, effects), wet: filter('highpass', 170, 0.6, echo) };
    }

    function wake() {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        // The recordings end at 16 kHz, so this loses nothing and saves a third of the work and of the memory.
        try { ctx = new Audio({ sampleRate: 32000 }); } catch { ctx = new Audio(); }
        desk = build();
        ready(ALL_CUES);
        load();
      }
      if (ctx.state === 'suspended' && !asleep) ctx.resume().catch(() => {});
    }

    async function load() {
      const open = async (name) => {
        const bytes = files[name];
        delete files[name];
        try { buffers[name] = await ctx.decodeAudioData(bytes); } catch { /* That sound stays silent. */ }
      };
      // Effects first: they're wanted at once, and they're small.
      await Promise.all(Object.keys(files).filter((name) => !SCORE[name]).map(open));
      if (buffers.wind) beds = ambience();
      for (const name of Object.keys(SCORE)) if (files[name]) await open(name);
      if (Object.keys(SCORE).every((name) => buffers[name])) score = orchestra();
    }

    // ---- Beds ----

    function turning(name) {
      const source = ctx.createBufferSource();
      source.buffer = buffers[name];
      source.loop = true;
      source.loopStart = PAD;
      source.loopEnd = PAD + LOOPS[name];
      return source;
    }
    function loop(name, rate, pan, to) {
      const source = turning(name), side = ctx.createStereoPanner();
      source.playbackRate.value = rate;
      side.pan.value = pan;
      source.connect(side).connect(to);
      source.start(0, PAD + Math.random() * LOOPS[name]);
    }

    /** Beds always run and only change in loudness. Two copies at different speeds make a loop wide and hide that it is one. */
    function ambience() {
      const wind = level(0, desk.dry), crowd = level(0, desk.dry), engine = level(0, desk.dry), step = 0.6;
      const muffle = filter('lowpass', 700, 0.5, crowd);
      crowd.connect(level(0.25, desk.wet));
      loop('wind', 1, -0.7, wind);
      loop('wind', 0.84, 0.7, wind);
      loop('swarm', 1, -0.75, muffle);
      loop('swarm', 0.91, 0.75, muffle);
      loop('diesel', 1, 0.15, engine);
      const ease = (param, to) => param.setTargetAtTime(to, ctx.currentTime, step);
      return ({ night = 0, near = 0, running = false, playing = false }) => {
        const mass = clamp(Math.sqrt(near / 260), 0, 1);
        ease(wind.gain, db(-11 + night * 3 - mass * 5));
        ease(crowd.gain, mass < 0.02 ? 0 : db(-26 + mass * 24));
        ease(muffle.frequency, 700 + 4200 * mass);
        ease(engine.gain, running && playing ? db(-27) : 0);
      };
    }

    // ---- Music ----

    function orchestra() {
      const lanes = Object.fromEntries(Object.keys(SCORE).map((name) => [name, level(0, desk.step)]));
      let playing = [], heat = 0, scrap = 0;
      const bed = turning('quiet');
      bed.connect(lanes.quiet);
      bed.start(0, PAD);
      const ease = (name, decibels, seconds) => lanes[name].gain.setTargetAtTime(decibels === null ? 0 : db(decibels), ctx.currentTime, seconds);

      function dusk() {
        const at = ctx.currentTime + 0.05;
        heat = 0;
        playing = NIGHT.map((name) => {
          const source = turning(name);
          source.connect(lanes[name]);
          source.start(at, PAD);
          return source;
        });
      }
      function dawn() {
        for (const name of NIGHT) ease(name, null, 0.9);
        for (const source of playing) source.stop(ctx.currentTime + 6);
        playing = [];
      }

      /** Up quickly when they come, down slowly when they thin out, so that the music doesn't flap. */
      function warm({ near = 0, hq = 1, day = 0 }) {
        const to = clamp(Math.max(Math.sqrt(near / 150), Math.min(0.35, day * 0.035)) + (hq < 0.35 ? 0.25 : 0), 0, 1);
        heat += (to - heat) * (to > heat ? 0.09 : 0.015);
        return heat;
      }

      /** A few notes from somewhere in town, now and then, never quite in tune. */
      function rummage() {
        if (ctx.currentTime < scrap) return;
        const first = scrap === 0, notes = SCRAPS[Math.floor(Math.random() * SCRAPS.length)], beat = 0.46 + Math.random() * 0.14, tune = 0.975 + Math.random() * 0.02;
        scrap = ctx.currentTime + 9 + Math.random() * 9;
        if (!first) notes.forEach((hertz, i) => sound('box', { rate: hertz * tune / BOX, wait: i * beat, force: 0.42 }));
      }

      /** Once it has begun, the music of the night holds on for longer than it takes to begin. */
      const isNight = (now) => now.playing && now.night > (playing.length ? 0.42 : 0.6);

      function byDay(now, hush) {
        if (playing.length) dawn();
        ease('quiet', now.playing ? 3.5 : 7, 2);
        if (now.playing && !hush) rummage();
      }
      function byNight(now, hush) {
        if (!playing.length) dusk();
        ease('quiet', null, 1.2);
        // The swarm goes on coming while a boss is there, so the heat goes on rising.
        const heated = warm(now), mix = now.boss > 0 ? BOSS_MIX : swarmMix(heated);
        for (const name of NIGHT) ease(name, mix[name] === null ? null : mix[name] - hush, PACE[name]);
      }

      return (now) => {
        // Behind a pause and the cards of the morning it steps back.
        const hush = now.paused || (now.screen ?? 1) !== 1 ? 7 : 0;
        if (isNight(now)) byNight(now, hush); else byDay(now, hush);
      };
    }

    // ---- Single sounds ----

    /** How often this kind was asked for lately. The more there are, the softer each one gets. */
    function crowding(kind) {
      const now = ctx.currentTime, s = (state[kind] ??= { count: 0, at: -9, last: -99, voices: 0, turn: 0, seats: seats() });
      s.count = s.count * Math.exp((s.at - now) / 0.8) + 1;
      s.at = now;
      return s;
    }
    /** Places for things that don't say where they are: they stay the same, so that a gun is always the same gun. */
    const seats = () => Array.from({ length: 6 }, () => ({ pan: Math.random() * 1.5 - 0.75, near: 0.45 + Math.random() * 0.55, rate: 0.96 + Math.random() * 0.08 }));

    /** Left or right, and how near, as seen by the camera. */
    function spot(x, y) {
      const dx = x - ear.x, dy = y - ear.y, view = Math.max(8, ear.distance * 0.8);
      return { pan: clamp(dx / view, -1, 1) * 0.8, near: 1 / (1 + (Math.hypot(dx, dy) / (view * 0.9)) ** 2), rate: 1 };
    }

    /** Never the same recording twice in a row. */
    function pick(kind, files_, s) {
      if (!files_) return buffers[kind];
      s.turn = (s.turn + 1 + Math.floor(Math.random() * (files_ - 1))) % files_;
      return buffers[`${kind}-${s.turn + 1}`];
    }

    /** Too soon after the last one, too many of them, or too much going on altogether. */
    function crowdedOut(kind, how, s, start) {
      const most = VOICES + (how.gap >= 0.25 ? SELDOM : 0);
      return start - s.last < how.gap || s.voices >= how.voices || (!FLAT.has(kind) && sounding >= most);
    }

    /** The seat of something that didn't say where it is: bosses in the middle, all others somewhere in town. */
    const unplaced = (kind, s) => (BOSSES.includes(kind) || kind === 'down' ? AHEAD : s.seats[Math.floor(Math.random() * s.seats.length)]);

    /** Where a sound comes from, and what the way through the cold air leaves of it. */
    function place(kind, at, s) {
      if (FLAT.has(kind)) return NOWHERE;
      const seat = at ? spot(...at) : unplaced(kind, s);
      return { ...seat, stage, height: 0.55 + 0.45 * clamp(18 / ear.distance, 0, 1), echo: 1.6 - 0.8 * seat.near };
    }

    /** `force` is 1 for an ordinary one. `at` is the place in town, or nothing. */
    function sound(kind, { at = null, force = 1, rate = 1, wait = 0 } = {}) {
      const how = KINDS[kind];
      if (!how || !running()) return;
      const start = ctx.currentTime + wait;
      // The milestone piece is in E major, the carol in E minor: the music box waits until it's over.
      if (kind === 'box' && start < solo) return;
      const s = crowding(kind);
      if (crowdedOut(kind, how, s, start)) return;
      const buffer = pick(kind, how.files, s);
      if (!buffer) return;
      s.last = start;
      if (kind === 'milestone') solo = start + buffer.duration;
      const from = place(kind, at, s);
      const gain = db(how.gain) * force * from.stage * (0.25 + 0.75 * from.near) * from.height / (1 + s.count / 14) ** 0.3;
      strike(s, buffer, { gain, pan: from.pan, dull: from.near * from.height, rate: rate * from.rate * (1 + (Math.random() * 2 - 1) * how.loose), space: how.space * from.echo, wait, to: how.music ? desk.music : desk.dry });
      if (how.duck) duck(how.duck[0] * clamp(gain / db(how.gain), 0, 1.3), how.duck[1], wait);
    }

    function sing() {
      for (const note of carol) sound('box', note);
      carol = [];
    }

    function strike(s, buffer, { gain, pan, dull, rate, space, wait, to }) {
      const source = ctx.createBufferSource(), body = level(gain), side = ctx.createStereoPanner();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      side.pan.value = pan;
      // Air and snow take the edge off whatever is far away.
      if (dull < 0.8) source.connect(filter('lowpass', 1400 + 11000 * dull ** 1.5, 0.5, body)); else source.connect(body);
      body.connect(side).connect(to);
      if (space) side.connect(level(space, desk.wet));
      s.voices++;
      sounding++;
      source.onended = () => { s.voices--; sounding--; side.disconnect(); };
      source.start(ctx.currentTime + wait);
    }

    /** The music steps back for a moment. */
    function duck(depth, seconds, wait) {
      const { gain } = desk.step, now = ctx.currentTime + wait;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(MUSIC * db(-depth), now, 0.012);
      gain.setTargetAtTime(MUSIC, now + seconds, 0.35);
    }

    const running = () => ctx && ctx.state === 'running' && !saved.muted;

    /** Some things take more than one sound. */
    const MORE = {
      collapse: () => sound('siren', { wait: 0.7 }),
      horn() { sound('horn', { wait: 1.1 }); sound('horn', { wait: 5.2, rate: 0.944, force: 0.8 }); },
      wall: (at) => { if (Math.random() < 0.3) sound('bite', { at }); },
    };
    function happen(kind, at, size = 1) {
      const big = kind === 'blast' && size > 3;
      if (kind !== 'horn') sound(kind, { at, force: big ? 1.35 : 1, rate: big ? 0.82 : 1 });
      MORE[kind]?.(at);
    }

    return {
      wake,
      get muted() { return saved.muted; },
      mute(on) {
        saved.muted = on;
        remember();
        if (ctx) desk.out.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.02);
      },
      /** From 0 to 1 each. */
      get volumes() { return { music: saved.music, effects: saved.effects }; },
      volume(part, value) {
        saved[part] = clamp(value, 0, 1);
        remember();
        if (ctx) desk[part].gain.setTargetAtTime(loudness(part), ctx.currentTime, 0.03);
      },
      /** The page went out of sight, or came back. */
      sleep(on) {
        asleep = on;
        if (ctx) (on ? ctx.suspend() : ctx.resume()).catch(() => {});
      },
      /** Where the camera is: `x`, `y` and `distance`. */
      listen({ x, y, distance }) { Object.assign(ear, { x, y, distance }); },
      /** The carol: only its melody, on a music box. It waits for the cues of the same picture, which may bring a milestone. */
      tones(list) {
        sing();
        for (let i = 0; i + 5 < list.length; i += 6) if (list[i] === 1 && list[i + 1] > 300) carol.push({ rate: list[i + 1] / BOX, wait: list[i + 5] });
      },
      cues(list) {
        for (const cue of list) {
          const kind = CUES[cue];
          if (kind === 'boss') awaited = ctx?.currentTime + 0.6; else if (!told.has(kind) && !twice.has(kind)) happen(kind);
        }
        twice.clear();
        sing();
      },
      /** Things with a place in town: kind, x, y and size for each. */
      heard(list) {
        // Starting anywhere, so that it isn't always the same guns that are heard when there are too many.
        const n = Math.floor(list.length / 4), first = Math.floor(Math.random() * n);
        for (let k = 0; k < n; k++) {
          const i = (first + k) % n * 4, kind = PLACES[list[i]];
          if (!kind) continue;
          for (const each of ALWAYS) told.add(each);
          if (TWICE[kind]) twice.add(TWICE[kind]); else told.add(kind);
          if (BOSSES.includes(kind)) awaited = 0;
          happen(kind, [list[i + 1], list[i + 2]], list[i + 3]);
        }
      },
      /** One sound by name, for things that only the interface knows about. */
      play(name, gain) { sound(name.replace(/-\d$/, ''), { force: gain === undefined ? 1 : gain * 2.5 }); },
      surround(now) {
        // Behind the title and the end, the fighting is only scenery.
        // There, nothing has a place either, so the cues speak again.
        if (!now.playing && stage === 1) told.clear();
        stage = now.playing ? 1 : 0.45;
        foe = BOSSES[now.boss - 1] ?? null;
        if (!running()) return;
        // The cue doesn't say who comes. If nobody else does either, it's the Butcher.
        if (awaited && (foe || ctx.currentTime > awaited)) { awaited = 0; happen(foe ?? 'butcher'); }
        beds?.(now);
        score?.(now);
      },
    };
  };
})();
