// The full-size screens: title, the advent calendar with the morning's cards, the pause and the bad news. crew.js and report.js have two more.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { icon } = MJ;
  /** Doors on the calendar: tonight's, and how many of those before it. */
  const DOORS = 7, BEFORE = 2;
  /** Seconds before the cards behind an open door listen. */
  const GRACE = 0.4;

  const CONTROLS = {
    mouse: [
      ['Build', '1 to 9, 0 and -', 'then click, or drag for walls'],
      ['Select people', 'Drag a box, or click', 'Shift adds'],
      ['Send them, or stop', 'Right click', ''],
      ['Ability', 'Q', 'then click if it needs a spot'],
      ['Skills of the contractors', 'E, R, F', 'then click if they need a spot'],
      ['Select your character', 'F1', 'twice to go there'],
      ['Gift bomb, sleigh run', 'G, H', 'then click'],
      ['Sell', 'X', 'then click'],
      ['Hire a guard', 'T', ''],
      ['Go to the attack, or HQ', 'J, Home', ''],
      ['Move the camera', 'W, A, S, D or arrows', 'or drag with the middle button'],
      ['Zoom', 'Wheel', ''],
      ['Stop time, change speed', 'Space, Tab', 'you can build while time stands still'],
      ['Sound', 'M', ''],
    ],
    touch: [
      ['Build', 'Tap a building, then a spot', 'nothing is built until you confirm'],
      ['Walls', 'Tap the start, then the end', ''],
      ['Select people', 'Tap them, or their pass', 'then tap the ground to send them'],
      ['Move the camera', 'Drag', 'or drag on the map'],
      ['Zoom', 'Pinch', ''],
    ],
  };

  const BULBS = MJ.bulbs({ long: 1000, sag: 34, bulbs: 24, size: 5 });

  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const after = (seconds, act) => setTimeout(act, seconds * 1000);

  MJ.createScreens = (root, app) => {
    let stop = null, timers = [];

    function show(section, focus) {
      hide();
      root.append(section);
      root.classList.add('open');
      app.covered?.(true);
      const target = focus && section.querySelector(focus);
      if (target) target.focus({ preventScroll: true });
      return section;
    }

    function hide() {
      stop?.();
      stop = null;
      timers.forEach(clearTimeout);
      timers = [];
      root.replaceChildren();
      root.classList.remove('open');
      app.covered?.(false);
    }

    // ---- Title ----

    function title() {
      const s = show(el(`<section class="title">
        <h1 class="unseen">MediaJel: Christmas or Die</h1>
        <canvas aria-hidden="true"></canvas>
        <div class="under"><p>Christmas isn’t coming. They are.</p><button type="button" class="go">Choose your crew</button></div>
      </section>`));
      const canvas = s.querySelector('canvas'), fit = () => Math.round(Math.min(innerWidth * 0.52, innerHeight * 0.98));
      const paint = (calm) => { stop?.(); stop = MJ.paintTitle(canvas, fit(), calm); };
      paint(app.calm);
      const resized = () => { if (canvas.isConnected) paint(true); else removeEventListener('resize', resized); };
      addEventListener('resize', resized);
      s.querySelector('.go').addEventListener('click', () => app.toCrew());
      s.querySelector('.go').focus({ preventScroll: true, focusVisible: false });
    }

    // ---- The advent calendar ----

    /** Two leaves with the number of a day painted across them, as on a container. */
    const leaves = (day) => { const number = String(day).padStart(2, '0'), a = number.slice(0, -1), b = number.slice(-1); return `<div class="leaf left"><b>${a}</b><i class="rod"></i></div><div class="leaf right"><b>${b}</b><i class="rod"></i></div>`; };

    /** A morning. `nights` starts with tonight's, `taken` has the cards of every morning before, `rows` the ones on offer. */
    function dawn({ nights, day, taken, tonight, levels, rows }) {
      const first = Math.max(0, day - BEFORE);
      const kept = (cards) => `<ul class="kept">${cards.map(({ id, name }) => `<li>${icon(MJ.cardIcon(id) ?? 'star')}<small>${safe(name)}</small></li>`).join('')}</ul>`;
      const bay = (i) => {
        const night = nights[i - day], led = night?.bosses.length > 0;
        const state = i < day ? 'past' : i === day ? 'open-now' : 'shut';
        const inside = i === day ? room({ day, night, tonight, levels, rows }) : i < day && i > 0 ? kept(taken[i - 1]) : '';
        return `<li class="bay ${state}${led ? ' led' : ''}" data-day="${i % 7}"${i === day ? '' : ' aria-hidden="true"'}><div class="inside">${inside}</div>${leaves(i + 1)}${led && i > day ? `<span class="skull">${icon('skull')}</span>` : ''}</li>`;
      };
      const s = show(el(`<section class="calendar" tabindex="-1" aria-label="Morning of day ${day + 1}"><ol class="wall">${Array.from({ length: DOORS }, (_, k) => bay(first + k)).join('')}</ol></section>`));
      const today = s.querySelector('.open-now'), calm = app.calm;
      const sets = [...s.querySelectorAll('.cards')].map((box, k) => ({ box, cards: rows[k].cards, buttons: [...box.querySelectorAll('.punch')], picked: false }));
      // The keys belong to the first row that's still open; a click picks in either.
      const current = () => sets.find((r) => !r.picked);
      const mark = () => sets.forEach((r) => { r.box.classList.toggle('open', r === current()); r.box.classList.toggle('done', r.picked); });
      let listening = false;
      const take = (r, i) => {
        if (!listening || !r || r.picked || !r.buttons[i]) return;
        r.picked = true;
        r.buttons[i].classList.add('mine');
        r.buttons.forEach((b) => { b.disabled = true; });
        s.focus({ preventScroll: true });
        mark();
        app.play('pick');
        if (current()) { app.takeCard(r.cards[i]); return; }
        // The last one starts the day, so the wall goes up first.
        after(calm ? 0 : 0.34, () => s.classList.add('leaving'));
        after(calm ? 0 : 0.80, () => app.takeCard(r.cards[i]));
      };
      sets.forEach((r) => r.buttons.forEach((b, i) => b.addEventListener('click', () => take(r, i))));
      s.addEventListener('keydown', (e) => {
        if (/^[1-3]$/.test(e.key) && !e.repeat) take(current(), e.key - 1);
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], row = { ArrowDown: 1, ArrowUp: 0 }[e.key];
        const at = sets.map((r) => r.buttons.indexOf(document.activeElement)), on = at.findIndex((k) => k >= 0), from = Math.max(on, 0);
        if (step) {
          const { buttons } = on < 0 ? current() ?? sets[0] : sets[on], many = buttons.length;
          buttons[on < 0 ? (step > 0 ? 0 : many - 1) : (at[on] + step + many) % many].focus();
        } else if (row !== undefined) sets[row]?.buttons[Math.max(at[from], 0)]?.focus();
      });
      mark();
      s.focus({ preventScroll: true });
      // The night ends in the middle of clicking and building: the first moment's presses were meant for the town.
      const open = () => { today.classList.add('wide', 'ajar'); timers.push(after(GRACE, () => { listening = true; })); };
      if (calm) { open(); return; }
      app.clang(0.55);
      timers.push(after(0.42, () => today.classList.add('wide')), after(0.80, () => { app.play('door'); open(); }));
    }

    /** What's behind today's door: the news, a row of cards for the town, and one for the character. */
    function room({ day, night, tonight, levels, rows }) {
      const two = rows.length > 1;
      return `${BULBS}<div class="offer">
        <h2>Night ${day} held. Pick one${two ? ' of each' : ''}.</h2>
        <p>Day ${night.day}, ${night.date} December. ${safe(tonight)}</p>
        ${levels ? `<p class="levels">${safe(levels)}</p>` : ''}
        ${rows.map(({ whom, hero, cards }) => `<div class="cards" role="group" aria-label="For ${safe(whom)}"><h3>For ${safe(whom)}</h3><ul>${cards.map((c, i) => card(c, i, hero)).join('')}</ul></div>`).join('')}
      </div>`;
    }

    /** A punch card with a hole for every rank, or a gift with a ribbon around it. */
    function card({ id, name, does, taken, most, brings }, i, hero) {
      const gift = MJ.isGift(id), sign = MJ.cardIcon(id), face = sign || hero === undefined ? icon(sign ?? 'burst') : `<img alt="" src="${app.heroFigure(hero)}" draggable="false">`;
      const before = `<span class="more">Gift, ${taken === 0 ? 'counts once' : `${taken} so far`}</span>`;
      const ranks = gift ? before : `${MJ.ranks(taken, most, brings)}<span class="unseen">Rank ${taken} of ${most}.</span><span class="more${brings > 1 ? ' many' : ''}">+${brings} ${brings === 1 ? 'rank' : 'ranks'}</span>`;
      return `<li><button type="button" class="punch${gift ? ' gift' : ''}"><span class="face">${face}</span><b>${safe(name)}</b><span class="what">${safe(does)}</span><span class="ranks">${ranks}</span><kbd>${i + 1}</kbd></button></li>`;
    }

    // ---- Pause ----

    function pause() {
      const list = (rows) => `<dl class="keys">${rows.map(([what, how, more]) => `<div><dt>${what}</dt><dd><b>${how}</b>${more ? ` ${more}` : ''}</dd></div>`).join('')}</dl>`;
      const s = show(el(`<section class="pause" aria-label="Paused">
        <div class="side"><h2>Paused</h2>
          <button type="button" class="go on">Go on</button>
          <button type="button" class="ear" aria-pressed="${!app.muted}">${app.muted ? 'Turn the sound on' : 'Turn the sound off'}</button>
          ${[['music', 'Music'], ['effects', 'Effects']].map(([part, name]) => `<label class="loud">${name}<input type="range" min="0" max="100" step="5" data-part="${part}" value="${Math.round(app.volumes[part] * 100)}"></label>`).join('')}
          <button type="button" class="over">Start over</button>
          <label class="tick"><input type="checkbox" ${app.options.edges ? 'checked' : ''}>Move the camera at the edges of the screen</label>
        </div>
        <div class="how"><h3>Controls</h3>${list(app.touch ? CONTROLS.touch : CONTROLS.mouse)}</div>
      </section>`), '.on');
      s.querySelector('.on').addEventListener('click', () => app.resume());
      s.querySelectorAll('[data-part]').forEach((slider) => slider.addEventListener('input', () => app.volume(slider.dataset.part, slider.value / 100)));
      s.querySelector('.ear').addEventListener('click', (e) => { app.mute(); e.target.textContent = app.muted ? 'Turn the sound on' : 'Turn the sound off'; e.target.setAttribute('aria-pressed', String(!app.muted)); });
      s.querySelector('.tick input').addEventListener('change', (e) => { app.options.edges = e.target.checked; });
      s.querySelector('.over').addEventListener('click', (e) => {
        if (e.target.dataset.sure) { app.toTitle(); return; }
        e.target.dataset.sure = '1';
        e.target.textContent = 'Yes, give up this town';
      });
    }

    // ---- Something broke ----

    /** `town` when a game was going on, which is lost then. */
    function broken(message, town) {
      const [head, about, again] = town ? ['The game stopped', "<p>Something went wrong inside it, and this town can't be saved.</p>", 'Load it again'] : ["The game can't start", '', 'Try again'];
      show(el(`<section class="broken" role="alert"><h2>${head}</h2>${about}<pre>${safe(message)}</pre><button type="button" class="go">${again}</button></section>`), '.go')
        .querySelector('.go').addEventListener('click', () => location.reload());
    }

    const kit = { el, safe, show, leaves };
    const crew = () => MJ.crewScreen(app, kit), end = (facts) => MJ.reportScreen(app, kit, facts);

    return { title, crew, dawn, end, pause, broken, hide };
  };
})();
