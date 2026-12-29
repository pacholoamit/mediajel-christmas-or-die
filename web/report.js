// The statistics once HQ has fallen: how far it went, what stopped the swarm, and who joins because of it.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { icon } = MJ;
  /** Rows in the list of what stopped them, bars that still have room for their number, and names of newcomers. */
  const CAUSES = 5, ROOMY = 12, NAMES = 5;
  const many = (n) => Math.round(n).toLocaleString('en-US');
  const times = (n) => (n === 1 ? 'once' : `${many(n)} times`);

  /** `report` comes from the rules, `history` has the gift and the boss of every night, `s` is how the town stood. */
  MJ.reportScreen = (app, { el, safe, show, leaves }, { day, date, s, seconds, report, history }) => {
    const { career, heroes, mates, team } = app, fresh = career.fresh(), [mine] = report.players, hero = heroes[mine.who];
    const facts = [
      ['Score', many(report.score)], ['Nights held', many(report.held)],
      ['Zombies stopped', many(report.stopped)], ['Bosses beaten', many(report.bosses)],
      ['Level reached', s.level], ['Time played', MJ.words.clock(seconds)],
      ['Money earned', MJ.words.money(report.earned)], ['Shots fired', many(report.shots)],
      ['Buildings lost', many(report.lost)], ['People lost', many(report.lostPeople)],
    ];

    const most = Math.max(1, ...report.nights.map((n) => n.stopped)), roomy = report.nights.length <= ROOMY;
    const bar = (n, i) => {
      const { cards = [], boss } = history[i] ?? {}, about = `Night ${n.day}: ${many(n.stopped)} stopped, ${many(n.lost)} buildings lost.${cards.length ? ` Then picked: ${cards.map((c) => c.name).join(', ')}.` : ''}`;
      return `<li title="${safe(about)}" class="${boss ? 'boss' : ''}">${roomy ? `<b>${many(n.stopped)}</b>` : ''}<i style="height:${(n.stopped / most * 100).toFixed(1)}%"></i><small>${roomy || n.day % 5 === 0 ? n.day : ''}</small><span class="unseen">${safe(about)}</span></li>`;
    };
    const causes = report.sources.filter((c) => c.stopped > 0).sort((a, b) => b.stopped - a.stopped).slice(0, CAUSES);
    const cause = (c) => `<li style="--share:${(c.stopped / causes[0].stopped * 100).toFixed(1)}%"><span>${safe(c.name)}</span><span>${many(c.stopped)}</span></li>`;
    const taken = report.town.map((rank, i) => ({ i, rank: rank + mine.ranks[i] })).filter((u) => u.rank > 0);
    for (const { id } of history.flatMap((n) => n.cards)) if (MJ.isGift(id)) { const had = taken.find((u) => u.i === id); if (had) had.rank++; else taken.push({ i: id, rank: 1 }); }
    const chip = ({ i, rank }) => { const { name } = app.card(i); return `<li title="${safe(name)}">${icon(MJ.cardIcon(i) ?? 'star')}<span class="unseen">${safe(name)},</span>${rank}</li>`; };

    const names = [...fresh.heroes.map((i) => heroes[i]?.name), ...fresh.mates.map((i) => mates[i]?.name)].filter(Boolean);
    if (fresh.places > 0) names.push('room for one more contractor');
    // Only what happened: nobody needs to read that they did something 0 times.
    const deeds = [`stopped ${many(mine.stopped)}`, mine.abilities && `used ${safe(hero.ability)} ${times(mine.abilities)}`, mine.downs && `was knocked out ${times(mine.downs)}`].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const more = names.length - NAMES;
    if (more > 1) names.splice(NAMES, more, `and ${more} more`);
    const along = team.mates.map((i) => mates[i].name).join(', ');
    const root = show(el(`<section class="end lost">
      <div class="bay shut" data-day="${(day - 1) % 7}"><div class="inside"></div>${leaves(day)}</div>
      <div class="report"><div class="story">
        <h2>HQ fell on day ${day}</h2>
        <p>${date} December, ${s.time >= MJ.DUSK ? 'after dark' : 'before dusk'}, on ${MJ.DIFFICULTIES[team.difficulty][0].toLowerCase()}. ${safe(hero.name)} ${deeds}.${along ? ` Along: ${safe(along)}.` : ''}</p>
        <dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <div class="charts">
          <div><h3>Stopped, night by night</h3><ol class="bars">${report.nights.map(bar).join('')}</ol></div>
          <div><h3>What stopped them</h3><ol class="causes">${causes.map(cause).join('') || '<li><span>Nothing yet</span></li>'}</ol></div>
        </div>
        ${taken.length ? `<ul class="taken" aria-label="Power-ups taken">${taken.map(chip).join('')}</ul>` : ''}
        ${names.length ? `<p class="joined">${icon('person')}<span><b>New on the crew board:</b> ${names.map(safe).join(', ')}.</span></p>` : ''}</div>
        <div class="row"><button type="button" class="go again">Play again</button><button type="button" class="other">Choose another crew</button></div>
      </div>
    </section>`), '.again');
    root.querySelector('.again').addEventListener('click', () => app.start(team));
    root.querySelector('.other').addEventListener('click', () => app.toCrew());
  };
})();
