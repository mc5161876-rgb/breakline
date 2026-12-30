import { Color } from './three.js'
import { lock, pieces, piping, tab } from './costume.js'
import { arc, cut, frame, mix, turn, sides } from './street-tailor.js'

// Two costumes made for this game. Both cover the whole head, so neither has a face of its own.
export function guestGear(body, kit) {
  if (kit.role === 'Beekeeper') return pieces(body, kit, beekeeper, beeColors)
  if (kit.role === 'BoxKnight') return pieces(body, kit, knight, knightColors)
  return []
}

// A closed surface around the head: rows of [height, centre x, centre z, radius x, radius z].
// A higher power gives squarer corners.
function shell(g, tone, rows, n = 40, power = 1) {
  g.grid(tone, n, rows.length - 1, (u, v, i, j) => ring(rows[j], u * turn, power), true)
}
function ring([h, x, z, w, d], a, power = 1, out = 0) {
  const s = Math.sin(a),
    c = Math.cos(a)
  const bend = (t) => Math.sign(t) * Math.abs(t) ** power
  return [x + bend(s) * (w + out), h, z - bend(c) * (d + out)]
}

function beeColors({ shirt, pants, trim }) {
  return [
    0x1b1d1c,
    shirt,
    pants,
    trim,
    0x6b4a2c,
    0x4a4e49,
    0xd9b878,
    0xb98f4c,
    0xaab0b4,
    0xc98a3a,
    0xffb52e,
    0x15120f,
    0xd9b878,
    0xe8cf98,
    0xc29d5b,
    0xead9ae,
    0xffa726,
    new Color(shirt).multiplyScalar(0.8),
    0xf2b632,
    0x1c1712,
  ]
}

