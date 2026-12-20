import { arc, band, frame, mix, point, sides, turn } from './street-tailor.js'
import { piping, tab } from './costume.js'

const onyx = 0,
  felt = 1,
  silk = 2,
  deep = 3,
  chalk = 5,
  leather = 7
const steel = 8,
  gilt = 9,
  lens = 10,
  enamel = 11,
  cord = 12,
  accent = 13

export function businessTones({ pants, shirt, trim }, kit) {
  const defaults = kit.suit === 'Standard'
  return [
    0x121418,
    defaults ? 0x142837 : pants,
    defaults ? 0x932638 : shirt,
    0x2c1425,
    0xc34f32,
    0xfff2da,
    0x85482c,
    0x422916,
    0xdee5eb,
    0xf1bc5c,
    0x5a829b,
    0x126275,
    defaults ? 0x7f2332 : shirt,
    defaults ? 0xf4c580 : trim,
  ]
}

// A pinched crown, rolled brim and a recessed centre. The brim is narrow
// over the brow so it frames the face at a distance.
function hat(g) {
  const map = (a, y, rx, rz, d = 0) => {
    const x = Math.sin(a) * (rx + d)
    const z = -Math.cos(a) * (rz + d)
    return [44 + x, 1684 + y + 0.055 * z - 0.043 * x, -99 + z]
  }
  const brim = (u, v, d = 0) => {
    const a = u * turn
    const curl = 13 * Math.cos(2 * a - Math.PI) * v * v
    return map(a, 5 + v * 4 + d + curl, mix(92, 159, v), mix(102, 177, v))
  }
  g.grid(felt, 44, 5, (u, v) => brim(u, v), true)
  g.grid(onyx, 44, 2, (u, v) => brim(u, v, -4), true)
  g.cord(
    onyx,
    3.5,
    arc(44, (u) => brim(u, 1, -2)),
  )
  const rows = [
    [-8, 108, 121],
    [18, 107, 120],
    [62, 103, 117],
    [99, 97, 111],
    [120, 88, 107],
    [125, 82, 103],
    [120, 76, 98],
    [106, 66, 86],
    [99, 39, 59],
    [101, 0, 0],
  ]
  g.grid(
    felt,
    44,
    rows.length - 1,
    (u, v, i, j) => {
      const a = turn * u
      const [h, x, z] = rows[j]
      const pinch =
        Math.max(0, Math.sin(u * Math.PI * 2) ** 2 * Math.cos(a)) * Math.sin(Math.PI * v) * 67
      return map(a, h - 11 * Math.sin(a) ** 2 * v, x - pinch, z - 0.3 * pinch)
    },
    true,
  )
  const sash = (u, v, d = 0) => map(u * turn, 15 + 34 * v, 110 - 3 * v, 124 - 2 * v, d)
  g.grid(onyx, 44, 3, (u, v) => sash(u, v), true)
  g.grid(silk, 44, 2, (u, v) => sash(u, 0.13 + 0.55 * v, 1.8), true)
  for (const v of [0.14, 0.7])
    g.cord(
      accent,
      1.6,
      arc(44, (u) => sash(u, v, 2)),
      4,
    )
  for (let j = 0; j < 3; j++)
    g.cord(gilt, 2.8, [sash(0.13 + j * 0.012, 0.24, 4), sash(0.148 + j * 0.012, 0.87, 4)], 5)
}

// The steel wire follows the curve of the brow. The lighter frame remains
// open, preserving the eyes beneath the swept hair.
function glasses(g, female) {
  const x = female ? 30 : 50,
    y = female ? 1633 : 1623
  const place = (w, h, d = 0) => [x + w, y + h, -206 + 0.0045 * w * w - d]
  const tone = female ? deep : gilt
  for (const s of sides) {
    const rim = arc(24, (t) => {
      const a = t * turn
      const v = Math.sin(a),
        u = Math.cos(a)
      const half = female ? 29 : 32
      const width = (female ? 36 : 38) + half * Math.sign(u) * Math.abs(u) ** 0.75
      const h = (female ? 21 : 24) * Math.sign(v) * Math.abs(v) ** 0.76 + (female ? 6 : 1) * u
      const wing = female ? Math.max(0, v * u) * 12 : 0
      return place(s * (width + wing), h + wing, 0)
    })
    if (!female)
      g.grid(
        lens,
        24,
        4,
        (u, v, i) => {
          const [w, h, z] = point(place(38 * s, 0), rim[i], v)
          return [w, h, z - 3 * (1 - v * v)]
        },
        true,
      )
    g.cord(tone, female ? 3 : 2.8, rim)
    g.cord(female ? gilt : onyx, female ? 2 : 4, rim.slice(1, 12), 5)
    const joint = place(s * (female ? 65 : 70), 2)
    g.ball(gilt, joint, 5, 4, 5, 8, 4)
    piping(
      g,
      tone,
      3,
      [
        joint,
        place(s * 76, 2, -9),
        [x + 82 * s, y, -131],
        [x + 83 * s, y - 3, -94],
        [x + 80 * s, y - 17, -72],
      ],
      9,
    )
    if (female) {
      const ear = [x + 72 * s, 1576, -84 + 16 * s]
      g.ball(gilt, ear, 7, 7, 6, 8, 5)
      g.cord(gilt, 2.3, [ear, [ear[0] + s * 3, 1558, ear[2] - 3]])
      g.ball(chalk, [ear[0] + s * 3, 1550, ear[2] - 3], 7, 10, 7, 10, 5)
    }
  }
  piping(g, tone, 2.8, [place(-9, 4), place(0, 8, 1), place(9, 4)], 6)
  if (!female) g.cord(gilt, 2.2, [place(-20, 23), place(20, 23)])
}

