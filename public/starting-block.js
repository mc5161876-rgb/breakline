import { pieces, piping } from './costume.js'
import { turn, arc, sides, mix } from './street-tailor.js'

function colors({ shirt, pants, trim }) {
  return [
    0x091721,
    shirt,
    pants,
    trim,
    0xd3e5ed,
    0x0a2c41,
    0x202c46,
    0xecfaff,
    0x9ebbc3,
    0xc8dbeb,
    0x0eb4cb,
    pants,
  ]
}

function swimCap(g) {
  // The lower edge curves up at the temples to sit just above each ear.
  function cap(theta, t, pad = 0) {
    const sn = Math.sin(theta),
      cs = Math.cos(theta)
    const edge = 2.22 - 0.596 * cs - 0.491 * sn * sn
    const a = edge * (1 - t)
    const r = Math.sin(a)
    return [16 + (98 + pad) * r * sn, 1679 + (99 + pad) * Math.cos(a), -84 - (121 + pad) * r * cs]
  }
  g.grid(2, 36, 11, (u, v) => cap(turn * u, v), true)
  g.cord(
    1,
    2.7,
    arc(36, (u) => cap(turn * u, 0)),
  )
  for (const s of sides) {
    const seam = (t, c) => cap(t > 0.5 ? Math.PI - s * c : s * c, 1 - Math.abs(2 * t - 1), 1)
    g.cord(
      1,
      2,
      arc(24, (t) => seam(t, 0.68)),
    )
    for (const [tone, angle, from, to, width] of [
      [1, 1.26, 0.05, 0.818, 0.36],
      [3, 1.78, 0.05, 0.763, 0.096],
    ]) {
      const p = (u, v) => cap(s * (angle + u * width + 0.82 * v), mix(from, to, v), 1.5)
      g.grid(tone, 5, 15, p)
    }
  }
}

function goggles(part, bones, female) {
  const g = part()
  if (!female) swimCap(g)
  const x = 16,
    h = female ? 1681 : 1705
  // A curved lens above each eye, a recessed gasket, silicone nose piece
  // and two separately tensioned straps tucked below the hair tie.
  for (const s of sides) {
    const glass = (u, v, pad = 0) => {
      const t = u * turn
      const a = Math.cos(t) * v,
        b = Math.sin(t) * v
      return [x + s * (37 + 29 * a), h + 17.6 * b + 4 * a, -197 - pad + 13 * a + 5 * b + 7 * v * v]
    }
    for (const [slot, r, p] of [
      [0, 1.23, 0],
      [3, 1.13, 4],
      [5, 0.99, 9],
    ]) {
      g.grid(
        slot,
        24,
        2,
        (u, v) => glass(u, r + 0.032 * Math.sin(v * Math.PI), p - 10 + 10 * v),
        true,
      )
      g.grid(slot, 24, 1, (u, v) => glass(u, r - 0.28 * v, p), true)
    }
    g.grid(10, 24, 5, (u, v) => glass(u, v * 0.91, 10 + 5 * (1 - v * v)), true)
    g.cord(
      4,
      1.1,
      arc(9, (u) => glass(0.17 + 0.24 * u, 0.855, 11)),
    )
    g.stud(2, glass(0, 1.12, -7), [s, 0.1, 0.3], 10, 9)
    for (const lane of [1, -1]) {
      const row = [
        [70, h + 4 + lane * 4, -166],
        [85, h + lane * 6, -151],
        [97, h - 9 + lane * 8, -119],
        [101, h - 14 + lane * 12, -86],
        [98, h - 18 + lane * 14, -50],
        [83, h - 20 + lane * 17, female ? 0 : -12],
        [39, h - 24 + lane * 22, female ? 45 + 3 * lane : 33],
        [0, h - 23 + lane * 22, female ? 59 + 2 * lane : 41],
      ]
      piping(
        g,
        lane === 1 ? 1 : 3,
        4,
        row.map(([a, b, c]) => [x + s * (a - Number(female)), b, c]),
        18,
      )
    }
    g.stud(5, [x + 91 * s, h - 2, -139], [s, 0, -0.5], 10, 6)
    g.stud(8, [x + 97 * s, h - 2, -142], [s, 0, -0.5], 5, 3)
  }
  piping(
    g,
    0,
    4.6,
    [
      [x - 11, h - 3, -201],
      [x - 6, h + 3, -204],
      [x, h + 5, -205],
      [x + 6, h + 3, -204],
      [x + 11, h - 3, -201],
    ],
    10,
  )
}

export function swimGear(body, kit) {
  return pieces(body, kit, goggles, colors)
}
