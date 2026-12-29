// The gun drone: four rotors, a lamp for an eye and a barrel underneath. Drawn round its middle, facing +X.
export function drone(m) {
  m.ink(0x2b3036, 'paint').box(0, -0.035, 0, 0.2, 0.06, 0.12, { skip: '', taper: 0.8 })
  m.ink(0xc8452a, 'paint').box(-0.02, 0.025, 0, 0.1, 0.014, 0.07)
  m.ink(0x4af0d8, 'plain', { glow: 255, vary: 0 }).rod([0.088, -0.008, 0], [0.102, -0.008, 0], 0.022, 7, { cap: true })
  m.ink(0x16181b, 'paint').rod([0.02, -0.055, 0], [0.17, -0.06, 0], 0.012, 5, { cap: true }).box(0, -0.066, 0, 0.07, 0.034, 0.035, { skip: 'Y' })
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const [cx, cz] = [x * 0.155, z * 0.155]
      m.ink(0x3a4047, 'paint').rod([x * 0.07, 0, z * 0.04], [cx, 0.012, cz], 0.011, 4)
      m.ink(0x1b1d20, 'paint').cyl(cx, -0.008, cz, 0.02, 0.04, 6)
      // A dark guard ring with two blades in it
      m.ink(0x24282d, 'paint').at({ x: cx, y: 0.018, z: cz }, () => m.lathe([{ y: 0, r: 0.092 }, { y: 0.02, r: 0.096 }, { y: 0.021, r: 0.084 }, { y: 0.002, r: 0.082 }], 9, { cap: false }))
      m.ink(0x8d969c, 'paint', { vary: 0 }).at({ x: cx, y: 0.036, z: cz, ry: x + z * 0.6 }, () => {
        for (const ry of [0, Math.PI / 2]) m.at({ ry }, () => m.box(0, 0, 0, 0.16, 0.005, 0.02, { skip: 'xXzZ' }))
      })
      m.ink(x > 0 ? 0x4af0d8 : 0xff5038, 'plain', { glow: 220, vary: 0 }).lump(cx, -0.012, cz, 0.011, { seg: 5, rings: 2 })
    }
  }
}