function tie(g) {
  const face = (x, h, d = 0) => [17 + x, h, -181 + x * 0.09 - d]
  tab(g, gilt, face, 0, 1304, 48, 9, 0, 2)
  for (let i = -1; i < 2; i++)
    g.cord(onyx, 1, [face(-13 + 4 * i, 1301, 4), face(-9 + 4 * i, 1307, 4)], 4)
  // A short double chain reaches the waistcoat pocket. Curve in front
  // of the tail of the tie, then follow the jacket back toward the hip.
  const anchor = [3, 1176, -164]
  for (let j = 0; j < 2; j++) {
    const strand = arc(26, (t) => [
      mix(anchor[0], 84, t),
      anchor[1] - 44 * t - (47 + 18 * j) * Math.sin(t * Math.PI),
      anchor[2] - 19 * t * t,
    ])
    g.cord(gilt, 1.8, strand, 5)
    for (let i = 1; i < 25; i += 2) g.ball(gilt, strand[i], 2.5, 2.5, 2.5, 6, 3)
  }
  g.stud(gilt, [3, 1176, -149], [0, 0, -1], 8, 16)
  g.stud(gilt, [84, 1132, -160], [0, 0, -1], 8, 25)
}

function scarf(g) {
  const collar = (u, v, d = 0) => {
    const a = (u - 0.5) * 2.75
    const folds = 3 * Math.sin(v * turn) + 4 * Math.sin(a * 2 + v)
    return [
      9 + Math.sin(a) * (86 + d + folds),
      1413 + v * 46 + 8 * Math.sin(a) + 23 * (1 - Math.cos(a)),
      -111 - (61 + d + folds) * Math.cos(a) + 12 * Math.sin(a) + 9 * v,
    ]
  }
  g.grid(silk, 26, 8, (u, v) => collar(u, v))
  for (const v of [0.02, 0.14, 0.93])
    g.cord(
      v === 0.14 ? gilt : chalk,
      1.8,
      arc(36, (u) => collar(u, v, 1.6)),
      4,
    )
  for (const s of sides) {
    const end = s > 0 ? 145 : 111
    const place = (u, v, d = 0) => {
      const shift = u - 0.5
      const w = (23 + 34 * v) * shift
      const h = v * (end + 27 * shift * s)
      const ridge = Math.sin(turn * u) * 3 + 5 * Math.sin(Math.PI * v)
      return [
        -20 + s * h * 0.455 + w,
        1420 - h,
        -178 - 48 * Math.min(1, h / 115) + 0.12 * w + ridge - d,
      ]
    }
    g.grid(s > 0 ? silk : cord, 10, 14, (u, v) => place(u, v))
    for (const v of [0.76, 0.86, 0.975])
      g.cord(
        v === 0.86 ? chalk : gilt,
        2.3,
        arc(14, (u) => place(u, v, 1)),
        4,
      )
  }
  g.ball(cord, [-19, 1421, -170], 25, 24, 23)
  g.cord(
    gilt,
    3,
    arc(13, (t) => [
      -19 + 23 * Math.sin(t * turn),
      1420 - 7 * Math.sin(t * turn),
      -170 + 25 * Math.cos(t * turn),
    ]),
  )
  g.ball(gilt, [-19, 1420, -192], 10, 10, 5, 10, 5)
  g.ball(enamel, [-19, 1420, -195], 6, 6, 5, 8, 5)
}

function pin(g, female) {
  const [x, y, z] = female ? [-89, 1389, -161] : [98, 1394, -124]
  const place = (u, v, d = 0) => [x + u, y + v, z + u * (female ? -0.26 : 0.32) + 0.37 * v - d]
  g.stud(onyx, place(0, 0, -9), [0, 0, -1], 11, 9)
  tab(g, gilt, place, 0, 0, 27, 25, 0.4, 7)
  tab(g, enamel, place, 0, 0, 21, 19, 4, 5)
  for (let i = -1; i <= 1; i++)
    g.cord(gilt, 1.5, [place(i * 4 - 2, -4, 8), place(i * 4 + 2, 4, 8)], 4)
}

function watch(part, bones, female) {
  const g = part('RightForeArm')
  const elbow = bones.RightForeArm
  const hand = elbow.map((v, i) => v + (female ? [-145, 131, -277] : [-150, 154, -242])[i])
  const map = frame(elbow, hand)
  const radius = female ? 45 : 51
  band(g, map, chalk, 0.59, 0.717, radius + 2, radius - 2)
  band(g, map, leather, 0.622, 0.694, radius + 3, radius + 2)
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
  g.cord(chalk, 1.4, [face(-6, 4, 16), face(0, 0, 16), face(9, 7, 16)], 5)
}

export function businessDetails(part, bones, female) {
  const g = part()
  if (female) scarf(g)
  else {
    hat(g)
    tie(g)
  }
  glasses(g, female)
  pin(g, female)
  watch(part, bones, female)
}
