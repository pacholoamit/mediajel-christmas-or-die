// How each hero looks above the shoulders: hair, face, glasses and neckline in the game's own simple style, after the
// team's public staff photos (black and white, so the colours are chosen to fit). Heights are above the chin, angles
// in degrees from the face towards the right shoulder (+Z).
import { head, highNeck, neckline, shirtCollar } from './models/heads.mjs'

/** A value that changes with the angle: [[degrees, value], ...]. One-sided lists hold for both sides. */
const along = (list) => (angle) => {
  const both = list.some(([a]) => a < 0)
  const a = both ? angle : Math.abs(angle)
  const i = list.findIndex(([d]) => d >= a)
  if (i < 0) return list[list.length - 1][1]
  if (i === 0) return list[0][1]
  const [[d0, v0], [d1, v1]] = [list[i - 1], list[i]]
  return v0 + ((v1 - v0) * (a - d0)) / (d1 - d0)
}

const LONG = [[0, 0.123], [20, 0.12], [42, 0.111], [66, 0.09], [92, 0.09], [180, 0.09]]

/** Long hair: how low it ends in front of the right and left shoulder, on the shoulders and down the back. */
const ends = (right, left, back, side = 0.768) => along([[-180, back], [-152, back + 0.006], [-122, side], [-96, left + 0.02], [-80, left + 0.002], [-64, left], [-50, left + 0.012], [50, right + 0.012], [64, right], [80, right + 0.002], [96, right + 0.02], [122, side], [152, back + 0.006], [180, back]])

/** The hairline of long hair: an arch, highest at the parting, that comes down past the temples on both sides. */
const swept = (part, high = 0.134) => (angle) => {
  if (Math.abs(angle) >= 64) return 0.085
  const reach = angle > part ? 64 - part : 64 + part
  return 0.085 + (high - 0.085) * Math.sqrt(1 - (Math.abs(angle - part) / reach) ** 1.75)
}

/** Thickness of long hair: nothing at the hairline over the forehead, `side` over the ears and `top` at the crown. */
const full = (side, top) => (angle, k) => {
  const start = side * Math.min(1, Math.max(0, (Math.abs(angle) - 34) / 26))
  return start + (top - start) * Math.min(1, k * 2.4)
}

/** Short hair: close at the sides, `top` thick above the forehead, with a rough surface. */
const short = (side, top, rough) => (angle, k) => {
  const above = Math.min(1, Math.max(0, (72 - Math.abs(angle)) / 24))
  return (side + (top - side) * above) * Math.min(1, 0.1 + k * 2.8) + rough * Math.sin(angle * 0.9 + k * 7) * Math.min(1, k * 4)
}

const FULL_BEARD = [-74, -58, -42, -26, -12, 0, 12, 26, 42, 58, 74]

