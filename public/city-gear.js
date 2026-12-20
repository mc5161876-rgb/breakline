import { band, frame, turn } from './street-tailor.js'
import { tab } from './costume.js'

const onyx = 0,
  chalk = 1,
  leather = 2,
  steel = 8,
  gilt = 9,
  enamel = 11

export function businessTones({ pants }, kit) {
  return {
    [onyx]: 0x121418,
    [chalk]: 0xfff2da,
    [leather]: 0x422916,
    [steel]: 0xdee5eb,
    [gilt]: 0xe8bb72,
    [enamel]: kit.suit === 'Standard' ? 0x102330 : pants,
  }
}

// Place a single enamel pin on the flat of each lapel. The local axes
// follow the slope of the two different jackets in their bind poses.
function pin(g, female) {
  const [x, y, z, slope, rise] = female
    ? [-43, 1360, -182, 0.1, 0.6]
    : [-26, 1360, -187, 0.17, 0.36]
  const place = (u, v, d = 0) => [x + u, y + v, z + slope * u + rise * v - d]
  // Bevel the die-cut pin. Its dark outer edge casts a fine contact
  // line on light lapels and the rolled rim still reads on charcoal.
  tab(g, onyx, place, 0, -1, 24, 21, -2.9, 4)
  tab(g, gilt, place, 0, 0, 23, 19, -1.4, 4)
  tab(g, enamel, place, 0, 0, 19, 15, -0.5, 2)
  // Three slashes from the Breakline mark, facing the viewer.
  for (let i = -1; i <= 1; i++) {
    const slash = (u, v, d) => place(4.5 * i + u - v * 0.42, v, d)
    tab(g, gilt, slash, 0, 0, 2.95, 10, 0.6, 0.4)
  }
}

function watch(part, bones, female) {
  const g = part('RightForeArm')
  const elbow = bones.RightForeArm
  const hand = elbow.map((v, i) => v + (female ? [-145, 131, -277] : [-150, 154, -242])[i])
  const map = frame(elbow, hand)
  const radius = female ? 45 : 51
  band(g, map, chalk, 0.59, 0.717, radius + 2, radius - 2)
  band(g, map, leather, 0.622, 0.694, radius + 3, radius + 2)
  // Double running stitch along both edges of the watch strap.
  for (const t of [0.633, 0.681]) {
    for (let i = 0; i < 28; i++) {
      const stitch = (a) => map(t, (radius + 3.2) * Math.sin(a), (radius + 3.2) * Math.cos(a))
      g.cord(gilt, 0.83, [stitch((turn * i) / 28), stitch((turn * (i + 0.58)) / 28)], 4)
    }
  }
  const face = (x, y, d = 0) => map(0.662 + y / 325, radius + x * 0.32 + d, -16 + x)
  for (const [tone, r, d] of [
    [steel, 21, 5],
    [gilt, 19, 8],
    [onyx, 16, 11],
  ]) {
    g.grid(
      tone,
      18,
      2,
      (u, v, i, j) => {
        const w = j === 2 ? 0 : r
        return face(w * Math.cos(turn * u), w * Math.sin(turn * u), d + (v - 0.5) * 6)
      },
      true,
    )
  }
  for (let i = 0; i < 12; i++) {
    const a = (turn * i) / 12
    const tick = (r) => face(r * Math.sin(a), r * Math.cos(a), 15)
    g.cord(gilt, 1, [tick(12), tick(15)], 4)
  }
  g.stud(gilt, face(18, 0, 5), [0, 0, 1], 3.6, 6, 8)
  g.ball(gilt, face(0, 0, 16), 2, 2, 2, 8, 4)
  g.cord(chalk, 1.4, [face(-6, 4, 16), face(0, 0, 16), face(9, 7, 16)], 5)
}

export function businessDetails(part, bones, female) {
  pin(part(), female)
  watch(part, bones, female)
}
