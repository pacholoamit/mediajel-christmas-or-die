// What the dead reindeer wear. Rest pose: facing +X, head at 0.52 0.9 0, back at y 0.7.

/** Two antlers, wide and swept forward: one tine is snapped off. */
export const antlers = ({ color }) => (m) => {
  m.ink(color, 'planks', { vary: 0.1 })
  for (const s of [-1, 1]) {
    const beam = [[0.47, 0.935, s * 0.035], [0.4, 1.02, s * 0.115], [0.375, 1.14, s * 0.21], [0.44, 1.26, s * 0.25], [0.54, 1.34, s * 0.215]]
    m.tube(beam, [0.024, 0.02, 0.019, 0.014, 0.002], 4)
    const tine = (from, to, r) => m.rod(from, to, r, 3, { r2: 0.001 })
    tine(beam[0], [0.6, 1.03, s * 0.075], 0.017)
    tine(beam[1], [0.55, 1.13, s * 0.15], 0.016)
    if (s > 0) tine(beam[2], [0.36, 1.32, s * 0.33], 0.015)
    else m.rod(beam[2], [0.37, 1.2, s * 0.255], 0.015, 3, { r2: 0.012, cap: true })
    tine(beam[3], [0.4, 1.4, s * 0.29], 0.012)
  }
}

export const stare = (glow) => (m) => {
  m.ink(0x120b09, 'plain', { vary: 0 })
  for (const s of [-1, 1]) m.lump(0.553, 0.868, s * 0.058, 0.021, { seg: 5, rings: 2 })
  m.ink(glow, 'plain', { glow: 255, vary: 0 })
  for (const s of [-1, 1]) m.lump(0.562, 0.869, s * 0.07, 0.012, { seg: 5, rings: 2 })
}

/** A string of lights it ran through. Most of them still work. */
export const brokenLights = (m) => {
  const wire = [[0.4, 1.02, 0.115], [0.5, 1.05, 0.02], [0.42, 1.09, -0.16], [0.39, 1.0, -0.13], [0.36, 0.86, -0.12], [0.33, 0.72, -0.13]]
  m.ink(0x1c221c, 'plain').line(wire, 0.005, 3)
  const colors = [0xff4030, 0xffc040, 0x50e070, 0x50a0ff]
  wire.slice(1, 5).forEach(([x, y, z], i) => m.ink(colors[i], 'plain', { glow: 230, vary: 0 }).lump(x, y - 0.018, z, 0.015, { seg: 5, rings: 2, squash: 1.3 }))
}

/** Bare ribs on both flanks. */
export const ribs = (m) => {
  m.ink(0xc4b797, 'plain', { vary: 0.1 })
  for (const s of [-1, 1]) for (const x of [-0.06, 0.03, 0.12]) m.tube([[x - 0.01, 0.65, s * 0.095], [x + 0.012, 0.56, s * 0.142], [x + 0.03, 0.45, s * 0.1]], [0.008, 0.013, 0.004], 3)
}