const LOOKS = {
  // Light brown wavy hair, swept over to the right from a high forehead, with a curl over the ear; short beard; polo
  jake: {
    face: { skin: 0xcfa18e, eyes: 0x4f6672, brow: 0x6d543c, lips: 0xa4665a, thin: 0.85, smile: 0.0022, arch: 0.001, shape: { wide: 0.97, jaw: 1.06, long: 1.05 } }, ears: true,
    hair: {
      color: 0x5a4630, root: 0x67523a, tip: 0x463626, streak: 0.17, rows: 6,
      line: along([[-180, 0.03], [-122, 0.034], [-96, 0.088], [-80, 0.086], [-64, 0.082], [-42, 0.126], [-26, 0.137], [0, 0.135], [12, 0.134], [26, 0.132], [42, 0.122], [64, 0.086], [80, 0.066], [96, 0.056], [122, 0.034], [180, 0.03]]),
      bulk: (a, k) => {
        const right = Math.min(1, Math.max(0, (a + 40) / 70)) * (Math.abs(a) < 120 ? 1 : 0.4)
        const crest = Math.sin(Math.min(1, k * 1.35 + 0.08) * Math.PI)
        return 0.004 + 0.008 * Math.min(1, k * 3) + right * (0.013 * crest + (a > 55 ? 0.009 : 0)) + 0.0025 * Math.sin(k * 10 + a * 0.06)
      },
      
    },
    beard: { color: 0x57432f, angles: FULL_BEARD, top: along([[0, 0.0265], [12, 0.027], [26, 0.033], [42, 0.041], [58, 0.05], [74, 0.076]]), low: along([[0, -0.004], [42, -0.001], [74, 0.024]]), thick: 0.0048, moustache: true },
    neck: [neckline({ top: 0xdcdad2, skin: 0xcfa18e, deep: 0.725, lapel: 0x7c1a16 }), shirtCollar(0xe6e4dc, { point: 0.024 })],
  },
  // Very long, straight, nearly black hair swept over the left shoulder from a side parting; V-neck
  sadie: {
    face: { skin: 0xcfa18d, eyes: 0x5c7476, brow: 0x241a17, lips: 0xa84c4c, arch: 0.0036, blush: 0.12, smile: 0.0052, teeth: true, lash: 0x17100e, shape: { wide: 0.96, jaw: 0.95, long: 1.02 } },
    hair: {
      color: 0x1d1819, root: 0x231c1c, tip: 0x181415, streak: 0.2, line: swept(26), part: 26, partColumn: 26, bulk: full(0.0115, 0.017),
      end: ends(0.7, 0.585, 0.6), over: 0.1, drops: 7, swell: (k) => 0.003 * k,
    },
    neck: [neckline({ top: 0x1d1e23, skin: 0xcfa18d, deep: 0.69, lapel: 0x1c2f5a })],
  },
  // Short, rough brown hair, full short beard going grey at the chin, open-collar shirt
  dana: {
    face: { skin: 0xcc9b82, eyes: 0x4c5a5c, brow: 0x54402f, lips: 0x9c5c4e, thin: 1, blush: 0.14, smile: 0.0045, teeth: true, shape: { wide: 1.02, jaw: 1.12, long: 1.03 } }, ears: true,
    hair: {
      color: 0x5c4938, root: 0x6d5946, tip: 0x584a3e, streak: 0.2, rows: 6,
      line: along([[0, 0.129], [12, 0.13], [26, 0.134], [42, 0.124], [64, 0.082], [80, 0.076], [96, 0.092], [122, 0.05], [180, 0.036]]),
      bulk: short(0.004, 0.0125, 0.002),
      tufts: [[-16, 0.3, 0.011, 0.1], [0, 0.32, 0.012, 0.1], [16, 0.3, 0.011, 0.1], [-34, 0.36, 0.011, 0], [34, 0.36, 0.011, 0]],
    },
    beard: { color: 0x4f3d30, chin: 0x7a6c60, angles: FULL_BEARD, top: along([[0, 0.025], [12, 0.026], [26, 0.034], [42, 0.043], [58, 0.052], [74, 0.076]]), low: along([[0, -0.005], [42, -0.002], [74, 0.022]]), thick: 0.0056, moustache: true },
    neck: [neckline({ top: 0x8fa0b2, skin: 0xcc9b82, deep: 0.715 }), shirtCollar(0x9fb0c2, { point: 0.026 })],
  },
  // Long black hair, full round the face, black roll-neck
  jenny: {
    face: { skin: 0xd0a48d, eyes: 0x211613, brow: 0x1d1614, lips: 0xaa524c, blush: 0.12, arch: 0.0012, smile: 0.0055, teeth: true, lash: 0x130e0d, shape: { wide: 1.01, jaw: 0.99, long: 0.98 } },
    hair: {
      color: 0x19151a, root: 0x201b20, tip: 0x141114, streak: 0.2, line: swept(-18), part: -18, partColumn: -12, bulk: full(0.0135, 0.0185),
      end: ends(0.655, 0.63, 0.645), over: 0.095, wave: [0.0035, 9], swell: (k) => 0.006 * k, drops: 7,
    },
    neck: [neckline({ top: 0x18181c, lapel: 0x4c2760 }), highNeck(0x1a1a1f)],
  },
  // Blonde, straight, chin-length bob, tucked back on the left; white high neck under a dark lapel
  cortney: {
    face: { skin: 0xca9d89, eyes: 0x56737c, brow: 0x86674a, lips: 0xb05a50, thin: 0.85, blush: 0.12, smile: 0.0055, teeth: true, shape: { wide: 0.98, jaw: 0.96, long: 1.03 } },
    hair: {
      color: 0xa18459, root: 0x7f6442, tip: 0xb89c6c, streak: 0.12, line: swept(-14, 0.133), part: -14, partColumn: -12, bulk: full(0.0115, 0.0155),
      end: along([[-180, 0.797], [-122, 0.79], [-64, 0.787], [-50, 0.79], [50, 0.779], [64, 0.776], [122, 0.785], [180, 0.795]]), swell: (k) => 0.0055 * Math.sin(k * 2.2), drops: 5,
    },
    neck: [neckline({ top: 0xeceae4, wide: 1.1, lapel: 0x25272d }), highNeck(0xefede7, { rise: 0.783, fold: false })],
  },
  // Big light waves to the shoulders with dark roots
  megan: {
    face: { skin: 0xd8ae9d, eyes: 0x33251f, brow: 0x5a4334, lips: 0xb0605a, blush: 0.14, lash: 0x150f0d, arch: 0.0016, smile: 0.0035, shape: { wide: 1.01, jaw: 0.98, long: 0.97 } },
    hair: {
      color: 0x725a40, root: 0x2c201a, tip: 0xc7a677, streak: 0.24, rows: 6, line: swept(-12, 0.137), part: -12, partColumn: -12,
      bulk: (a, k) => full(0.0245, 0.0245)(a, k) + 0.002 * Math.sin(a * 0.12 + k * 6) * Math.min(1, k * 3),
      end: ends(0.7, 0.692, 0.715), over: 0.045, wave: [0.0095, 10], swell: (k) => 0.013 * Math.sin(k * 2.4), drops: 8, spread: 1.12,
    },
    neck: [neckline({ top: 0x2f7f86, skin: 0xd8ae9d, deep: 0.735, lapel: 0x3a8a90 })],
  },
  // Short dark hair standing up in front, rectangular dark-rimmed glasses, goatee, plaid shirt
  ben: {
    face: { skin: 0xd1a18f, eyes: 0x4a5a57, brow: 0x33261f, lips: 0xa8655a, thin: 0.8, blush: 0.13, smile: 0.005, teeth: true, arch: 0.001, shape: { wide: 1.06, jaw: 1.17, long: 1.01 } }, ears: true,
    hair: {
      color: 0x1f1815, root: 0x261d19, tip: 0x2b2420, streak: 0.2, rows: 6,
      line: along([[0, 0.131], [12, 0.132], [26, 0.132], [42, 0.124], [64, 0.08], [80, 0.074], [96, 0.092], [122, 0.05], [180, 0.036]]),
      bulk: short(0.0035, 0.0125, 0.0015),
      tufts: [[-10, 0.26, 0.0115, 0.1], [4, 0.25, 0.012, 0.1], [18, 0.27, 0.0115, 0.1], [-25, 0.29, 0.011, 0], [32, 0.3, 0.011, 0], [-40, 0.34, 0.009, 0], [46, 0.35, 0.009, 0], [-2, 0.42, 0.011, 0], [-18, 0.4, 0.011, 0], [13, 0.41, 0.011, 0]],
    },
    beard: { color: 0x66513f, angles: [-20, -13, -5, 5, 13, 20], top: along([[0, 0.0235], [13, 0.022], [20, 0.019]]), low: along([[0, -0.004], [13, -0.002], [20, 0.007]]), thick: 0.0044 },
    glasses: { color: 0x141517 },
    neck: [neckline({ top: 0x5d6875, skin: 0xd1a18f, deep: 0.735, plaid: [0x2f3843, 0x93a3b5] }), shirtCollar(0x64707e, { point: 0.028, plaid: 0x2f3843 })],
  },
  // Long dark waves that turn out over the shoulders, white open-collar shirt
  hannah: {
    face: { skin: 0xd9af9f, eyes: 0x4a3c32, brow: 0x2c1f1a, lips: 0xa9585a, blush: 0.1, arch: 0.0022, smile: 0.003, shape: { wide: 0.95, jaw: 0.93, long: 1.05 } },
    hair: {
      color: 0x221a19, root: 0x1d1717, tip: 0x2a201d, streak: 0.22, line: swept(14, 0.137), part: 14, partColumn: 12, bulk: full(0.012, 0.0185),
      end: ends(0.685, 0.68, 0.69), over: 0.085, wave: [0.012, 13], swell: (k) => 0.012 * k, drops: 9, spread: 1.08,
    },
    neck: [neckline({ top: 0xeeece6, skin: 0xd9af9f, deep: 0.69, lapel: 0x8a6438 }), shirtCollar(0xf1efea, { point: 0.034, spread: 1.15 })],
  },
}

/** Everything a hero wears from the collar up. */
export const look = (name) => [...LOOKS[name].neck, ...head(LOOKS[name])]