function beekeeper(part) {
  const g = part()
  const x = 24,
    z = -112
  // The veil hangs from the brim and gathers into a drawstring at the collar.
  const veil = [
    [1447, x - 8, z + 52, 118, 118],
    [1468, x - 4, z + 36, 134, 136],
    [1510, x, z + 12, 153, 161],
    [1580, x, z + 2, 164, 176],
    [1660, x, z, 164, 176],
    [1738, x, z, 158, 168],
  ]
  shell(g, 0, veil)
  for (let i = 0; i < 40; i++)
    g.cord(5, 1.1, veil.map((row) => ring(row, (i / 40) * turn, 1, 1)), 4)
  const level = (h) => {
    let i = 1
    while (i < veil.length - 1 && h > veil[i][0]) i++
    const f = (h - veil[i - 1][0]) / (veil[i][0] - veil[i - 1][0])
    return veil[i].map((v, k) => mix(veil[i - 1][k], v, f))
  }
  for (let h = 1488; h < 1735; h += 19)
    g.cord(5, 1.1, arc(40, (t) => ring(level(h), t * turn, 1, 1)), 4)
  // Four canvas stays, and the gathered hem.
  for (const a of [0.22, 0.78, 0.5, 0])
    if (a) piping(g, 1, 6, veil.map((row) => ring(row, a * turn, 1, 3)), 16)
  g.cord(1, 13, arc(40, (t) => ring([1450 + 3 * Math.sin(t * turn * 13), x - 8, z + 52, 119, 119], t * turn, 1, 3)), 8)
  g.cord(3, 4.5, arc(40, (t) => ring([1466, x - 5, z + 38, 133, 135], t * turn, 1, 4)))
  // Woven brim, dipped at the front, with a bound edge and a domed crown.
  const brim = (a, r, lift = 0) => {
    const dip = 16 * Math.max(0, Math.cos(a)) ** 2 + 5 * Math.sin(a * 2 + 0.6)
    const f = (r - 112) / 128
    return [x + Math.sin(a) * r, 1752 - f * (14 + dip) + lift, z - Math.cos(a) * r * 1.03]
  }
  for (const lift of [0, 9])
    g.grid(6, 56, 6, (u, v) => brim(u * turn, mix(100, 240, v), lift - 4 * v), true)
  for (const r of [134, 156, 178, 200, 222])
    g.cord(7, 2, arc(56, (t) => brim(t * turn, r, 9)), 4)
  g.cord(4, 6.5, arc(56, (t) => brim(t * turn, 240, 3)), 8)
  const crown = [
    [1748, x, z, 118, 122],
    [1790, x, z, 114, 118],
    [1828, x, z, 106, 110],
    [1853, x, z, 87, 91],
    [1866, x, z, 52, 56],
    [1869, x, z, 2, 2],
  ]
  shell(g, 6, crown, 48)
  for (const [h, r] of [
    [1812, 111],
    [1830, 106.5],
    [1846, 95],
    [1858, 76],
  ])
    g.cord(7, 2, arc(48, (t) => ring([h, x, z, r, r + 4], t * turn)), 4)
  g.grid(3, 48, 1, (u, v) => ring([1757 + 32 * v, x, z, 119 - 2 * v, 123 - 2 * v], u * turn, 1, 3), true)
  // Two bees have already moved in.
  bee(g, [x + 62, 1801, z - 104], [0.5, 0.25, -1])
  bee(g, [x - 168, 1757, z - 92], [-1, 0.1, -0.5])
  // A zip down the front, and a honeycomb patch sewn on the chest.
  const front = cut([
    [1000, 4, -28, 158, 150, 0.1],
    [1120, 4, -34, 172, 156, 0.12],
    [1240, 6, -42, 172, 168, 0.14],
    [1330, 10, -44, 160, 172, 0.16],
    [1400, 12, -42, 130, 152, 0.16],
  ])
  const face = front.face()
  coat(g, front)
  piping(g, 8, 3.4, arc(10, (t) => face(0, mix(990, 1398, t), 6)), 24)
  for (const s of sides) piping(g, 17, 3, arc(10, (t) => face(s * 9, mix(990, 1398, t), 5)), 24)
  const comb = (a, h, d) => face(84 + a, 1285 + h, d + 4)
  for (const [a, h, tone] of [
    [0, 0, 18],
    [31, 0, 3],
    [-31, 0, 3],
    [15.5, 27, 3],
    [-15.5, 27, 18],
    [15.5, -27, 18],
    [-15.5, -27, 3],
  ]) {
    const hex = (r) => (u, v, i, j) => {
      const t = (i / 6) * turn
      const k = [r, r, r * 0.8, 0][j]
      return comb(a + Math.sin(t) * k, h + Math.cos(t) * k, [0, 4, 6, 5][j])
    }
    g.grid(tone, 6, 3, hex(17), true)
  }
  // Leather belt with a hive tool and a jar of honey.
  for (const [h, d] of [
    [1008, 7],
    [1026, 11],
    [1044, 7],
  ])
    g.cord(4, 11, arc(36, (t) => front.around(t * turn, h, d - 6)), 6)
  tab(g, 9, (a, b, d) => face(a, b, d + 8), 0, 1026, 58, 46, 6, 6)
  tab(g, 4, (a, b, d) => face(a, b, d + 8), 0, 1026, 36, 26, 11, 4)
  const jar = front.around(-0.95, 1000, 34)
  g.stud(10, [jar[0], jar[1] - 52, jar[2]], [0, 1, 0], 33, 74, 18)
  g.stud(3, [jar[0], jar[1] + 21, jar[2]], [0, 1, 0], 35, 17, 18)
  g.cord(4, 5, arc(20, (t) => [jar[0] + 36 * Math.sin(t * turn), jar[1] - 8, jar[2] + 36 * Math.cos(t * turn)]))
  const tool = front.around(1.0, 1000, 14)
  g.cord(8, 6, [
    [tool[0], tool[1] + 34, tool[2]],
    [tool[0] + 4, tool[1] - 40, tool[2]],
    [tool[0] + 5, tool[1] - 92, tool[2]],
    [tool[0] + 16, tool[1] - 104, tool[2] - 10],
  ])
}

// The loose top half of the suit, gathered into the belt.
function coat(g, front) {
  const rows = [1000, 1016, 1045, 1075, 1130, 1200, 1270, 1340, 1380, 1408]
  g.grid(
    1,
    56,
    rows.length - 1,
    (u, v, i, j) => {
      const h = rows[j]
      const loose = j > 1 && j < 8 ? 5 * Math.sin(u * turn * 11 + h * 0.013) * Math.max(0, 1 - (h - 1016) / 170) : 0
      return front.around(u * turn, h, 2 + loose)
    },
    true,
  )
}

