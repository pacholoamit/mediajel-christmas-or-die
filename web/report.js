// The statistics once HQ has fallen: how far it went, what stopped the swarm, and who joins because of it.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const { icon } = MJ;
  /** Rows in the list of what stopped them, bars that still have room for their number, bars with a gap between them, names of newcomers, and power-ups in their full size. */
  const CAUSES = 5, ROOMY = 12, GAPS = 40, NAMES = 5, LARGE = 20;
  const many = (n) => Math.round(n).toLocaleString('en-US');
  const times = (n) => (n === 1 ? 'once' : `${many(n)} times`);

  const factsOf = (report, s, seconds) => [
    ['Score', many(report.score)], ['Nights held', many(report.held)],
    ['Zombies stopped', many(report.stopped)], ['Bosses beaten', many(report.bosses)],
    ['Level reached', s.level], ['Time played', MJ.words.clock(seconds)],
    ['Money earned', MJ.words.money(report.earned)], ['Shots fired', many(report.shots)],
    ['Buildings lost', many(report.lost)], ['People lost', many(report.lostPeople)],
  ];

  /** One bar for every night, with what happened in it as words. */
  function barsOf({ nights }, history, safe) {
    const most = Math.max(1, ...nights.map((n) => n.stopped)), roomy = nights.length <= ROOMY, every = roomy ? 1 : 5 * Math.ceil(nights.length / GAPS);
    return nights.map((n, i) => {
      const { cards = [], boss } = history[i] ?? {}, picked = cards.length ? ` Then picked: ${cards.map((c) => c.name).join(', ')}.` : '';
      const about = safe(`Night ${n.day}: ${many(n.stopped)} stopped, ${many(n.lost)} buildings lost.${picked}`);
      return `<li title="${about}" class="${boss ? 'boss' : ''}">${roomy ? `<b>${many(n.stopped)}</b>` : ''}<i style="height:${(n.stopped / most * 100).toFixed(1)}%"></i><small>${n.day % every === 0 ? n.day : ''}</small><span class="unseen">${about}</span></li>`;
    }).join('');
  }

  function causesOf({ sources }, safe) {
    const causes = sources.filter((c) => c.stopped > 0).sort((a, b) => b.stopped - a.stopped).slice(0, CAUSES);
    const row = (c) => `<li style="--share:${(c.stopped / causes[0].stopped * 100).toFixed(1)}%"><span>${safe(c.name)}</span><span>${many(c.stopped)}</span></li>`;
    return causes.map(row).join('') || '<li><span>Nothing yet</span></li>';
  }

  /** Every power-up taken and how often: the town's and the hero's from the rules, the gifts from the mornings. */
  function takenOf({ town, players: [mine] }, history) {
    const taken = town.map((rank, i) => ({ i, rank: rank + mine.ranks[i] })).filter((u) => u.rank > 0);
    for (const { id } of history.flatMap((n) => n.cards).filter((c) => MJ.isGift(c.id))) {
      const had = taken.find((u) => u.i === id);
      if (had) had.rank++;
      else taken.push({ i: id, rank: 1 });
    }
    return taken;
  }

  /** Who joins because of this game. A long list ends in a number. */
  function newcomersOf({ career, heroes, mates }) {
    const fresh = career.fresh(), names = [...fresh.heroes.map((i) => heroes[i]?.name), ...fresh.mates.map((i) => mates[i]?.name)].filter(Boolean);
    if (fresh.places > 0) names.push('room for one more contractor');
    const more = names.length - NAMES;
    if (more > 1) names.splice(NAMES, more, `and ${more} more`);
    return names;
  }

  /** Only what happened: nobody needs to read that they did something 0 times. */
  const deedsOf = (mine, ability) => [
    `stopped ${many(mine.stopped)}`, mine.abilities && `used ${ability} ${times(mine.abilities)}`, mine.downs && `was knocked out ${times(mine.downs)}`,
  ].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');

  /** `report` comes from the rules, `history` has the gift and the boss of every night, `s` is how the town stood. */
  MJ.reportScreen = (app, { el, safe, show, leaves }, { day, date, s, seconds, report, history }) => {
    const { heroes, mates, team } = app, [mine] = report.players, hero = heroes[mine.who];
    const taken = takenOf(report, history), names = newcomersOf(app), along = team.mates.map((i) => mates[i].name).join(', ');
    const chip = ({ i, rank }) => { const { name } = app.card(i); return `<li title="${safe(name)}">${icon(MJ.cardIcon(i) ?? 'star')}<span class="unseen">${safe(name)},</span>${rank}</li>`; };
    const root = show(el(`<section class="end lost">
      <div class="bay shut" data-day="${(day - 1) % 7}"><div class="inside"></div>${leaves(day)}</div>
      <div class="report${taken.length > LARGE ? ' long' : ''}"><div class="story">
        <h2>HQ fell on day ${day}</h2>
        <p>${date} December, ${s.time >= MJ.DUSK ? 'after dark' : 'before dusk'}, on ${MJ.DIFFICULTIES[team.difficulty][0].toLowerCase()}. ${safe(hero.name)} ${deedsOf(mine, safe(hero.ability))}.${along ? ` Along: ${safe(along)}.` : ''}</p>
        <dl>${factsOf(report, s, seconds).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        <div class="charts">
          <div><h3>Stopped, night by night</h3><ol class="bars${report.nights.length > GAPS ? ' dense' : ''}">${barsOf(report, history, safe)}</ol></div>
          <div><h3>What stopped them</h3><ol class="causes">${causesOf(report, safe)}</ol></div>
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
