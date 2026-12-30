// The desk: everything on screen while a day is being played. It shows what it's given and calls `app` when pressed.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { icon } = MJ;
  /** Seconds from dawn to dusk and to the next dawn, as in world.blood. */
  const DUSK = 75, DAY = 120, DAYBREAK = 112, MIDDLE = 64, WALL = 5;
  const BUILD_KEYS = '1234567890-';
  const SIDES = ['the north', 'the east', 'the south', 'the west'], ALL_SIDES = 15;
  const EIGHTHS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  /** Mesh of every building kind, by its number. */
  const MESHES = ['hq', 'bunkhouse', 'accounts', 'generator', 'armory', 'wall', 'gate', 'gun_nest', 'frost_cannon', 'mortar_pit', 'tesla_tree', 'floodlight', 'sentry'];
  const HEROES = ['jake', 'sadie', 'dana', 'jenny', 'cortney', 'megan', 'ben', 'hannah', 'jesuscita', 'lauren', 'ali', 'jack_frost', 'nutcracker', 'saint_nick', 'krampus_turned'];
  /** The rack, crate by crate: building kinds, and the three calls. */
  const CRATES = [['Town', [1, 2, 3, 4]], ['Walls', [5, 6, 11]], ['Guns', [7, 8, 9, 10]], ['Calls', ['guard', 'bomb', 'sleigh']]];
  const CALLS = {
    guard: ['hire', 'T', ''],
    bomb: ['strike', 'G', 'data-strike="0"'],
    sleigh: ['strike', 'H', 'data-strike="1"'],
  };
  /** What a shortage is helped by, and what every building in the town gives. */
  const HELPS = { people: 1, power: 3 }, GIVES = { 1: 'people', 2: 'cash', 3: 'power', 4: 'ammo' };
  /** What the slots call a building whose full name is too long to find at a glance. */
  const SHORT = { 2: 'Accounts', 5: 'Wall', 7: 'Gun nest', 8: 'Frost cannon', 9: 'Mortar', 10: 'Tesla tree' };
  /** Doors on the sign, and the keys of the contractors' skills. */
  const AHEAD = 4, SKILL_KEYS = ['E', 'R', 'F'], POSTER_SECONDS = 9;
  /** Seconds that a new level stays lit. */
  const LIT = 3;
  /** Which refusal points at which gauge. */
  const BLAME = { 5: 'cash', 6: 'people', 7: 'power' };
  const NEWS_LINES = 4, NEWS_SECONDS = 8;

  MJ.HEROES = HEROES;
  MJ.DUSK = DUSK;

  const n = Math.round;
  const money = (v) => `$${Math.floor(v).toLocaleString('en-US')}`;
  const clock = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  const plural = (count, one, many) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
  const sideList = (bits) => SIDES.filter((_, i) => bits >> i & 1);
  /** "the north and the east", from one bit for each side. */
  const sides = (bits) => (bits === ALL_SIDES ? 'every side' : sideList(bits).join(', ').replace(/, ([^,]*)$/, ' and $1'));
  MJ.words = { money, clock, plural, sides };

  // Writing to the page is the slow part, so nothing is written twice.
  const said = new WeakMap();
  function put(el, name, value, write) {
    let seen = said.get(el);
    if (!seen) said.set(el, seen = {});
    if (seen[name] === value) return;
    seen[name] = value;
    write(value);
  }
  const text = (el, value) => put(el, 'text', value, (v) => { el.textContent = v; });
  const flag = (el, name, on) => put(el, `is-${name}`, !!on, (v) => el.classList.toggle(name, v));
  const style = (el, name, value) => put(el, name, value, (v) => el.style.setProperty(name, v));
  const attr = (el, name, value) => put(el, `@${name}`, value, (v) => el.setAttribute(name, v));
  const shown = (el, on) => put(el, 'shown', !!on, (v) => { el.hidden = !v; });
  MJ.dom = { text, flag, style, attr, shown };

  const slot = (kind, key, attrs, figure = '') => `
    <button type="button" class="slot ${kind}" ${attrs}><span class="figure">${figure}</span><span class="gives"></span><kbd>${key}</kbd><span class="name"></span><b class="price"></b><span class="needs"></span><i class="rest"></i></button>`;
  const buildSlot = (kind) => slot('', BUILD_KEYS[kind - 1], `data-kind="${kind}"`);
  const callSlot = (id) => slot(CALLS[id][0], CALLS[id][1], CALLS[id][2], icon(id));

  const LAYOUT = `
    <header class="sign" aria-label="Day, and the nights ahead">
      <div class="board-line">
        <p class="counter"><b></b><span></span></p>
        <p class="daylight"><span class="light"></span><span class="track"><i class="dark"></i><i class="now"></i></span></p>
        <ol class="ahead" aria-label="Nights ahead">${'<li class="door" tabindex="0"></li>'.repeat(AHEAD)}</ol>
      </div>
      <div class="tags"><p class="tonight"><i class="from"></i><span></span></p><p class="omen" hidden>${icon('skull')}<span></span></p>
        <p class="learned"><span></span><b class="owed" title="Your levels add ranks to the cards you pick in the morning." hidden></b><i class="track" role="progressbar" aria-label="Experience towards the next level" aria-valuemin="0" aria-valuemax="100"><i></i></i></p></div>
    </header>
    <ul class="bosses" aria-label="Bosses"></ul>
    <button class="alarm" type="button" hidden>${icon('alert')}<span><b></b><small>Go there</small></span><kbd>J</kbd></button>
    <div class="edge-mark" hidden>${icon('arrow')}</div>
    <ul class="news" aria-label="News"></ul>
    <aside class="poster" role="status" hidden><button type="button"><span class="picture"></span><em></em><b></b><span class="does"></span><span class="helps"></span></button></aside>
    <div class="clockwork" role="group" aria-label="Time, sound and menu">
      <button type="button" data-speed="0" aria-label="Stop time" title="Stop time (Space)">${icon('pause')}</button>
      <button type="button" data-speed="1" aria-label="Normal speed" title="Normal speed (Tab)">${icon('play')}</button>
      <button type="button" data-speed="2" aria-label="Double speed" title="Double speed (Tab)">${icon('fast')}</button>
      <button type="button" data-speed="3" aria-label="Triple speed" title="Triple speed (Tab)">${icon('faster')}</button>
      <button type="button" class="ear" aria-label="Sound" title="Sound (M)"></button>
      <button type="button" class="menu" aria-label="Pause and controls" title="Pause and controls (Esc)">${icon('menu')}</button>
    </div>
    <section class="crew" aria-label="Your team">
      <ul class="mates"></ul>
      <div class="badge">
        <button type="button" class="who"><span class="figure"></span><b></b><span class="health"><i></i></span><span class="weapon"></span><em></em></button>
        <button type="button" class="ability"><kbd>Q</kbd><span></span><i class="rest"></i></button>
      </div>
    </section>
    <section class="rack" aria-label="Build">
      <div class="plate" hidden></div>
      ${MJ.bulbs({ long: 1500, sag: 9, bulbs: 26, size: 4 })}
      <div class="strip">
        <dl class="gauges">${[['cash', 'Money'], ['people', 'People'], ['power', 'Power'], ['ammo', 'Ammunition'], ['hq', 'HQ']].map(([id, name]) => `
          <div class="gauge" data-gauge="${id}" title="${name}"><dt>${icon(id)}<span class="unseen">${name}</span></dt><dd><b></b> <small></small></dd></div>`).join('')}
        </dl>
        <button type="button" class="sell">${icon('sell')}<span>Sell</span><kbd>X</kbd></button>
      </div>
      <div class="crates">${CRATES.map(([name, things]) => `
        <div class="crate-of" role="group" aria-label="${name}"><h3>${name}</h3>${things.map((t) => (t in CALLS ? callSlot(t) : buildSlot(t))).join('')}</div>`).join('')}
      </div>
    </section>
    <section class="chart" aria-label="Map"><canvas class="map" aria-label="Map of the valley. Click to move the camera."></canvas></section>
    <div class="card" role="tooltip" hidden></div>
    <div class="note" hidden></div>
    <div class="nope" hidden></div>
    <div class="box" hidden></div>`;

  MJ.createHud = (root, app) => {
    root.innerHTML = LAYOUT;
    const one = (q) => root.querySelector(q), all = (q) => [...root.querySelectorAll(q)];
    const els = {
      sign: one('.sign'), count: one('.counter b'), date: one('.counter span'), light: one('.light'), now: one('.daylight .now'), ahead: one('.ahead'), rack: one('.rack'), tonight: one('.tonight span'), from: one('.from'), learned: one('.learned'), alarm: one('.alarm'), omen: one('.omen'), doors: all('.door'), bosses: one('.bosses'), poster: one('.poster'), mates: one('.crew .mates'), edge: one('.edge-mark'),
      news: one('.news'), speeds: all('[data-speed]'), ear: one('.ear'), hire: one('.hire'), badge: one('.badge'), who: one('.who'), ability: one('.ability'), slots: all('.slot[data-kind]'),
      sell: one('.sell'), strikes: all('.strike'), map: one('.map'), plate: one('.plate'), card: one('.card'), note: one('.note'),
      nope: one('.nope'), box: one('.box'),
    };
    const gauges = Object.fromEntries(all('.gauge').map((g) => [g.dataset.gauge, { el: g, value: g.querySelector('b'), more: g.querySelector('small') }]));
    let last = null, pointed = null, nopeTimer = 0, plateIs = '';

    // Nothing in here may keep the keyboard: Space has to stop time, not press the last button again.
    root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
    els.speeds.forEach((b) => b.addEventListener('click', () => app.setSpeed(+b.dataset.speed)));
    els.ear.addEventListener('click', () => app.mute());
    one('.menu').addEventListener('click', () => app.pause());
    els.alarm.addEventListener('click', () => app.jump());
    els.hire.addEventListener('click', () => app.hire());
    els.sell.addEventListener('click', () => app.sell());
    els.slots.forEach((b) => b.addEventListener('click', () => app.build(+b.dataset.kind)));
    els.strikes.forEach((b) => b.addEventListener('click', () => app.strike(+b.dataset.strike)));
    els.who.addEventListener('click', () => app.selectHero());
    els.who.addEventListener('dblclick', () => app.goToHero());
    els.ability.addEventListener('click', () => app.ability());

    // ---- What a button does, on hover and focus ----

    const describe = (el, words) => {
      const show = () => { pointed = { el, words }; card(); };
      const hide = () => { if (pointed?.el === el) { pointed = null; shown(els.card, false); flag(root, 'pointing', false); } };
      el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(); });
      el.addEventListener('pointerleave', hide);
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(); });
      el.addEventListener('blur', hide);
    };

    function card() {
      if (!pointed || !last) return;
      const { title, body, needs = [], stop } = pointed.words(last);
      const parts = [Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: body })];
      if (needs.length) parts.push(Object.assign(document.createElement('p'), { className: 'needs', textContent: needs.join(', ') }));
      if (stop) parts.push(Object.assign(document.createElement('p'), { className: 'stop', textContent: stop }));
      els.card.replaceChildren(...parts);
      shown(els.card, true);
      flag(root, 'pointing', true);
      const at = pointed.el.getBoundingClientRect(), shelf = (pointed.el.closest('section') ?? pointed.el).getBoundingClientRect(), own = els.card.getBoundingClientRect(), gap = 8;
      const x = Math.min(innerWidth - own.width - gap, Math.max(gap, at.left + at.width / 2 - own.width / 2));
      const above = shelf.top - own.height - gap;
      els.card.style.transform = `translate(${n(x)}px, ${n(above > gap ? above : at.bottom + gap)}px)`;
    }

    /** What's missing for a building: people and power first, because money comes by itself. */
    const lacks = (s, plan) => ({
      people: plan.crew > 0 && plan.crew > s.beds - s.crew,
      power: plan.power > 0 && plan.power > s.supply - s.draw,
      cash: plan.cost > s.cash,
    });
    const missing = (s, plan) => { const l = lacks(s, plan); return l.people ? 'people' : l.power ? 'power' : l.cash ? 'cash' : ''; };
    function whyNot(s, plan, catalogue) {
      const lack = missing(s, plan), help = catalogue[HELPS[lack]];
      if (lack === 'people') return `Not enough people. A ${help.name.toLowerCase()} has beds for ${help.beds}.`;
      if (lack === 'power') return `Not enough power. A ${help.name.toLowerCase()} makes ${-help.power}.`;
      if (lack !== 'cash') return '';
      const short = plan.cost - s.cash;
      return `${money(Math.ceil(short))} short${s.income > 0 ? `, about ${plural(Math.ceil(short / s.income * 60), 'second', 'seconds')} of income` : ''}.`;
    }
    els.slots.forEach((b) => describe(b, ({ s, catalogue }) => {
      const plan = catalogue[+b.dataset.kind], needs = [money(plan.cost)];
      if (plan.crew) needs.push(plural(plan.crew, 'person', 'people'));
      if (plan.power > 0) needs.push(`${plan.power} power`);
      if (plan.power < 0) needs.push(`makes ${-plan.power} power`);
      if (plan.beds) needs.push(`${plan.beds} beds`);
      return { title: plan.name, body: plan.does, needs, stop: whyNot(s, plan, catalogue) };
    }));
    describe(els.sell, () => ({ title: 'Sell', body: 'Click a building to take it down. Half its price comes back.' }));
    describe(els.hire, ({ s, orders }) => ({ title: 'Hire a guard', body: orders[2]?.does ?? '', needs: [plural(s.guards, 'guard so far', 'guards so far')], stop: s.beds - s.crew < 1 ? 'No bed is free. Build a bunkhouse.' : '' }));
    els.strikes.forEach((b, i) => describe(b, ({ s, orders }) => {
      const locked = i === 1 && s.sleighFull < 0;
      return { title: orders[i].name, body: orders[i].does, stop: locked ? 'Lands on day 3, 20 December.' : '' };
    }));
    els.doors.forEach((door, i) => describe(door, ({ nights }) => ({ title: `Night ${nights[i + 1].day}, ${nights[i + 1].date} December`, body: aboutNight(nights[i + 1]) })));
    describe(els.who, ({ hero }) => {
      const bio = app.heroes[hero.who];
      return { title: bio.weapon, body: bio.hits, needs: [`With the last rank ${bio.last}`] };
    });
    describe(els.ability, ({ hero }) => {
      const bio = app.heroes[hero.who];
      return { title: bio.ability, body: bio.does, needs: [`Always on: ${bio.always}`] };
    });

    // ---- The map ----

    const MAP_INK = [[158, 164, 168], [74, 76, 78], [112, 138, 152], [47, 56, 54], [206, 172, 112], [112, 84, 68], [226, 190, 110], [240, 240, 232], [255, 255, 255], [214, 34, 24], [255, 206, 74]];
    const paper = document.createElement('canvas');
    paper.width = paper.height = 128;
    const paperInk = paper.getContext('2d'), dots = paperInk.createImageData(128, 128), dots32 = new Uint32Array(dots.data.buffer);
    const inks = Uint32Array.from(MAP_INK, ([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r);

    function drawMap(state) {
      const box = els.map.clientWidth, size = Math.round(box * Math.min(devicePixelRatio || 1, 2));
      if (!size) return;
      if (els.map.width !== size) els.map.width = els.map.height = size;
      const ink = els.map.getContext('2d');
      drawGround(ink, state, size);
      drawDead(ink, state, size / 128);
      drawSides(ink, state, size);
      drawView(ink, state, size);
      if (state.s.sinceHit < 5) drawHit(ink, state, size);
    }

    /** The ground with everything on it, darker by night. */
    function drawGround(ink, { s, map }, size) {
      for (let i = 0; i < map.length; i++) dots32[i] = inks[map[i]] ?? inks[0];
      paperInk.putImageData(dots, 0, 0);
      ink.imageSmoothingEnabled = false;
      ink.drawImage(paper, 0, 0, size, size);
      ink.fillStyle = `rgba(10, 16, 26, ${0.10 + s.night * 0.34})`;
      ink.globalCompositeOperation = 'multiply';
      ink.fillRect(0, 0, size, size);
      ink.globalCompositeOperation = 'source-over';
    }

    /** Red again on top of the night, so that the dead never fade into the dark. */
    function drawDead(ink, { s, map }, k) {
      if (s.night <= 0.2) return;
      ink.fillStyle = '#ff4a34';
      for (let i = 0; i < map.length; i++) if (map[i] === 9) ink.fillRect((i & 127) * k, (i >> 7) * k, k, k);
    }

    /** The edges that tonight's swarm comes from. They pulse until dusk. */
    function drawSides(ink, { s, time, nights }, size) {
      const sides = nights[0]?.sides, strength = s.time >= DUSK || app.calm ? 1 : 0.55 + 0.45 * Math.sin(time * 3);
      for (let edge = 0; edge < 4; edge++) if (sides >> edge & 1) drawSide(ink, edge, size, strength);
    }

    /** The outline of what the screen shows. */
    function drawView(ink, { corners }, size) {
      const k = size / 128;
      ink.lineWidth = Math.max(1.5, size / 130);
      ink.strokeStyle = '#fff';
      ink.beginPath();
      corners.forEach(([x, y], i) => ink[i ? 'lineTo' : 'moveTo'](x * k, y * k));
      ink.closePath();
      ink.stroke();
    }

    /** A ring around the last building that was hit. */
    function drawHit(ink, { s, time }, size) {
      const t = app.calm ? 0.5 : (time * 1.4) % 1, k = size / 128;
      ink.strokeStyle = `rgba(255, 74, 52, ${1 - t})`;
      ink.lineWidth = size / 60;
      ink.beginPath();
      ink.arc(s.hitX * k, s.hitY * k, size * (0.03 + t * 0.09), 0, 7);
      ink.stroke();
    }

    /** Teeth along one edge that tonight's swarm comes from. */
    function drawSide(ink, edge, size, strength) {
      const deep = size * 0.055, teeth = 9, wide = size / teeth;
      ink.fillStyle = `rgba(226, 40, 28, ${strength})`;
      ink.save();
      ink.translate(size / 2, size / 2);
      ink.rotate(edge * Math.PI / 2);
      ink.translate(-size / 2, -size / 2);
      ink.beginPath();
      for (let i = 0; i < teeth; i++) { ink.moveTo(i * wide, 0); ink.lineTo((i + 1) * wide, 0); ink.lineTo((i + 0.5) * wide, deep); }
      ink.fill();
      ink.restore();
    }

    const mapMove = (e) => {
      const box = els.map.getBoundingClientRect();
      app.look((e.clientX - box.left) / box.width * 128, (e.clientY - box.top) / box.height * 128);
    };
    els.map.addEventListener('pointerdown', (e) => { els.map.setPointerCapture(e.pointerId); mapMove(e); });
    els.map.addEventListener('pointermove', (e) => { if (els.map.hasPointerCapture(e.pointerId)) mapMove(e); });
    els.map.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---- Ten times a second ----

    const arrows = (bits) => (bits === ALL_SIDES ? '<i class="around"></i>' : [0, 1, 2, 3].filter((i) => bits >> i & 1).map((i) => `<i style="rotate:${i * 90}deg">${icon('arrow')}</i>`).join(''));
    const bossNames = (night) => night.bosses.map((b) => app.breed(b).name).join(' and ');

    /** Day only breaks once hardly any of them are left, and no boss. */
    const nightLine = (s) => (s.time >= DAYBREAK ? 'Day is breaking' : s.untilDay > 0 ? `${s.untilDay.toLocaleString('en-US')} more until dawn` : 'Dawn after the boss');
    let levelIs = 0, litUntil = 0;
    function sign({ s, time, nights: [now, ...ahead] }) {
      const night = s.time >= DUSK, left = n(s.left).toLocaleString('en-US');
      text(els.count, `Day ${now.day}`);
      text(els.date, `${now.date} December`);
      text(els.light, night ? nightLine(s) : `Dusk in ${clock(DUSK - s.time)}`);
      style(els.now, 'left', `${(Math.min(1, s.time / DAY) * 100).toFixed(1)}%`);
      put(els.ahead, 'day', now.day, () => els.doors.forEach((door, i) => {
        const { day, bosses: led, news } = ahead[i];
        door.className = `door${led.length ? ' led' : ''}${news ? ' first' : ''}`;
        door.dataset.day = day % 7;
        door.innerHTML = `${led.length ? icon('skull') : ''}<b>${day}</b>`;
        attr(door, 'aria-label', `Night ${day}: ${aboutNight(ahead[i])}`);
      }));
      const next = [now, ...ahead].findIndex((x) => x.bosses.length);
      shown(els.omen, next >= 0);
      if (next >= 0) text(els.omen.querySelector('span'), next === 0 ? `${bossNames(now)} tonight` : `Boss in ${plural(next, 'night', 'nights')}`);
      flag(els.omen, 'tonight-is', next === 0);
      put(els.from, 'sides', now.sides, (bits) => { els.from.innerHTML = arrows(bits); });
      text(els.tonight, night ? `${left} left tonight` : `${n(s.tonight).toLocaleString('en-US')} from ${sides(now.sides)} tonight`);
      flag(els.sign, 'night', night);
      const learned = Math.min(100, Math.floor(s.xp / Math.max(1, s.nextXp) * 100));
      text(els.learned.querySelector('span'), `Level ${s.level}`);
      const owed = els.learned.querySelector('.owed');
      shown(owed, s.owed > 0);
      text(owed, `+${s.owed} at dawn`);
      // Nothing stops for a new level, so it lights up for a moment.
      if (s.level > levelIs && levelIs) litUntil = time + LIT;
      levelIs = s.level;
      flag(els.learned, 'up', time < litUntil);
      style(els.learned.querySelector('.track i'), 'width', `${learned}%`);
      attr(els.learned.querySelector('.track'), 'aria-valuenow', String(learned));
    }
    const newBreeds = ({ news }) => Array.from({ length: 16 }, (_, b) => b).filter((b) => news >> b & 1).map((b) => app.breed(b).name);
    function aboutNight(night) {
      const first = newBreeds(night).join(', ');
      return `${night.total.toLocaleString('en-US')} from ${sides(night.sides)}.${night.bosses.length ? ` ${bossNames(night)}.` : ''}${first ? ` New: ${first}.` : ''}`;
    }

    /** One bar for each boss that's here, with its ice on top. */
    let bossHere = false;
    function bosses({ bosses: here }) {
      // Enough happens at the top of the screen then: cards about others wait until the boss is down.
      if (here.length > 0 !== bossHere) { bossHere = !bossHere; flag(root, 'boss-here', bossHere); nextPoster(); }
      put(els.bosses, 'who', here.map((b) => b.breed).join(), () => {
        els.bosses.innerHTML = here.map((b) => `<li>${icon('skull')}<b>${app.breed(b.breed).name}</b><span class="track" role="progressbar" aria-label="Health" aria-valuemin="0" aria-valuemax="100"><i class="life"></i><i class="ice"></i></span></li>`).join('');
      });
      here.forEach((b, i) => {
        const bar = els.bosses.children[i].querySelector('.track');
        style(bar.querySelector('.life'), 'width', `${n(b.health * 100)}%`);
        style(bar.querySelector('.ice'), 'width', `${n(Math.max(0, b.ice) * 100)}%`);
        attr(bar, 'aria-valuenow', String(n(b.health * 100)));
      });
    }

    const posters = [];
    let posterTimer = 0;
    function nextPoster() {
      clearTimeout(posterTimer);
      const about = bossHere ? null : posters[0], box = els.poster;
      box.hidden = !about;
      if (!about) return;
      const picture = box.querySelector('.picture');
      picture.style.backgroundImage = about.picture ? `url(${about.picture})` : '';
      picture.innerHTML = about.picture ? '' : icon('skull');
      Object.entries({ em: about.head, b: about.name, '.does': about.does, '.helps': `Helps: ${about.helps}` }).forEach(([q, words]) => { box.querySelector(q).textContent = words; });
      box.style.animation = 'none';
      void box.offsetWidth;
      box.style.animation = '';
      posterTimer = setTimeout(donePoster, POSTER_SECONDS * 1000);
    }
    const donePoster = () => { posters.shift(); nextPoster(); };
    els.poster.addEventListener('click', donePoster);

    const ammoSeen = [];
    /** Rounds made less rounds fired, a minute, over the last ten seconds. */
    function ammoRate(s) {
      const now = s.day * DAY + s.time, first = ammoSeen[0];
      if (first && (now < ammoSeen[ammoSeen.length - 1][0] || now - first[0] > 60)) ammoSeen.length = 0;
      ammoSeen.push([now, s.ammo]);
      while (now - ammoSeen[0][0] > 10) ammoSeen.shift();
      const span = now - ammoSeen[0][0];
      return span > 2 ? n((s.ammo - ammoSeen[0][1]) / span * 60) : 0;
    }

    /** How a gauge looks: out below the first line, low below the second. */
    const howLow = (value, out, low) => (value < out ? 'out' : value < low ? 'low' : '');

    function gauge(id, value, more, state) {
      const g = gauges[id];
      text(g.value, value);
      text(g.more, more);
      flag(g.el, 'low', state === 'low');
      flag(g.el, 'out', state === 'out');
    }

    /** People and power: what is still free, and how slowly the town runs when there isn't enough. */
    function spare(id, free, has, s) {
      const short = free < 0, slow = short && s.output < 0.995 ? `, runs at ${n(s.output * 100)}%` : '';
      gauge(id, short ? `${-free} short` : `${free} free`, has + slow, howLow(free, 0, 2));
    }

    function ammo(s) {
      const rate = ammoRate(s);
      if (s.ammo < 1) gauge('ammo', 'No ammo', 'guns fire at half speed', 'out');
      else gauge('ammo', `${n(s.ammo)}`, `of ${n(s.ammoStore)}, ${rate < 0 ? '−' : '+'}${Math.abs(rate)} a min`, howLow(s.ammo, 1, s.ammoStore * 0.15));
    }

    function stock({ s }) {
      gauge('cash', money(s.cash), `+${n(s.income)} a minute`, s.cash < 5 ? 'low' : '');
      spare('people', n(s.beds - s.crew), `${n(s.beds)} beds`, s);
      spare('power', n(s.supply - s.draw), `of ${n(s.supply)}`, s);
      ammo(s);
      gauge('hq', `${Math.max(s.hq > 0 ? 1 : 0, n(s.hq * 100))}%`, 'HQ', howLow(s.hq, 0.35, 0.7));
    }

    /** Small signs: what it takes under the price, red when there isn't enough, and what it gives on the picture. */
    function needs(b, s, kind, plan) {
      const l = lacks(s, plan), gives = GIVES[kind], much = kind === 1 ? plan.beds : kind === 3 ? -plan.power : 0;
      const signs = [plan.crew > 0 && ['people', plan.crew, l.people], plan.power > 0 && ['power', plan.power, l.power]].filter(Boolean);
      const is = `${signs.join()} ${much}`;
      put(b, 'needs', is, () => {
        b.querySelector('.gives').innerHTML = gives ? `+${much || ''}${icon(gives)}` : '';
        b.querySelector('.needs').innerHTML = `${signs.map(([id, many, lack]) => `<span class="${lack ? 'lack' : ''}">${many}${icon(id)}</span>`).join('')}`;
      });
    }

    function rack({ s, catalogue, mode, orders }) {
      const people = s.beds - s.crew, power = s.supply - s.draw;
      const lacking = mode?.aim === MJ.AIM.BUILD ? missing(s, catalogue[mode.which]) : '';
      const wanted = { 1: people < 2 || lacking === 'people', 3: power < 2 || lacking === 'power', 4: s.ammo < s.ammoStore * 0.15 };
      flag(els.rack, 'outage', power < 0);
      els.slots.forEach((b) => {
        const kind = +b.dataset.kind, plan = catalogue[kind], lack = missing(s, plan);
        text(b.querySelector('.name'), SHORT[kind] ?? plan.name);
        text(b.querySelector('.price'), money(plan.cost));
        needs(b, s, kind, plan);
        flag(b, 'dear', plan.cost > s.cash);
        flag(b, 'no', lack);
        flag(b, 'wanted', wanted[kind]);
        attr(b, 'aria-pressed', String(mode?.aim === MJ.AIM.BUILD && mode.which === kind));
        attr(b, 'aria-label', `${plan.name}, ${money(plan.cost)}${wanted[kind] ? ', needed now' : ''}`);
      });
      attr(els.sell, 'aria-pressed', String(mode?.aim === MJ.AIM.SELL));
      const guard = orders[2]?.cost ?? 0;
      text(els.hire.querySelector('.name'), 'Guard');
      attr(els.hire, 'aria-label', `Hire a guard, ${money(guard)}`);
      text(els.hire.querySelector('.price'), money(guard));
      flag(els.hire, 'dear', guard > s.cash);
      flag(els.hire, 'no', guard > s.cash || people < 1);
      const rests = [[s.bombRest, s.bombFull], [s.sleighRest, s.sleighFull]];
      els.strikes.forEach((b, i) => {
        const [rest, full] = rests[i], locked = full < 0, wait = locked ? 'Day 3' : rest > 0 ? `${Math.ceil(rest)} s` : 'Ready';
        text(b.querySelector('.name'), orders[i].name);
        text(b.querySelector('.price'), wait);
        attr(b, 'aria-label', `${orders[i].name}, ${wait}`);
        style(b, '--rest', locked ? '1' : (full > 0 ? Math.min(1, rest / full) : 0).toFixed(3));
        flag(b, 'ready', !locked && rest <= 0);
        flag(b, 'no', locked || rest > 0);
        attr(b, 'aria-pressed', String(mode?.aim === MJ.AIM.STRIKE && mode.which === i));
      });
    }

    function crew({ s, hero: h, mode }) {
      const bio = app.heroes[h.who], { badge, who, ability } = els, { rank, most } = h.weapon;
      put(badge, 'who', h.who, () => { who.querySelector('.figure').style.backgroundImage = `url(${app.heroFigure(h.who)})`; });
      text(who.querySelector('b'), bio.call);
      text(who.querySelector('em'), h.out ? (h.winds ? 'Getting up' : 'Back at dawn') : '');
      style(who.querySelector('.health i'), 'width', `${n(h.health * 100)}%`);
      put(who, 'weapon', `${rank}/${most}`, () => { who.querySelector('.weapon').innerHTML = `${icon('sight')}${MJ.ranks(rank, most)}`; });
      attr(who, 'aria-label', `${bio.name}, ${h.out ? 'knocked out' : `health ${n(h.health * 100)}%`}, weapon rank ${rank} of ${most}. Select.`);
      attr(who, 'aria-pressed', String(h.selected));
      flag(badge, 'hurt', h.health < 0.35);
      flag(badge, 'gone', h.out);
      const running = (h.who === 0 && s.rally > 0 && s.rally) || (h.who === 7 && s.bounty > 0 && s.bounty) || 0, ready = !h.out && h.rest <= 0;
      text(ability.querySelector('span'), running ? `${Math.ceil(running)} s left` : h.rest > 0 ? `${bio.ability}, ${Math.ceil(h.rest)} s` : bio.ability);
      attr(ability, 'aria-label', `${bio.ability}, ${ready ? 'ready' : h.out ? 'not while knocked out' : `ready in ${Math.ceil(h.rest)} seconds`}`);
      style(ability, '--rest', (h.full > 0 ? Math.min(1, h.rest / h.full) : 0).toFixed(3));
      flag(ability, 'ready', ready);
      flag(ability, 'running', running > 0);
      attr(ability, 'aria-pressed', String(mode?.aim === MJ.AIM.ABILITY));
    }

    /** The contractors along, each with their skill. */
    function mates({ mates: list, mode }) {
      put(els.mates, 'who', list.map((m) => m.who).join(), () => {
        els.mates.innerHTML = list.map((_, i) => `<li><button type="button" class="ability skill" data-place="${i}"><kbd>${SKILL_KEYS[i]}</kbd><span></span><small></small><i class="rest"></i></button></li>`).join('');
        els.mates.querySelectorAll('.skill').forEach((b, i) => {
          b.addEventListener('click', () => app.skill(i));
          describe(b, (state) => {
            const p = app.mates[state.mates[i].who];
            return { title: `${p.skill}, ${p.name}`, body: p.does, needs: [`Always on: ${p.buff}`] };
          });
        });
      });
      list.forEach((m, i) => {
        const b = els.mates.children[i].firstChild, p = app.mates[m.who], ready = !m.out && m.rest <= 0, wait = m.out ? 'Back at dawn' : m.rest > 0 ? `${Math.ceil(m.rest)} s` : '';
        text(b.querySelector('span'), p.skill);
        text(b.querySelector('small'), wait || p.call);
        attr(b, 'aria-label', `${p.skill}, ${p.name}, ${wait || 'ready'}`);
        style(b, '--rest', m.out ? '1' : (m.full > 0 ? Math.min(1, m.rest / m.full) : 0).toFixed(3));
        flag(b, 'ready', ready);
        attr(b, 'aria-pressed', String(mode?.aim === MJ.AIM.SKILL && mode.which === m.who));
      });
    }

    function alarm({ s, project }) {
      const on = s.sinceHit < 4 && s.screen === MJ.SCREEN.PLAYING;
      if (on && els.alarm.hidden) app.play('warn');
      shown(els.alarm, on);
      if (!on) { shown(els.edge, false); return; }
      const dx = s.hitX - MIDDLE, dy = s.hitY - MIDDLE;
      const side = EIGHTHS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
      text(els.alarm.querySelector('b'), Math.hypot(dx, dy) < 4 ? 'HQ is under attack' : `Under attack in the ${side}`);
      edgeMark(project(s.hitX, s.hitY, 0));
    }

    /** An arrow at the rim of the screen while the trouble is out of sight. */
    function edgeMark([x, y, front]) {
      // Clear of the sign above and the desk below.
      const pad = 46, w = innerWidth, h = innerHeight, top = h * 0.19, low = h * 0.70, mx = w / 2, my = (top + low) / 2;
      const away = !front || x < pad || y < top || x > w - pad || y > low;
      shown(els.edge, away);
      if (!away) return;
      let dx = x - mx, dy = y - my;
      if (!front) { dx = -dx; dy = -dy; }
      const fit = Math.min((mx - pad) / Math.max(Math.abs(dx), 1), (low - top) / 2 / Math.max(Math.abs(dy), 1));
      els.edge.style.transform = `translate(${n(mx + dx * fit)}px, ${n(my + dy * fit)}px) rotate(${n(Math.atan2(dy, dx) * 180 / Math.PI + 90)}deg)`;
    }

    // ---- The plate above the rack: the building looked at, or what a click does now ----

    function plate(state) {
      const { mode, building, s, speed, touch, aimed, catalogue } = state;
      const lack = mode?.aim === MJ.AIM.BUILD ? missing(s, catalogue[mode.which]) : '';
      let is = '', fill = null;
      if (mode) { is = `mode ${mode.aim} ${mode.which} ${touch} ${!!aimed} ${lack}`; fill = () => modePlate(state, lack); }
      else if (building) { is = `building ${s.inspected}`; fill = () => buildingPlate(); }
      else if (s.selected > 0) { is = `people ${touch} ${s.selected}`; fill = () => [say(`${plural(n(s.selected), 'person', 'people')} selected. ${touch ? 'Tap the ground' : 'Right click'} to send them.`), ...(touch ? [press('Done', () => app.second())] : [])]; }
      else if (speed === 0) { is = 'stopped'; fill = () => [say('Time is stopped. You can still build and give orders.'), press('Go on', () => app.hold())]; }
      if (plateIs !== is) {
        plateIs = is;
        els.plate.replaceChildren(...(fill ? fill() : []));
        shown(els.plate, !!fill);
        flag(els.plate, 'in-hand', !!mode);
      }
      if (building && !mode && is) {
        text(els.plate.querySelector('b'), building.name);
        text(els.plate.querySelector('p'), building.detail);
        text(els.plate.querySelector('small'), `${n(building.health)} of ${n(building.full)}`);
        style(els.plate.querySelector('.health i'), 'width', `${n(building.health / building.full * 100)}%`);
      }
    }
    const say = (words) => Object.assign(document.createElement('p'), { textContent: words });
    function press(words, act, kind = '') {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: words, className: kind });
      b.addEventListener('click', act);
      return b;
    }
    function buildingPlate() {
      const about = document.createElement('div');
      about.innerHTML = '<b></b><span class="health"><i></i></span><small></small><p></p>';
      about.className = 'about';
      const hq = last.s.inspected === 0;
      return hq ? [about] : [about, press('Sell for half', () => app.sellInspected())];
    }
    /** What a click or a tap does while something is in hand. */
    function asks(state) {
      const { mode, touch, orders, hero } = state, { AIM } = MJ, tap = touch ? 'Tap' : 'Click';
      return {
        [AIM.BUILD]: () => asksToBuild(state),
        [AIM.STRIKE]: () => `${orders[mode.which].name}. ${tap} where it should land.`,
        [AIM.ABILITY]: () => `${app.heroes[hero.who].ability}. ${tap} where it should land.`,
        [AIM.SKILL]: () => `${app.mates[mode.which].skill}. ${tap} where it should land.`,
        [AIM.SELL]: () => `Sell. ${tap} a building to get half its price back.`,
      }[mode.aim]();
    }
    function asksToBuild({ mode, touch, catalogue }) {
      const plan = catalogue[mode.which], price = `${plan.name}, ${money(plan.cost)}`;
      if (mode.which === WALL) return `${price} each. ${touch ? 'Tap where the line starts, then where it ends.' : 'Drag to draw a line.'}`;
      return `${price}. ${touch ? 'Tap a spot.' : 'Click to build.'}`;
    }

    const cancel = () => press('Cancel', () => app.second());
    function modePlate(state, lack) {
      const { mode, touch, aimed } = state, { AIM } = MJ;
      if (lack && !(touch && aimed)) return shortPlate(state, lack);
      if (!touch) return [say(`${asks(state)} Right click to stop.`)];
      const does = { [AIM.SELL]: 'Sell this', [AIM.BUILD]: 'Build here' }[mode.aim] ?? 'Fire here';
      return [say(asks(state)), press(does, () => app.confirm(), aimed ? 'go' : 'go waiting'), cancel()];
    }

    /** What is missing for the building in hand, and the building that brings it. */
    function shortPlate({ mode, touch, catalogue }, lack) {
      const help = HELPS[lack], helper = help !== mode.which && catalogue[help];
      const short = { people: 'Not enough people.', power: 'Not enough power.', cash: 'Not enough money yet.' }[lack];
      const words = Object.assign(say(`${catalogue[mode.which].name}: ${short}`), { className: 'short' });
      const fix = helper ? [press(`${helper.name} instead, ${money(helper.cost)}`, () => app.build(help))] : [];
      return [words, ...fix, ...(touch ? [cancel()] : [])];
    }

    // ---- What the page calls ----

    return {
      /** Portraits of the buildings, once the renderer can make them. */
      stock(figure) {
        const show = (b, mesh) => { b.querySelector('.figure').style.backgroundImage = `url(${figure(mesh)})`; b.querySelector('.figure').replaceChildren(); };
        els.slots.forEach((b) => show(b, MESHES[+b.dataset.kind]));
        [els.hire, ...els.strikes].forEach((b, i) => show(b, ['guard', 'gift_bomb', 'sleigh'][i]));
      },
      update(state) {
        last = state;
        sign(state);
        stock(state);
        rack(state);
        crew(state);
        mates(state);
        bosses(state);
        alarm(state);
        plate(state);
        drawMap(state);
        els.speeds.forEach((b) => attr(b, 'aria-pressed', String(+b.dataset.speed === state.speed)));
        put(els.ear, 'muted', state.muted, (off) => { els.ear.innerHTML = icon(off ? 'mute' : 'sound'); els.ear.setAttribute('aria-pressed', String(!off)); });
        if (pointed) card();
      },
      news(line) {
        const li = Object.assign(document.createElement('li'), { textContent: line });
        els.news.append(li);
        while (els.news.children.length > NEWS_LINES) els.news.firstChild.remove();
        setTimeout(() => li.classList.add('old'), NEWS_SECONDS * 1000);
        setTimeout(() => li.remove(), NEWS_SECONDS * 1000 + 600);
      },
      /** Why not, in words, next to the pointer. */
      refuse(words, x, y, code = 0) {
        text(els.nope, words);
        shown(els.nope, true);
        const own = els.nope.getBoundingClientRect();
        const left = Math.min(innerWidth - own.width - 8, x + 18), top = Math.min(innerHeight - own.height - 8, Math.max(8, y - own.height - 10));
        els.nope.style.transform = `translate(${n(left)}px, ${n(top)}px)`;
        clearTimeout(nopeTimer);
        nopeTimer = setTimeout(() => shown(els.nope, false), 1100 + words.length * 38);
        const g = gauges[BLAME[code]];
        if (g) { g.el.classList.remove('blamed'); void g.el.offsetWidth; g.el.classList.add('blamed'); }
      },
      hush() { shown(els.nope, false); },
      /** A few words that follow the pointer, such as the price of a wall being drawn. */
      note(words, x, y) {
        shown(els.note, !!words);
        if (!words) return;
        text(els.note, words);
        els.note.style.transform = `translate(${n(x + 18)}px, ${n(y + 16)}px)`;
      },
      box(ax, ay, bx, by) {
        shown(els.box, ax !== undefined);
        if (ax === undefined) return;
        Object.assign(els.box.style, { left: `${Math.min(ax, bx)}px`, top: `${Math.min(ay, by)}px`, width: `${Math.abs(ax - bx)}px`, height: `${Math.abs(ay - by)}px` });
      },
      /** A card about somebody new out there. They wait for each other. */
      poster(about) { posters.push(about); if (posters.length === 1) nextPoster(); },
      reset() { els.news.replaceChildren(); ammoSeen.length = 0; levelIs = litUntil = 0; plateIs = ''; posters.length = 0; nextPoster(); },
    };
  };
})();
