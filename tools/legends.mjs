// The four legends, who play like heroes. They go through the same hands as the people; nobody here is real.
import { buildPerson, dressed as parts } from './people.mjs'
import { MEN } from './lib/rot.mjs'
import { reshapeKrampus } from './models/krampus.mjs'
import * as gear from './models/gear.mjs'
import * as legend from './models/legends.mjs'
import { LAYER } from './lib/geo.mjs'

const FUR = { color: 0xa39c92, layer: LAYER.needles }

/** Under the cloak he's red as well, so nothing shows through when he bends. */
const cloaked = (region, p) => (region === 'fur' && p[1] > 0.45 && Math.abs(p[2]) < 0.17 ? 'cloak' : region)

const LEGENDS = {
  jack_frost: {
    parts: [parts(MEN('punk'), /_(Body|Legs|Feet)/), parts(MEN('business'), /Head/, { hair: null })], puff: 0.006, faces: 480, gun: legend.iceLance,
    skirt: { top: 0.54, bottom: 0.16, wide: [0.08, 0.088], flare: [0.15, 0.14], region: 'coat', seg: 10 },
    ink: { face: 0x86bcd6, gloves: 0x86bcd6, coat: 0x4884a8, sleeves: 0x4884a8, vest: 0x365f7a, shirt: 0x8fc2d8, trousers: 0x2f4658, boots: 0x22313d },
    head: [legend.frostHead], gear: [legend.frostShoulders],
  },
  nutcracker: {
    parts: [parts(MEN('business'), /Body/), parts(MEN('swat'), /Legs|Feet/)], puff: 0.013, faces: 420, gun: legend.handCannon, skirt: { top: 0.538, bottom: 0.4, wide: [0.08, 0.092], flare: [0.125, 0.12], region: 'coat', seg: 10 },
    ink: { coat: 0xb0201a, sleeves: 0xb0201a, shirt: 0xb0201a, tie: 0xb0201a, trousers: 0xe4dfd2, pads: 0xd6d0c1, boots: 0x15151a, gloves: 0xe9e4d6 },
    head: [legend.woodenHead], gear: [legend.drillCoat, gear.belt(0xe4dfd2)],
  },
  saint_nick: {
    parts: [parts(MEN('business'), /Body/), parts(MEN('swat'), /Legs|Feet/), parts(MEN('business'), /Head/, { hair: null })], puff: 0.018, faces: 460, gun: legend.minigun, scale: 1.08,
    skirt: { top: 0.54, bottom: 0.26, wide: [0.1, 0.105], flare: [0.14, 0.135], region: 'coat', seg: 10, rows: 3 }, mark: (region, p) => (region === 'coat' && p[1] < 0.3 ? 'trim' : region),
    ink: { face: 0xc99a82, coat: 0xa81a14, sleeves: 0xa81a14, shirt: 0xa81a14, tie: 0xa81a14, trim: 0xe9e5db, trousers: 0x7d1712, pads: 0x8d969d, gloves: 0x2a2622, boots: 0x1c1917 },
    head: [legend.nickHead], gear: [legend.plateArmour, ...legend.pauldrons],
  },
  krampus_turned: {
    parts: [parts(MEN('punk'), /./, { hair: null, sleeves: 'fur', shirt: 'fur', vest: 'fur', coat: 'fur', trousers: 'fur' })], shape: reshapeKrampus, mark: cloaked, puff: 0, faces: 520, scale: 1.15,
    skirt: { top: 0.6, bottom: 0.14, wide: [0.13, 0.14], flare: [0.18, 0.18], region: 'cloak', seg: 10 }, hand: [legend.whip, legend.redLantern],
    ink: { fur: FUR, cloak: 0xc4201a, face: { color: 0x8d7a6b, layer: LAYER.plain }, gloves: 0x5c4c42, boots: 0x2a2420 },
    head: [legend.turnedHead], gear: [legend.mantle],
  },
}

export const legends = (downloads) => Object.entries(LEGENDS).map(([name, l]) => [name, buildPerson(downloads, name, l)])
