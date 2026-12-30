// The crew screen: one character, the contractors who come along, and how hard it gets.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { icon } = MJ;
  /** Letters in a name from which on it needs the narrower typeface. */
  const PLACES = 3, SKILL_KEYS = ['E', 'R', 'F'], LONG = 9;

  /** Name, and what's different, as in nights.blood. */
  MJ.DIFFICULTIES = [
    ['Easy', '40% fewer zombies, more money, and HQ is whole again every morning. Half the score.'],
    ['Medium', 'The whole swarm, and a boss every 2 nights from night 5. From here on, every night counts double for new people.'],
    ['Hard', 'A third more zombies, tougher ones, and two sides from night 3. Score times 1.5.'],
    ['Nightmare', '40% more zombies, special ones early, and a boss every 2 nights from night 4. Score times 2.5.'],
    ['All hands', 'From every side, every night, special ones early, and a boss every 2 nights from night 3. Score times 4.'],
  ];

  const nights = (n) => `${n} ${n === 1 ? 'night' : 'nights'}`;
  const initials = (name) => name.split(' ').map((w) => w[0]).slice(0, 2).join('');

  /** The combos that this team makes: the hero's, with all of their contractors along. */
  MJ.combosOf = (combos, who, mates) => combos.filter((c) => c.who === who && c.mates.every((m) => mates.includes(m)));

  MJ.crewScreen = (app, { el, safe, show }) => {
    const { career, heroes, mates, combos } = app, fresh = career.fresh();
    const free = { hero: (i) => career.lacking.hero(i) === 0, mate: (i) => career.lacking.mate(i) === 0 };
    const was = app.team ?? { who: null, mates: [], difficulty: 1 };
    let who = was.who !== null && free.hero(was.who) ? was.who : null, along = was.mates.filter(free.mate).slice(0, career.places), { difficulty } = was;
    let looking = { kind: 'hero', i: who ?? 0 };

    const face = (kind, i) => {
      const src = kind === 'hero' ? app.photo(i) : app.matePhoto(i);
      return src ? `<span class="photo"><img alt="" src="${src}" draggable="false"></span>` : `<span class="photo plate-of" aria-hidden="true">${safe(initials((kind === 'hero' ? heroes : mates)[i].name))}</span>`;
    };
    const wait = (kind, i) => (kind === 'hero' && career.isLegend(i) ? `${nights(career.lacking.hero(i))} in one game` : nights(career.lacking[kind](i)));

    const pass = (h, i) => `<li><button type="button" class="pass${free.hero(i) ? '' : ' locked'}" data-kind="hero" data-i="${i}" aria-pressed="false"><span class="slit"></span>
      ${fresh.heroes.includes(i) ? '<em class="new">New</em>' : ''}${face('hero', i)}<b class="name">${safe(h.call)}</b>${free.hero(i) ? '' : `<span class="lacks">${icon('lock')}${nights(career.lacking.hero(i))}</span>`}</button></li>`;
    const tag = (m, i) => `<li><button type="button" class="mate${free.mate(i) ? '' : ' locked'}" data-kind="mate" data-i="${i}" aria-pressed="false">
      ${face('mate', i)}<b title="${safe(m.name)}"${m.call.length > LONG ? ' class="long"' : ''}>${safe(m.call)}</b>${free.mate(i) ? `<span>${safe(m.skill)}</span>` : `<span class="lacks">${icon('lock')}${wait('mate', i)}</span>`}${fresh.mates.includes(i) ? '<em class="dot" role="img" aria-label="New" title="New"></em>' : ''}</button></li>`;

    const s = show(el(`<section class="board">
      <header class="top"><h2>Who holds HQ?</h2><p>${career.nights ? `Nights that count: <b>${career.nights}</b>. Longest game: <b>${career.best}</b>.` : 'Every night you hold brings new people.'}</p></header>
      <div class="roster">
        <div class="bench">
          <ul class="passes" aria-label="Characters">${heroes.map(pass).join('')}</ul>
          <h3>Contractors <small></small></h3>
          <ul class="mates" aria-label="Contractors">${mates.map(tag).join('')}</ul>
        </div>
        <article class="file" aria-live="polite"></article>
      </div>
      <div class="shift">
        <ul class="along" aria-label="Your team"></ul>
        <div class="hardness" role="radiogroup" aria-label="Difficulty"><div>${MJ.DIFFICULTIES.map(([name], i) => `<button type="button" role="radio" data-hard="${i}">${name}</button>`).join('')}</div><p></p></div>
        <button type="button" class="random" aria-label="Pick for me">${icon('dice')}</button>
        <button type="button" class="go">Start</button>
      </div>
    </section>`));
    career.greet();
    const one = (q) => s.querySelector(q), all = (q) => [...s.querySelectorAll(q)];
    const cards = all('[data-kind]'), passes = all('.pass'), file = one('.file'), go = one('.go'), team = one('.along'), levels = all('[data-hard]');

    // ---- The file on whoever was looked at last ----

    const line = (kind, head, words, more = '') => `<div class="${kind}"><b>${safe(head)}</b> ${safe(words)}${more}</div>`;
    function combo(c, i, looked) {
      const on = MJ.combosOf([c], who, along).length > 0, names = c.mates.map((m) => mates[m].name).join(' and ');
      const pair = looked.kind === 'hero' ? `with ${names}` : `${heroes[c.who].name}, with ${names}`;
      if (career.knows(i)) return `<li class="${on ? 'on' : ''}">${icon(on ? 'burst' : 'check')}<p><b>${safe(c.name)}</b>, ${safe(pair)}. ${safe(c.adds)}</p></li>`;
      return `<li class="unknown">${icon('ask')}<p><b>${safe(heroes[c.who].name)} and ${c.mates.length === 1 ? 'one other' : 'two others'}.</b> ${safe(c.hint)}</p></li>`;
    }
    function drawFile(looked) {
      const { kind, i } = looked, hero = kind === 'hero', p = (hero ? heroes : mates)[i], lacks = free[kind](i) ? '' : `<p class="lacks">${icon('lock')}Joins after ${wait(kind, i).replace(/ (nights?)/, ' more $1')}.</p>`;
      const theirs = combos.map((c, k) => [c, k]).filter(([c]) => (hero ? c.who === i : c.mates.includes(i)));
      const facts = hero
        ? line('gun', p.weapon, p.hits, ` <small>Last rank: ${safe(p.last)}</small>`) + line('does', p.ability, p.does, '<kbd>Q</kbd>') + line('always', 'Always on.', p.always)
        : line('does', p.skill, p.does, along.includes(i) ? `<kbd>${SKILL_KEYS[along.indexOf(i)]}</kbd>` : '') + line('always', 'Always on.', p.buff);
      file.innerHTML = `<div class="who-is">${face(kind, i)}<div><h3>${safe(p.name)}</h3><p>${safe(p.role)}</p>${p.about ? `<p>${safe(p.about)}</p>` : ''}${lacks}</div></div>${facts}
        ${theirs.length ? `<h4>Works well together</h4><ul class="combos">${theirs.map(([c, k]) => combo(c, k, looked)).join('')}</ul>` : ''}`;
    }

    // ---- The team ----

    const seat = (place) => {
      const lack = career.lacking.place(place), i = along[place];
      if (lack) return `<li class="seat shut" title="Opens after ${nights(lack)} more">${icon('lock')}<small>${nights(lack)}</small></li>`;
      if (i === undefined) return `<li class="seat empty">${icon('person')}<small>Free place</small></li>`;
      return `<li><button type="button" class="seat" data-out="${i}" aria-label="${safe(mates[i].name)}. Take them off the team.">${face('mate', i)}<small>${safe(mates[i].call)}</small></button></li>`;
    };
    function draw() {
      const on = MJ.combosOf(combos, who, along);
      on.forEach((c) => career.learn(combos.indexOf(c)));
      cards.forEach((b) => {
        const i = +b.dataset.i, picked = b.dataset.kind === 'hero' ? i === who : along.includes(i);
        b.classList.toggle('picked', picked);
        b.classList.toggle('looked-at', looking.kind === b.dataset.kind && looking.i === i);
        b.setAttribute('aria-pressed', String(picked));
      });
      one('.bench h3 small').textContent = `${along.length} of ${career.places} along`;
      team.innerHTML = `<li class="seat lead${who === null ? ' empty' : ''}">${who === null ? `${icon('person')}<small>Pick one</small>` : `${face('hero', who)}<small>${safe(heroes[who].call)}</small>`}</li>${Array.from({ length: PLACES }, (_, k) => seat(k)).join('')}
        ${on.length ? `<li class="fits">${icon('burst')}${on.map((c) => safe(c.name)).join(', ')}</li>` : ''}`;
      levels.forEach((b, i) => b.setAttribute('aria-checked', String(i === difficulty)));
      one('.hardness p').textContent = MJ.DIFFICULTIES[difficulty][1];
      go.disabled = who === null;
      drawFile(looking);
    }
    const toggle = (i) => {
      if (along.includes(i)) along = along.filter((m) => m !== i);
      else along = [...along, i].slice(-career.places);
    };
    function press(kind, i) {
      looking = { kind, i };
      if (!free[kind](i)) app.play('refuse');
      else { app.play('pick'); if (kind === 'hero') who = i; else toggle(i); }
      draw();
    }
    const start = () => { if (who !== null) app.start({ who, mates: along, difficulty }); };

    cards.forEach((b) => {
      const kind = b.dataset.kind, i = +b.dataset.i;
      b.addEventListener('click', () => press(kind, i));
      // The mouse leafs through the files without picking anybody.
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') drawFile({ kind, i }); });
      b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') drawFile(looking); });
    });
    passes.forEach((b) => b.addEventListener('dblclick', start));
    team.addEventListener('click', (e) => { const out = e.target.closest('[data-out]'); if (out) press('mate', +out.dataset.out); });
    levels.forEach((b, i) => b.addEventListener('click', () => { difficulty = i; app.play('button'); draw(); }));
    go.addEventListener('click', start);
    one('.random').addEventListener('click', () => {
      const any = (list) => list[Math.floor(Math.random() * list.length)], ids = (list, ok) => list.map((_, i) => i).filter(ok);
      who = any(ids(heroes, (i) => free.hero(i) && i !== who));
      along = [];
      while (along.length < career.places) along.push(any(ids(mates, (i) => free.mate(i) && !along.includes(i))));
      looking = { kind: 'hero', i: who };
      app.play('pick');
      draw();
      passes[who].scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    s.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], row = [passes, all('.mate'), levels].find((r) => r.includes(document.activeElement));
      if (step && row) { e.preventDefault(); row[(row.indexOf(document.activeElement) + step + row.length) % row.length].focus(); }
      const b = /^[1-9]$/.test(e.key) && passes[e.key - 1];
      if (b) { b.focus(); press('hero', e.key - 1); }
    });
    draw();
    (who === null ? passes[0] : go).focus({ preventScroll: true });
  };
})();