function bee(g, [x, y, z], facing) {
  const [a, b, c] = facing
  const n = Math.hypot(a, b, c)
  const at = (t) => [x + (a / n) * t, y + (b / n) * t, z + (c / n) * t]
  const [cx, cy, cz] = at(12)
  for (const [d, r, tone] of [
    [-13, 7, 19],
    [-7, 10, 18],
    [0, 11, 19],
    [7, 10.5, 18],
    [14, 8.5, 19],
  ])
    g.ball(tone, [cx + d, cy, cz], 6, r, r, 8, 6)
  for (const s of sides) g.ball(17, [cx - 1, cy + 12, cz + s * 8], 5, 11, 7, 8, 5)
}

const card = 0xb98a54
function knightColors({ shirt, pants, trim }) {
  return [
    0x15110f,
    shirt,
    pants,
    trim,
    card,
    new Color(card).multiplyScalar(0.72),
    0xd8b27c,
    0x2a211c,
    0xc7ccd1,
    0xb98a3a,
    0x9fd8ff,
    0xd9c08a,
    new Color(trim).multiplyScalar(0.55),
    trim,
    new Color(trim).lerp(new Color(0xffffff), 0.18),
    new Color(trim).lerp(new Color(0xffd27a), 0.3),
    0xfff2c4,
    0x8d6438,
    0xe8e2d2,
    0x20344f,
  ]
}

// One side of a box is a flat plane, so marker lines can be drawn on it.
function side(at, right, out) {
  return (a, h, d = 0) => [at[0] + right[0] * a + out[0] * d, at[1] + h, at[2] + right[2] * a + out[2] * d]
}

