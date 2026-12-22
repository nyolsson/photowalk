export default {
  'the-keyhole'(add, THREE) {
    // The aperture casts its light from (0.52, 1.46, -40) towards the beach.
    // Trace the lower edge through patches of salt mist above the wash.
    let seed = 40613
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
    const spread = () => rand() + rand() + rand() - 1.5
    for (const [depth, side, lift, extent] of [
      [25.7, -.47, -.28, 1.7], [29.1, .42, -.17, 1.55],
      [32.8, -.56, .08, 1.75], [35.2, .46, -.34, 1.25], [37.1, .12, .39, 1.14]
    ]) {
      for (let i = 0; i < 96; i++) {
        const offset = extent * spread()
        const d = depth + offset, run = 40 - d
        const x = .52 - .122 * run + side + .57 * spread()
        const y = 1.46 - .031 * run + lift + .39 * spread() + .12 * Math.sin(2 * offset)
        if (y < .27) continue
        if (i < 22) {
          const r = .075 + .114 * rand()
          add([x, y, -d], [1.15 * r, .68 * r, 1.5 * r],
            [1, .68 + .12 * rand(), .34], .018 + .016 * rand())
        } else {
          // Keep finer, backlit droplets below the animated spray pass.
          const r = .006 + .013 * rand() ** 2
          add([x, y, -d], [r, r, r], [1, .88, .58], .13 + .29 * rand())
        }
      }
    }
  },
  'the-golden-path'(add, THREE) {
    // park.js subtracts the 1.41 m eye height. Follow the same low sun
    // through gaps in the trees, beyond the last walkable lamp standard.
    let seed = 81052
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
    const spread = () => rand() + rand() + rand() - 1.5
    for (const [depth, lateral, reach] of [
      [52, -2.05, 3.4], [61, .55, 6.7], [72, -1.18, 5.9], [88, .14, 7.35]
    ]) {
      for (let i = 0; i < 145; i++) {
        const d = depth + spread() * 4.3
        const h = .35 + reach * rand()
        const y = h - 1.41
        const x = -.053 * d + .282 * (.107 * d - y) + lateral + spread() * 1.55
        if (i < 34) {
          const r = .19 + .32 * rand()
          add([x, y, -d], [r, Math.min(h * .46, r * .87), r * 2.15],
            [1, .644 + .093 * rand(), .31], .016 + .015 * rand())
        } else {
          const r = .01 + .025 * rand() ** 2
          add([x, y, -d], [r, r, r], [1, .849, .521], .18 + .36 * rand())
        }
      }
    }
  }
}
