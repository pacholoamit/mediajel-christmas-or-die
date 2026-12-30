// What this browser remembers between games: nights held, and who came along because of them. The rules know nothing of it.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  /** Nights held, over all games together, until each of them joins. In the order of the rules' numbers. */
  MJ.UNLOCKS = {
    places: [0, 5, 12],
    heroes: [0, 0, 0, 14, 10, 4, 0, 0, 26, 18, 22],
    mates: [0, 0, 0, 1, 2, 3, 5, 6, 8, 9, 11, 12, 13, 15, 16, 17, 19, 20, 21, 23, 24],
    /** After the heroes come the legends. They ask for so many nights in one game. */
    legends: [5, 8, 12, 16],
  };
  /** What a night counts on easy, and on everything harder. */
  const EASY_NIGHT = 1, FULL_NIGHT = 2;
  const KEEP = 'christmas-or-die-career', NEVER = Infinity;
  const NEW = { nights: 0, best: 0, combos: [], seen: { heroes: [0, 1, 2, 6, 7], mates: [0, 1, 2], places: 1 }, team: null };

  MJ.createCareer = () => {
    const { places, heroes, mates, legends } = MJ.UNLOCKS;
    let is = structuredClone(NEW);
    // Without storage, as in a private window, it lasts as long as the page.
    try { is = { ...is, ...JSON.parse(localStorage.getItem(KEEP) ?? '{}') }; } catch { /* Then everybody starts anew. */ }
    const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(is)); } catch { /* See above. */ } };

    const isLegend = (i) => i >= heroes.length;
    /** Nights still missing, 0 for somebody who's here. */
    const lacking = {
      hero: (i) => Math.max(0, isLegend(i) ? (legends[i - heroes.length] ?? NEVER) - is.best : heroes[i] - is.nights),
      mate: (i) => Math.max(0, (mates[i] ?? NEVER) - is.nights),
      place: (i) => Math.max(0, (places[i] ?? NEVER) - is.nights),
    };
    const free = (list, lack) => list.map((_, i) => i).filter((i) => lack(i) === 0);
    const here = () => ({ heroes: free([...heroes, ...legends], lacking.hero), mates: free(mates, lacking.mate), places: free(places, lacking.place).length });

    return {
      lacking, isLegend,
      get nights() { return is.nights; },
      get best() { return is.best; },
      get places() { return here().places; },
      get team() { return is.team; },
      remember(team) { is.team = team; save(); },
      /** Another dawn seen. `held` is how many this game has by now. */
      dawn(difficulty, held) { is.nights += difficulty > 0 ? FULL_NIGHT : EASY_NIGHT; is.best = Math.max(is.best, held); save(); },
      knows: (combo) => is.combos.includes(combo),
      learn(combo) { if (!is.combos.includes(combo)) { is.combos.push(combo); save(); } },
      /** Who joined since the crew was last looked at. `greet` puts an end to that. */
      fresh() { const now = here(); return { heroes: now.heroes.filter((i) => !is.seen.heroes.includes(i)), mates: now.mates.filter((i) => !is.seen.mates.includes(i)), places: now.places - is.seen.places }; },
      greet() { is.seen = here(); save(); },
    };
  };
})();