function knight(part, bones) {
  const g = part()
  const x = 26,
    z = -110,
    w = 141,
    d = 150,
    low = 1512,
    high = 1794
  const square = 0.16
  shell(g, 4, [
    [low, x, z, w + 4, d + 4],
    [low + 40, x, z, w + 1, d + 1],
    [high - 8, x, z, w, d],
    [high, x, z, w - 4, d - 4],
    [high, x, z, 1, 1],
  ], 48, square)
  // The bottom flaps, bent out and a little uneven.
  for (const [angle, tilt] of [
    [0, 30],
    [Math.PI, 22],
    [Math.PI / 2, 34],
    [-Math.PI / 2, 27],
  ]) {
    const out = [Math.sin(angle), 0, -Math.cos(angle)]
    const right = [Math.cos(angle), 0, Math.sin(angle)]
    const reach = Math.abs(out[0]) > 0.5 ? w : d,
      half = (Math.abs(out[0]) > 0.5 ? d : w) - 9
    const plane = side([x + out[0] * reach, low, z + out[2] * reach], right, out)
    g.grid(5, 6, 3, (u, v) => plane((u - 0.5) * 2 * half * (1 - 0.06 * v), 4 - 46 * v + 5 * v * (u - 0.4), 4 + tilt * v))
    g.cord(6, 2.6, arc(6, (u) => plane((u - 0.5) * 1.88 * half, -42 + 5 * (u - 0.4), 4 + tilt)))
  }
  const front = side([x, 1650, z - d], [1, 0, 0], [0, 0, -1])
  // The cut-out for the eyes, with two bright ones looking back.
  tab(g, 5, front, 0, 14, 208, 62, 1, 9)
  tab(g, 0, front, 0, 14, 192, 46, 3, 7)
  for (const s of sides) tab(g, 16, front, s * 44, 13, 24, 27, 7, 9)
  // Marker lines: rivets, breathing holes and a brave little smile.
  for (const s of sides) {
    for (const h of [104, -96]) g.stud(7, front(s * 112, h), [0, 0, -1], 7, 2.5, 10)
    for (let i = 0; i < 3; i++) tab(g, 7, front, s * (74 + i * 15), -47, 5, 36, 2, 2)
  }
  g.cord(7, 3.6, arc(12, (t) => front((t - 0.5) * 74, -62 + 60 * (t - 0.5) ** 2, 2)))
  // "This way up", on both sides of the box.
  for (const s of sides) {
    const wall = side([x + s * w, 1650, z], [0, 0, s], [s, 0, 0])
    for (const a of [-38, 38]) {
      tab(g, 7, wall, a, -18, 15, 72, 2, 2)
      g.cord(7, 5.5, [wall(a - 27, 20, 3), wall(a, 52, 3), wall(a + 27, 20, 3)])
    }
    tab(g, 7, wall, 0, -70, 118, 8, 2, 2)
  }
  // Shiny tape over the top seam and down the front and back.
  const over = [[x, 1748, z - d - 2], [x, high + 2, z - d + 2], [x, high + 3, z], [x, high + 2, z + d - 2], [x, 1748, z + d + 2]]
  g.grid(11, 1, over.length - 1, (u, v, i, j) => [x + (i ? 24 : -24), over[j][1], over[j][2]])
  // A paper plume in a taped-on tube.
  g.stud(5, [x, high - 2, z + 6], [0, 1, 0.1], 17, 34, 14)
  g.cord(3, 4, arc(16, (t) => [x + 18 * Math.sin(t * turn), high + 20, z + 7 + 18 * Math.cos(t * turn)]))
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) / 6
    lock(g, 12 + (i % 4), [
      [x + a * 5, high + 24, z + 8],
      [x + a * 15, high + 82 - 16 * a * a, z - 6 + 9 * (i % 3)],
      [x + a * 30, high + 112 - 30 * a * a, z + 40 + 12 * (i % 3)],
      [x + a * 40, high + 88 - 40 * a * a, z + 104 + 12 * (i % 2)],
      [x + a * 42, high + 28 - 34 * a * a, z + 148 + 8 * (i % 2)],
    ], 15, 6, [0, 1, -0.4], 12, 5)
  }
  // The breastplate is another box, open at the sides for the arms.
  const chest = [
    [1034, 6, -20, 172, 172],
    [1040, 6, -20, 180, 179],
    [1190, 8, -24, 184, 186],
    [1330, 12, -26, 172, 188],
    [1402, 14, -26, 134, 176],
  ]
  shell(g, 4, chest, 48, 0.42)
  for (const j of [0, 4]) g.cord(6, 4, arc(48, (t) => ring(chest[j], t * turn, 0.42, 1)))
  // Corrugated edge at the bottom.
  g.cord(5, 3, arc(48, (t) => ring([1046, 6, -20, 180, 179], t * turn, 0.42, 3)))
  const plate = (a, h, out = 0) => {
    return [10 + a, h, mix(-200, -215, Math.min(1, (h - 1040) / 290)) - out]
  }
  // A paper shield with a star, coloured in and taped on.
  const crest = [
    [-62, 1318],
    [62, 1318],
    [62, 1232],
    [38, 1184],
    [0, 1158],
    [-38, 1184],
    [-62, 1232],
  ]
  g.polygon(18, crest, (a, h) => plate(a, h, 5))
  g.cord(3, 5, [...crest, crest[0], crest[1]].map(([a, h]) => plate(a, h, 6)))
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 17 : 41,
      a = (i / 10) * turn
    return [Math.sin(a) * r, 1246 + Math.cos(a) * r]
  })
  g.polygon(3, star, (a, h) => plate(a, h, 9))
  for (const s of sides) {
    const strap = (a, h, out) => plate(s * 78 + a * 0.8 + (h - 1326) * 0.4 * s, h, out)
    tab(g, 11, strap, 0, 1326, 62, 26, 6, 2)
    g.stud(7, plate(s * 118, 1078, 3), [0, 0, -1], 8, 3, 10)
    // Shoulder straps of packing tape join the front and back.
    const path = [
      [12 + s * 84, 1392, -196],
      [12 + s * 100, 1450, -150],
      [11 + s * 106, 1484, -60],
      [10 + s * 102, 1462, 40],
      [10 + s * 86, 1392, 146],
    ]
    for (let k = -2; k <= 2; k++) piping(g, 11, 8, path.map(([a, b, c]) => [a + k * 9, b - Math.abs(k) * 1.5, c]), 20)
  }
  // Half boxes on the shins, tied on with string.
  for (const name of ['Left', 'Right']) {
    const leg = part(name + 'Leg')
    const map = frame(bones[name + 'Leg'], bones[name + 'Foot'])
    const guard = (u, t, out = 0) => {
      const a = mix(-1.9, 1.9, u)
      const bend = (q) => Math.sign(q) * Math.abs(q) ** 0.4
      const r = mix(80, 68, t) + out
      return map(mix(0.02, 0.8, t), bend(Math.sin(a)) * r * 0.95, bend(Math.cos(a)) * r)
    }
    leg.grid(4, 20, 4, (u, v) => guard(u, v))
    for (const t of [0, 1]) leg.cord(6, 3.4, arc(20, (u) => guard(u, t)))
    for (const t of [0.28, 0.72]) leg.cord(18, 3, arc(20, (u) => guard(u, t, 3)))
  }
}
