// Pictograms, cut like stencils: solid shapes with bridges, 24 x 24, in the colour of the text around them.
window.MJ = window.MJ || {};
(() => {
  'use strict';

  const SHAPES = {
    cash: 'M1 6h9v12H1zM14 6h9v12h-9zM11 6h2v3h-2zM11 15h2v3h-2zM12 9.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8z',
    people: 'M8 3a3.4 3.4 0 1 1 0 6.8A3.4 3.4 0 0 1 8 3zM1.5 20v-5.5q0-3.5 3.5-3.5h2.2v9zM8.8 11H11q3.5 0 3.5 3.5V20H8.800zM17 5.500a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400zM16.300 12.300H19q3.500 0 3.500 3.200V20h-6.200z',
    power: 'M13.500 1 4 13.200h6.200zM10.500 23 20 10.800h-6.200z',
    ammo: 'M2 9q0-4.500 2.500-7Q7 4.500 7 9zM2 10.500h5V22H2zM9.500 9q0-4.500 2.500-7 2.500 2.500 2.500 7zM9.500 10.500h5V22h-5zM17 9q0-4.500 2.500-7Q22 4.500 22 9zM17 10.500h5V22h-5z',
    hq: 'M3 2h18v5.500H3zM3 9h18v5.500H3zM3 16h18v6h-7v-3.500h-4V22H3zM5 4v1.500h5V4zM5 11v1.500h5V11z',
    bomb: 'M2 10h8.800v5H2zM13.200 10H22v5h-8.800zM3 16.500h7.800V23H3zM13.200 16.500H21V23h-7.800zM11.500 8.500Q5 8.500 5 5.300 5 3 7.300 3q3.200 0 4.200 5.500zM12.500 8.500Q13 5 15.500 3.500L18.500 1l.8 1.200L16.800 4.500Q19.500 8.500 12.500 8.500z',
    sleigh: 'M2 4h3.500q1 6 6 6H22v5H7Q3 15 2 4zM5 16.500h2V19H5zM15 16.500h2V19h-2zM1.500 20H20q2 0 2-2.500h1.500Q23.500 22 20 22H1.500zM14 3h6v5.500h-6z',
    sell: 'M12 1.500 22.500 12l-4.700 4.700L7.300 6.200 8 1.500zM6.200 7.300l10.500 10.500-4.700 4.700L1.500 12z',
    guard: 'M3 13Q3 3.500 11.200 3v7.500H9V13zM21 13q0-9.500-8.200-10v7.500H15V13zM2 14.500h20V17H2zM6 18.500h12q-1 4-6 4t-6-4z',
    pause: 'M5 3h5v18H5zM14 3h5v18h-5z',
    play: 'M6 2.500 20 12 6 21.500z',
    fast: 'M2 4l9.500 8L2 20zM12.500 4l9.500 8-9.500 8z',
    faster: 'M1 5l6.700 7L1 19zM8.700 5l6.700 7-6.700 7zM16.300 5l6.700 7-6.700 7z',
    sound: 'M2 8h4.500v8H2zM7.800 7.500 13 3v18l-5.200-4.500zM15 8.500q3 3.500 0 7l1.500 1.500q4.500-5 0-10zM18 5.500q5.500 6.500 0 13l1.500 1.500q7-8 0-16z',
    mute: 'M2 8h4.500v8H2zM7.800 7.500 13 3v18l-5.200-4.500zM15.500 8.500 17 7l2.500 3L22 7l1.500 1.500-2.600 3.500 2.600 3.500L22 17l-2.500-3-2.500 3-1.500-1.500 2.600-3.500z',
    menu: 'M3 4h18v4H3zM3 10h18v4H3zM3 16h18v4H3z',
    alert: 'M12 1.500 23 21.500H1zM10.800 8.500v6.500h2.400V8.500zM10.800 16.500v2.500h2.400v-2.500z',
    arrow: 'M12 2 21 13h-6v9H9v-9H3z',
    moon: 'M15 2a10 10 0 1 0 7 15.500A8.500 8.500 0 0 1 15 2z',
    sight: 'M11 1h2v3.100A8 8 0 0 1 19.900 11H23v2h-3.100A8 8 0 0 1 13 19.900V23h-2v-3.100A8 8 0 0 1 4.100 13H1v-2h3.100A8 8 0 0 1 11 4.100zM12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    glasses: 'M4 4h5v4h6V4h5l3 11.500a4.800 4.800 0 1 1-9.500 1.500V13h-3v4A4.800 4.800 0 1 1 1 15.500zM5.700 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM18.300 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    vest: 'M4 2h4.500q0 5 3.500 5t3.500-5H20v5q0 3 2 4v11H2V11q2-1 2-4zM5.500 13v2.500h5V13zM13.500 13v2.500h5V13zM5.500 17.500V20h5v-2.500zM13.500 17.500V20h5v-2.500z',
    coins: 'M2 17h12v2H2zM2 20h12v2H2zM2 14h12v2H2zM16.500 2a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM15.500 4.500v6h2v-6z',
    wrench: 'M16 1.500a6.500 6.500 0 0 0-7 8.700L1.800 17.500a3.300 3.300 0 0 0 4.700 4.700l7.300-7.200a6.500 6.500 0 0 0 8.500-8.200L18.500 10.500l-4-1-1-4 3.800-3.800z',
    gear: 'M12 4.500a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM10.200 1h3.600v3.200h-3.600zM10.200 19.800h3.600V23h-3.600zM1 10.200h3.200v3.600H1zM19.800 10.200H23v3.600h-3.200zM18 3.500 20.500 6l-2.200 2.200-2.500-2.500zM6 3.500l2.200 2.200-2.500 2.500L3.500 6zM20.500 18 18 20.500l-2.200-2.200 2.500-2.500zM3.500 18l2.200-2.200 2.500 2.500L6 20.500z',
    boot: 'M6 2h8v9l7 3.500q2 1 2 3.500H6zM5 19.500h18V22H5z',
    heart: 'M12 22Q1 14 1 8a5.500 5.500 0 0 1 11-1.500A5.500 5.500 0 0 1 23 8q0 6-11 14z',
    eye: 'M12 5q7 0 11 7-4 7-11 7T1 12q4-7 11-7zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 10.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z',
    check: 'M9 20 1.500 12.500 5 9l4 4L19 3l3.500 3.500z',
    bed: 'M1 4h2.500v9H22v7h-2.500v-3h-16v3H1zM5 7.500h4.500V11.500H5zM11 6.500h8q3 0 3 5H11z',
    snow: 'M11 1h2v22h-2zM2 6.200l1-1.700 19 11-1 1.800zM21 4.500l1 1.700-19 11.100-1-1.800zM8 2.500 12 6l4-3.500V5l-4 3.500L8 5zM8 21.500l4-3.500 4 3.500V19l-4-3.500L8 19z',
    flame: 'M12 1q1 4 4.500 7.500Q20 12 20 15.500 20 21 14 23q2.500-3 .5-6.500-1.200-2-2.500-3.500-.500 3-2 4.500Q8 20 9.500 23 4 21 4 15.500 4 12 7 9q.500 2.500 2 3Q8.500 6 12 1z',
    clock: 'M11 2v3.500A6.600 6.600 0 0 0 5.500 11H2A10 10 0 0 1 11 2zM13 2a10 10 0 0 1 9 9h-3.500A6.600 6.600 0 0 0 13 5.500zM2 13h3.500A6.600 6.600 0 0 0 11 18.500V22a10 10 0 0 1-9-9zM22 13a10 10 0 0 1-9 9v-3.500a6.600 6.600 0 0 0 5.500-5.500zM11 7.500h2V11h3v2h-5z',
    plate: 'M2 3h20v18H2zM4.500 5.500V8H7V5.500zM17 5.500V8h2.500V5.500zM4.500 16v2.500H7V16zM17 16v2.500h2.500V16zM9 11h6v2H9z',
    barrel: 'M1 9h15v2.500H1zM1 13h15v2.500H1zM17.500 7H23v10h-5.500zM3 5h3.500v2.500H3zM8 5h3.500v2.500H8z',
    burst: 'M12 8.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM4.500 2.500a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM19.500 2.500a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM4.500 17a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM19.500 17a2.300 2.300 0 1 1 0 4.600 2.300 2.300 0 0 1 0-4.600zM11 1h2v4.500h-2zM11 18.500h2V23h-2zM1 11h4.500v2H1zM18.500 11H23v2h-4.500z',
    hat: 'M2 17.500h20V22H2zM4 16Q5 5 14 3q6 2 6.500 9.500a2.300 2.300 0 1 1-2 .3Q17.500 9 15.500 8q2 4 2 8z',
    dice: 'M2 2h20v20H2zM5.500 5.500V9H9V5.500zM15 5.500V9h3.500V5.500zM10.200 10.200v3.600h3.600v-3.600zM5.500 15v3.500H9V15zM15 15v3.500h3.500V15z',
    person: 'M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM2.500 22q0-8.500 9.500-8.500t9.500 8.500z',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3h2.500v12h-15V10zM9.800 10h4.400V7a2.200 2.200 0 0 0-4.400 0z',
    star: 'M12 1.500l3 7 7.500.7-5.700 5 1.700 7.500L12 17.700l-6.500 4 1.700-7.500-5.700-5 7.500-.7z',
    ask: 'M12 2a6 6 0 0 1 6 6q0 3-4.300 5.700V16h-3.500v-4.200Q14.500 9.500 14.500 8A2.500 2.500 0 0 0 9.500 8H6a6 6 0 0 1 6-6zM10.200 18.200h3.500V22h-3.500z',
    skull: 'M12 1.500q9.500 0 9.500 9 0 4-3 6V19h-3v-2h-2v2h-3v-2h-2v2h-3v-2.500q-3-2-3-6 0-9 9.500-9zM5.500 9.500v4H10v-4zM14 9.500v4h4.500v-4zM5.500 20.500h13V23h-13z',
  };

  /** A string of Christmas lights, some of them dead. Hung every 125 units over `long`. */
  MJ.bulbs = ({ long, sag, bulbs, size }) => {
    const top = size * 2.8, colors = ['#ffb84d', '#e5402e', '#ffdf9e', '#5fae6a'];
    const at = (x) => top + sag * (1 - ((x % 250) / 125 - 1) ** 2), steps = Math.ceil(long / 12.5);
    const wire = Array.from({ length: steps + 1 }, (_, i) => `${i ? 'L' : 'M'}${i * 12.5} ${at(Math.min(i * 12.5, long - 0.1)).toFixed(1)}`).join('');
    const lamps = Array.from({ length: bulbs }, (_, i) => {
      const x = (i + 0.5) * long / bulbs, y = at(x), dead = [2, 5, 6, 11, 15, 16, 21].includes(i), low = y + size * 2.4;
      const lamp = `<ellipse class="${dead ? 'dead' : 'lit'}" cx="${x}" cy="${low}" rx="${size}" ry="${size * 1.5}" fill="${dead ? '#2c2a27' : colors[i % 4]}"/>`;
      return `${dead ? '' : `<circle class="glow" cx="${x}" cy="${low}" r="${size * 3.4}" fill="${colors[i % 4]}" opacity=".22"/>`}<path d="M${x - size / 2} ${y}h${size}v${size}h-${size}z" fill="#171310"/>${lamp}`;
    }).join('');
    return `<svg class="bulbs" viewBox="0 0 ${long} ${top + sag + size * 5}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="${wire}" fill="none" stroke="#171310" stroke-width="${size * 0.6}"/>${lamps}</svg>`;
  };

  /** Gifts in the order of `gift_at` in world.blood. */
  const GIFT_ICONS = ['flame', 'clock', 'plate', 'barrel', 'burst', 'cash', 'hat', 'bed', 'snow', 'power', 'sleigh', 'moon'];
  /** An SVG string. Decorative: the words next to it carry the meaning. */
  MJ.icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${SHAPES[name]}"/></svg>`;

  /** Upgrades in the order of levels.blood: twelve for the town, nine for a hero. Their own ability has no sign of its own. */
  const UPGRADE_ICONS = ['flame', 'fast', 'glasses', 'cash', 'plate', 'ammo', 'bomb', 'coins', 'power', 'burst', 'wrench', 'gear', 'sight', null, 'vest', 'boot', 'clock', 'heart', 'guard', 'eye', 'person'];
  /** Cards are numbered as in cards.blood: the upgrades first, then the gifts. Null where a hero stands for it. */
  MJ.isGift = (id) => id >= UPGRADE_ICONS.length;
  MJ.cardIcon = (id) => (MJ.isGift(id) ? GIFT_ICONS[id - UPGRADE_ICONS.length] ?? 'cash' : UPGRADE_ICONS[id]);

  /** Punched holes for ranks taken, the ones that come next ringed, and small ranks beyond the last hole as a number. */
  MJ.ranks = (taken, most, brings = 1) => `<span class="holes" aria-hidden="true">${Array.from({ length: most }, (_, k) => `<i class="${k < taken ? 'out' : k < taken + brings ? 'next' : ''}"></i>`).join('')}${taken > most ? `<b>+${taken - most}</b>` : ''}</span>`;
})();
