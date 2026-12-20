import * as T from './three.js'

// A single metal/cloth palette drives the shells, jacket, glove gussets and
// set dressing. The unpainted look uses the rig's own baked textures.
export const dyes = {
  //             dark       shell     trim      glass
  Standard: [0x29353c, 0x667375, 0xe49248, 0x7ec8d8],
  Marine: [0x103644, 0x238992, 0xf2833b, 0x6bf2f6],
  Glacier: [0x32516a, 0xc3dbe4, 0x2998be, 0x72c6ff],
  Canyon: [0x5e3124, 0xc16638, 0xffcd81, 0xff8249],
  Violet: [0x352743, 0x7d5ea5, 0xfab6dc, 0xf769a1],
  Forest: [0x243832, 0x728651, 0xd7c359, 0xd0f287],
  Graphite: [0x1d242d, 0x485362, 0xd0d8d8, 0xff4154],
  Rally: [0x421d29, 0xc1393f, 0xf2d796, 0xffac41],
  Abyss: [0x162839, 0x375579, 0x26d9b7, 0x34ffda],
}

// Millimetres in the rig's unposed torso space. One indexed draw per module,
// including trim, hoses, hinges and lenses. Geometry is shared across players.
const seal = 0,
  deep = 1,
  shell = 2,
  trim = 3,
  ivory = 4,
  steel = 5,
  glass = 6,
  web = 7
const sides = [-1, 1]
const half = Math.PI / 2

function builder() {
  const positions = [],
    normals = [],
    finishes = [],
    indices = []
  function add(g, tone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    if (rz) g.rotateZ(rz)
    const start = positions.length / 3
    const p = g.attributes.position,
      n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z)
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      finishes.push(tone)
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i++)
      indices.push(start + (g.index ? g.index.getX(i) : i))
  }
  function box(tone, x, y, z, w, h, d, ...angles) {
    add(new T.BoxGeometry(w, h, d), tone, x, y, z, ...angles)
  }
  function oval(tone, x, y, z, w, h, d, ...angles) {
    add(new T.SphereGeometry(1, 22, 14).scale(w, h, d), tone, x, y, z, ...angles)
  }
  function disk(tone, x, y, z, r, thick, yaw = 0, ratio = 1, segments = 20) {
    add(new T.CylinderGeometry(r, r, thick, segments).scale(1, 1, ratio), tone, x, y, z, -half, yaw)
  }
  function ellipse(tone, x, y, z, w, d, h, slope = 1, pitch = 0) {
    add(new T.CylinderGeometry(w * slope, w, h, 24).scale(1, 1, d / w), tone, x, y, z, pitch)
  }
  function cord(tone, r, path) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(curve, Math.max(8, path.length * 3), r, 7), tone)
  }
  function strap(tone, width, radius, x, yz) {
    const curve = new T.CatmullRomCurve3(yz.map(([y, z]) => new T.Vector3(0, y, z)))
    const body = new T.TubeGeometry(curve, yz.length * 3, radius, 10)
    add(body.scale(width / (radius * 2), 1, 1), tone, x)
  }
  function cap(tone, x, y, z, w, h, d) {
    add(new T.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, half).scale(w, h, d), tone, x, y, z)
  }
  // Convex folded plate. Its chamfer is part of the silhouette.
  function plate(tone, x, y, z, w, h, d, chamfer, ...angles) {
    const a = w / 2,
      b = h / 2,
      c = Math.min(chamfer, a * 0.94, b * 0.94)
    const shape = new T.Shape(
      [
        [-a, b - c],
        [-a + c, b],
        [a - c, b],
        [a, b - c],
        [a, -b + c],
        [a - c, -b],
        [-a + c, -b],
        [-a, -b + c],
      ].map(([u, v]) => new T.Vector2(u, v)),
    )
    const bevel = Math.min(1.8, d / 4, c / 3)
    const depth = d - bevel * 2
    add(
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelSegments: 1,
        bevelSize: bevel,
        bevelThickness: bevel,
      }).translate(0, 0, -depth / 2),
      tone,
      x,
      y,
      z,
      ...angles,
    )
  }
  // Symmetric swept surface. Profile rows specify height, half width, front
  // depth and how far the sides recede. The glass bends around the cheeks.
  function wrap(tone, rows, sections = 20) {
    const points = [],
      triangles = []
    for (let r = 0; r < rows.length; r++) {
      const [y, w, z, depth, rise = 0] = rows[r]
      for (let i = 0; i <= sections; i++) {
        const u = (2 * i) / sections - 1
        points.push(w * u, y + rise * u * u, z + depth * u * u)
        if (r && i) {
          const q = points.length / 3 - 1
          triangles.push(q - sections - 2, q - 1, q, q - sections - 2, q, q - sections - 1)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    add(g, tone)
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    g.setAttribute('dye', new T.Uint8BufferAttribute(finishes, 1))
    g.setIndex(indices)
    g.scale(0.001, 0.001, 0.001)
    return g
  }
  return { box, oval, disk, ellipse, cord, plate, wrap, strap, cap, finish }
}

// Removable headgear is centered on the shared visible face, at the same
// height used by headCenter. The radio headset leaves the face exposed.
function headset({ disk, box, cord }, width, z, mic = false) {
  for (const s of sides) {
    const ear = (c, dx, r, d, ratio) => disk(c, (width + dx) * s, 1642, z, r, d, -s * half, ratio)
    ear(seal, 0, 43, 27, 1.23)
    ear(shell, 12, 40, 15, 1.15)
    ear(deep, 22, 31, 6, 1.15)
    for (let i = -1; i <= 1; i++)
      box(i ? seal : trim, s * (width + 26), 1641 + i * 10, z, 3, 5, i ? 30 : 39)
    for (const offset of [-23, 23]) {
      box(steel, s * (width + 13), 1680, z + offset, 6, 46, 5)
      disk(steel, s * (width + 20), 1660, z + offset, 4, 4, -s * half, 1, 8)
    }
  }
  if (mic) {
    cord(seal, 4, [
      [-width - 21, 1620, z],
      [-width - 16, 1592, -158],
      [-75, 1576, -210],
      [-33, 1577, -236],
    ])
    box(seal, -23, 1577, -236, 26, 16, 13, 0, 0.24)
    box(trim, -31, 1577, -239, 5, 16.5, 14, 0, 0.24)
  }
}
function helmet(g, type, flint) {
  const { box, oval, disk, ellipse, cord, plate, wrap } = g
  if (type === 'Comms') {
    const width = flint ? 95 : 108
    headset(g, width, -92, true)
    const h = flint ? 25 : 17
    for (const d of [-6, 6])
      cord(web, 9, [
        [-width - 11, 1675, -86 + d],
        [-91, 1752, -85 + d],
        [-45, 1782, -86 + d],
        [0, 1788, -89 + d],
        [46, 1782, -88 + d],
        [92, 1750, -85 + d],
        [width + 11, 1675, -86 + d],
      ])
    wrap(seal, [
      [1605 + h, 75, -224, 64, 8],
      [1627 + h, 96, -230, 89, 10],
      [1651 + h, 96, -224, 89, -4],
    ])
    wrap(glass, [
      [1610 + h, 71, -227, 59, 8],
      [1626 + h, 92, -234, 83, 9],
      [1645 + h, 93, -229, 83, -3],
    ])
    for (const s of sides) {
      box(trim, 94 * s, 1638 + h, -142, 8, 10, 22, 0, s * 0.46)
      box(seal, 98 * s, 1638 + h, -118, 11, 11, 39)
    }
    return
  }

  // The soft gasket seats each shell against the original collar.
  oval(web, 0, 1543, -92, 90, 78, 99)
  ellipse(web, 0, 1517, -80, 105, 119, 54, 0.93, -0.08)
  ellipse(seal, 0, 1528, -80, 107, 122, 7, 0.97, -0.08)
  ellipse(deep, 0, 1504, -80, 109, 121, 16, 0.96, -0.08)

  if (type === 'Diver') {
    oval(shell, 0, 1653, -95, 136, 155, 156)
    ellipse(seal, 0, 1538, -94, 117, 132, 21, 1.02)
    ellipse(trim, 0, 1548, -94, 124, 137, 9)
    for (const [tone, r, z, d] of [
      [deep, 112, -211, 65],
      [steel, 108, -240, 14],
      [trim, 103, -248, 10],
      [seal, 96, -255, 11],
      [shell, 91, -262, 10],
      [seal, 85, -268, 4],
    ])
      disk(tone, 0, 1658, z, r, d, 0, 1, 32)
    oval(glass, 0, 1658, -266, 81, 81, 24)
    for (let i = 0; i < 12; i++) {
      const angle = ((i + 0.5) * Math.PI) / 6
      disk(steel, 100 * Math.sin(angle), 1658 + 100 * Math.cos(angle), -254, 4, 5, 0, 1, 6)
    }
    for (const s of sides) {
      for (const [tone, r, x, h] of [
        [deep, 57, 121, 26],
        [steel, 47, 136, 12],
        [seal, 39, 145, 10],
        [trim, 20, 151, 7],
      ])
        disk(tone, s * x, 1653, -91, r, h, -s * half)
      for (let i = -2; i <= 2; i++)
        box(seal, 155 * s, 1653 + i * 6, -91, 4, 3, 23 - Math.abs(i) * 4)
      cord(steel, 5, [
        [s * 40, 1795, -95],
        [s * 45, 1792, -152],
        [s * 44, 1767, -193],
        [s * 39, 1756, -228],
      ])
      cord(seal, 13, [
        [94 * s, 1591, -204],
        [122 * s, 1547, -215],
        [137 * s, 1483, -167],
        [156 * s, 1432, -70],
      ])
      disk(trim, s * 94, 1577, -200, 22, 23, -s * 0.45)
    }
    plate(deep, 0, 1656, 54, 95, 74, 21, 11)
    for (let k = -1; k <= 1; k++) box(steel, 0, 1658 + 11 * k, 66, 63, 5, 5)
    return
  }
  if (type === 'Cowl') {
    // Dense hood folds, rain brim and an inset narrow mirror slit.
    oval(deep, 0, 1651, -64, 130, 164, 146)
    oval(seal, 0, 1641, -122, 110, 125, 97)
    ellipse(deep, 0, 1547, -83, 147, 154, 136, 0.84, -0.18)
    for (let k = 0; k < 4; k++)
      ellipse(
        k === 2 ? shell : deep,
        0,
        1494 + k * 27,
        -97,
        161 - k * 8,
        168 - k * 11,
        32,
        0.97,
        -0.2 + k * 0.017,
      )
    wrap(web, [
      [1621, 98, -248, 65, 5],
      [1672, 122, -235, 100, 1],
      [1706, 118, -216, 109, 0],
    ])
    wrap(glass, [
      [1641, 85, -253, 47, 10],
      [1662, 103, -251, 65, 9],
      [1672, 111, -247, 73, 2],
    ])
    wrap(shell, [
      [1682, 136, -277, 104, -19],
      [1720, 131, -241, 122],
      [1764, 111, -202, 108],
      [1803, 68, -124, 69],
      [1810, 8, -105, 0],
    ])
    wrap(trim, [
      [1683, 134, -279, 104, -19],
      [1691, 134, -272, 104, -18],
    ])
    wrap(deep, [
      [1516, 102, -219, 69, 18],
      [1581, 99, -244, 56, 8],
      [1625, 100, -256, 72, -8],
      [1642, 14, -251, 0],
    ])
    for (const s of sides) {
      cord(shell, 22, [
        [132 * s, 1510, -110],
        [115 * s, 1584, -144],
        [112 * s, 1650, -165],
        [107 * s, 1725, -142],
        [66 * s, 1786, -101],
      ])
      cord(trim, 3, [
        [134 * s, 1507, -131],
        [118 * s, 1572, -166],
        [114 * s, 1653, -187],
        [107 * s, 1704, -166],
      ])
      cord(deep, 4, [
        [63 * s, 1689, -254],
        [63 * s, 1722, -214],
        [57 * s, 1765, -173],
        [46 * s, 1794, -123],
      ])
      for (let k = 0; k < 3; k++)
        box(steel, s * (27 + k * 12), 1592, -245 + k * 5, 6, 19, 6, 0.03, -s * 0.47, -s * 0.31)
    }
    return
  }
  if (type === 'Fencer') {
    oval(seal, 0, 1654, -101, 120, 140, 136)
    oval(shell, 0, 1697, -68, 125, 113, 135)
    wrap(steel, [
      [1516, 34, -202, 22],
      [1568, 89, -245, 66],
      [1646, 114, -258, 103],
      [1723, 113, -234, 104],
      [1771, 66, -189, 33],
    ])
    wrap(seal, [
      [1523, 39, -217, 28],
      [1572, 85, -249, 61],
      [1646, 107, -264, 95],
      [1717, 105, -242, 92],
      [1764, 65, -202, 35],
    ])
    for (let i = -6; i <= 6; i++) {
      const u = Math.abs(i) / 6,
        side = Math.sign(i)
      cord(web, 2.4, [
        [side * 51 * u, 1543, -237 + u * u * 29],
        [i * 13, 1580, -255 + u * u * 56],
        [i * 16, 1644, -269 + u * u * 79],
        [i * 16, 1714, -248 + u * u * 78],
        [i * 10, 1758, -209 + u * u * 30],
      ])
    }
    for (let i = -5; i <= 5; i++) {
      const u = Math.abs(i) / 5,
        w = 99 - u * u * 32,
        z = -270 + u * u * 30 + i * 1.7
      wrap(
        deep,
        [
          [1639 + 18 * i, w, z, 76 - u * u * 37],
          [1643 + 18 * i, w, z + 0.5, 76 - u * u * 37],
        ],
        12,
      )
    }
    wrap(glass, [
      [1627, 78, -273, 52, 30],
      [1657, 99, -267, 81, 26],
      [1665, 98, -264, 80, 27],
    ])
    wrap(trim, [
      [1649, 98, -272, 85, 26],
      [1654, 99, -271, 85, 26],
    ])
    headset(g, 112, -77)
    for (const s of sides) {
      plate(shell, s * 95, 1577, -156, 53, 131, 47, 15, -0.35, -s * 0.6, -s * 0.46)
      box(trim, s * 99, 1573, -180, 6, 72, 8, -0.33, -s * 0.68, -s * 0.42)
    }
    return
  }
  oval(deep, 0, 1655, -98, 108, 140, 128)
  g.cap(shell, 0, 1703, -95, 124, 106, 149)
  ellipse(seal, 0, 1699, -96, 126, 152, 18, 1, 0.06)
  ellipse(trim, 0, 1708, -96, 128, 153, 6, 1, 0.06)
  headset(g, 111, -87)
  if (type === 'Pilot') {
    wrap(seal, [
      [1593, 91, -230, 69, 17],
      [1634, 118, -248, 107, 5],
      [1694, 119, -255, 130],
      [1712, 97, -248, 77],
    ])
    wrap(glass, [
      [1604, 87, -238, 64, 17],
      [1637, 112, -258, 94, 4],
      [1689, 115, -264, 114],
      [1703, 96, -257, 79],
    ])
    wrap(trim, [
      [1702, 100, -257, 87],
      [1711, 100, -250, 87],
    ])
    for (const s of sides) {
      cord(ivory, 6, [
        [s * 31, 1704, -242],
        [s * 31, 1762, -216],
        [s * 29, 1804, -109],
        [s * 29, 1790, -19],
        [s * 29, 1745, 42],
      ])
      plate(steel, s * 65, 1582, -197, 47, 70, 37, 9, -0.37, -s * 0.71, -s * 0.47)
    }
    plate(seal, 0, 1577, -226, 98, 83, 69, 22, -0.22)
    plate(shell, 0, 1584, -252, 73, 76, 39, 16, -0.2)
    for (let i = -1; i < 2; i++) box(seal, 0, 1585 + i * 10, -273 + i * 2, 47, 4, 5, -0.2)
    disk(steel, -17, 1556, -253, 21, 33)
    cord(web, 14, [
      [-17, 1556, -268],
      [-27, 1525, -289],
      [-81, 1480, -274],
      [-110, 1455, -228],
      [-98, 1405, -183],
    ])
    for (let j = 0; j < 5; j++) disk(trim, -14 - j * 2, 1554 - j * 3, -263 - j * 5, 16, 2, 0.3)
  } else {
    // Paired optics with independent lens cups and a vented cheek guard.
    plate(seal, 0, 1696, -236, 68, 69, 30, 8)
    plate(steel, 0, 1689, -250, 41, 67, 14, 9)
    plate(deep, 0, 1659, -239, 181, 52, 34, 8)
    for (const s of sides) {
      for (const [c, z, r, d] of [
        [seal, -234, 45, 43],
        [shell, -260, 42, 25],
        [web, -276, 41, 10],
        [trim, -280, 37, 7],
        [seal, -286, 34, 8],
        [glass, -289, 28, 5],
      ])
        disk(c, s * 56, 1652, z, r, d)
      oval(glass, s * 56, 1652, -290, 27, 27, 6)
      plate(trim, s * 57, 1727, -226, 17, 14, 8, 3, 0.14, -s * 0.39)
      for (let j = 0; j < 4; j++)
        box(seal, s * (32 + j * 11), 1580, -225 + j * 5, 5, 23, 8, -0.15, -s * 0.4, s * 0.4)
    }
    wrap(web, [
      [1527, 42, -194, 3],
      [1578, 87, -229, 51],
      [1618, 101, -233, 67, -13],
      [1637, 18, -235, 2],
    ])
    plate(steel, 0, 1576, -229, 19, 44, 8, 4, -0.17)
  }
}

function carrier(g, type, flint) {
  const { box, oval, disk, ellipse, plate, cord } = g
  const back = flint ? 299 : 215
  const front = flint ? -191 : -234
  const center = flint ? -56 : 10
  // The two bases have different pack depths and staggered shoulders.
  for (const s of sides) {
    const x = s * 132
    const path = [
      [1178, front + 44],
      [1230, front + 21],
      [1324, -188 + s * 24],
      [1400, -176 + s * 28],
      [1475, -111 + s * 42],
      [1488, -51 + s * 48],
      [1487, 22 + s * 42],
      [1400, back - 77],
      [1240, back - 50],
      [1205, back - 98],
    ]
    g.strap(web, 72, 17, x, path)
    g.strap(type === 'Rescue' ? trim : deep, 51, 20, x, path)
    for (const side of sides) g.strap(steel, 2, 15, x + side * 23, path)
    plate(steel, x, 1399, -192 + s * 28, 75, 37, 25, 7, -0.37)
    plate(seal, x, 1399, -204 + s * 28, 49, 17, 8, 4, -0.37)
    box(trim, x, 1399, -209 + s * 28, 12, 12, 6, -0.37)
  }

  if (type === 'Rescue') {
    for (const s of sides) {
      oval(trim, 103 * s, 1242, front + 26, 80, 198, 78, 0.08, -s * 0.25, -s * 0.08)
      plate(deep, s * 108, 1191, front - 37, 101, 116, 32, 16, 0.11, -s * 0.32)
      plate(shell, s * 108, 1202, front - 52, 90, 77, 19, 12, 0.11, -s * 0.32)
      // Reflective tape follows the rounded air cell instead of extruding
      // as a pair of floating bars above the fabric.
      for (let i = 0; i < 2; i++)
        box(
          ivory,
          s * 98,
          1311 + i * 28,
          front - 40 + i * 6,
          71,
          13,
          10,
          -0.34,
          -s * 0.21,
          s * 0.04,
        )
      plate(web, s * 98, 1097, front - 18, 111, 42, 27, 7, -0.4, -s * 0.17)
      // Valved bailout bottle with a separate steel base.
      const x = center + s * 77
      for (const [y, r, h, tone] of [
        [1286, 50, 267, shell],
        [1148, 54, 22, deep],
        [1201, 53, 29, web],
        [1350, 53, 29, web],
        [1368, 52, 8, ivory],
        [1380, 52, 8, ivory],
        [1452, 28, 31, steel],
        [1474, 32, 14, trim],
      ])
        ellipse(tone, x, y, back + 29, r, r, h)
      oval(shell, x, 1418, back + 29, 50, 30, 50)
      cord(seal, 7, [
        [x, 1465, back + 27],
        [x + s * 45, 1507, back - 4],
        [x + s * 78, 1492, 128],
        [x + s * 57, 1423, 67],
      ])
    }
    plate(web, 0, 1151, front - 15, 115, 44, 21, 7)
    plate(steel, 0, 1151, front - 26, 46, 45, 11, 7)
    plate(seal, 0, 1151, front - 32, 23, 21, 8, 5)
  } else if (type === 'Signal') {
    // Broad chest and lumbar panels anchor the radio to both straps.
    plate(web, 0, 1242, front + 16, 306, 121, 32, 16)
    plate(deep, center, 1273, back - 55, 285, 178, 58, 15)
    // A screen, two dials and a cable from the shoulder mic to the pack.
    plate(shell, 12, 1250, front + 12, 228, 207, 67, 18)
    plate(deep, 12, 1263, front - 28, 209, 132, 19, 16)
    plate(seal, -16, 1267, front - 39, 130, 97, 10, 7)
    plate(glass, -16, 1267, front - 45, 119, 81, 4, 4)
    for (let j = 0; j < 5; j++)
      box(ivory, -56 + j * 19, 1263, front - 49, 8, 23 + 14 * Math.sin(j * 2.4), 3)
    for (let j = -1; j <= 1; j++) {
      disk(j ? steel : trim, 83, 1260 + 34 * j, front - 41, 13, 19, 0, 1, 12)
      box(seal, 83, 1260 + 34 * j, front - 51, 13, 3, 2, 0, 0, j * 0.71)
    }
    for (let i = -3; i <= 3; i++) box(steel, i * 22 + 9, 1174, front - 23, 13, 19, 7)
    plate(web, -145, 1321, -211, 71, 109, 45, 6, -0.12, 0.4, 0.15)
    for (let i = 0; i < 5; i++) box(seal, -145, 1311 + i * 9, -234, 51, 5, 13, -0.12, 0.4, 0.15)
    box(trim, -145, 1289, -228, 35, 11, 9, -0.12, 0.4, 0.15)
    cord(seal, 6, [
      [-128, 1285, -208],
      [-160, 1210, -222],
      [5, 1131, front - 60],
      [64, 1157, front - 20],
    ])
    plate(deep, center, 1288, back, 218, 255, 102, 22)
    plate(shell, center, 1279, back + 54, 205, 202, 29, 13)
    for (let j = -4; j <= 4; j++) box(seal, center, 1271 + j * 16, back + 70, 157, 8, 7)
    for (const s of sides) {
      const x = center + s * 72,
        y = s < 0 ? 128 : 63
      ellipse(steel, x, 1431, back, 17, 16, 47)
      ellipse(seal, x, 1440 + y, back, 7, 7, 2 * y, 0.69)
      ellipse(trim, x, 1441 + y * 2, back, 8, 8, 16)
    }
  } else if (type === 'Plates') {
    plate(seal, 0, 1250, front + 38, 319, 292, 105, 36, -0.11)
    for (const s of sides) {
      // Sloped pauldrons wrap down around the shoulder rather than moving
      // with the elbow, so the pivot stays clear during a reload.
      const d = s < 0 ? -106 : 6
      for (const [x, y, w, h, len, c] of [
        [202, 1412, 125, 151, 208, deep],
        [210, 1434, 121, 134, 216, shell],
        [245, 1403, 82, 106, 188, steel],
        [255, 1386, 75, 105, 191, deep],
        [266, 1359, 59, 83, 178, trim],
        [266, 1336, 56, 81, 162, seal],
      ])
        plate(c, s * x, y, d, w, h, len, 25, 0, -0.16, -s * 0.33)
      for (let j = -1; j <= 1; j++) disk(steel, s * 281, 1403, d + j * 48, 6, 15, -s * half, 1, 8)
      plate(shell, 80 * s, 1326, front - 17, 155, 152, 35, 33, -0.12, -s * 0.23, -s * 0.04)
      for (let j = 0; j < 2; j++)
        box(trim, 80 * s, 1322 - j * 19, front - 37, 113, 8, 7, -0.12, -s * 0.23, s * 0.23)
      plate(deep, s * 105, 1172, front - 9, 105, 119, 49, 15, 0.19, -s * 0.22)
    }
    for (let i = 0; i < 3; i++) {
      plate(
        i === 0 ? steel : shell,
        0,
        1107 + 55 * i,
        front - 25 - i * 4,
        147 + i * 24,
        46,
        25,
        14,
        -0.1,
      )
      plate(i === 2 ? trim : deep, center, 1152 + i * 92, back + 5, 217, 83, 66, 28, -0.03)
      for (const s of sides)
        box(seal, center + s * 55, 1152 + i * 92, back + 40, 76, 14, 6, 0, 0, s * 0.27)
    }
    plate(steel, center, 1276, back + 48, 46, 284, 24, 13)
    for (let i = -2; i <= 2; i++) box(deep, center, 1276 + i * 53, back + 60, 54, 26, 10)
  } else {
    // A flat cross strap joins both shoulder loops behind the sling.
    box(web, 0, 1214, front + 19, 295, 55, 24)
    box(seal, 0, 1214, front + 3, 259, 33, 12)
    box(web, center, 1260, back - 41, 305, 109, 48)
    // A climbing sling, capped rescue flares and a coiled rope.
    plate(web, -12, 1260, front + 1, 112, 422, 52, 19, -0.11, 0, 0.76)
    plate(deep, -10, 1260, front - 16, 91, 410, 24, 14, -0.11, 0, 0.76)
    for (let j = -2; j <= 2; j++) {
      const x = -8 - j * 48,
        y = 1243 + j * 50,
        z = front - 45 + j * 4
      plate(steel, x, y, z, 43, 119, 36, 13, -0.05, 0.13, 0.31)
      plate(j === -1 ? ivory : trim, x - 12, y + 39, z - 6, 45, 38, 39, 8, -0.05, 0.13, 0.31)
      plate(shell, x + 6, y - 21, z - 8, 53, 65, 41, 9, -0.05, 0.13, 0.31)
      box(seal, x + 4, y - 12, z - 29, 40, 7, 6, -0.05, 0.13, 0.31)
    }
    plate(deep, center, 1260, back, 191, 293, 53, 28)
    for (let i = 0; i < 4; i++) {
      const loop = Array.from({ length: 19 }, (_, j) => {
        const u = (j * Math.PI) / 9
        return [
          center + (65 + i * 10) * Math.sin(u),
          1260 + (86 + i * 13) * Math.cos(u),
          back + 31 + i * 2 + Math.sin(2 * u) * 5,
        ]
      })
      cord(trim, 6, loop)
    }
    plate(shell, center, 1359, back + 49, 49, 82, 28, 8)
    box(steel, center, 1359, back + 65, 19, 6, 7)
  }
}

// Pack brushed enamel, scratches, thread and stipple in one mipmapped
// field. The same physical scale is used for every attachment.
function equipmentSurface() {
  const size = 384
  const pixels = new Uint8Array(size * size * 4)
  let seed = 29904
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < size; y++) {
    const brush = random() * 68
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size)
      pixels[i] = random() * 255
      pixels[i + 1] = random() * 34 + brush + 76 + 39 * Math.sin((x + y) * Math.PI * 0.5)
      pixels[i + 3] =
        133 +
        32 * Math.sin(x * 0.14 + y * 0.2) +
        13 * Math.sin(y * 0.62 - x * 0.27) +
        44 * (random() - 0.5)
    }
  }
  for (let j = 0; j < 325; j++) {
    const x = random() * size,
      y = random() * size,
      d = random() * Math.PI
    const length = 2 + 34 * random() ** 2
    for (let i = 0; i < length; i++) {
      const xx = Math.floor(x + i * Math.cos(d) + size) % size
      const yy = Math.floor(y + i * Math.sin(d) + size) % size
      pixels[4 * (xx + yy * size) + 2] = (124 + random() * 130) * Math.sin((Math.PI * i) / length)
    }
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

let wear
const headCache = new Map(),
  vestCache = new Map()
// Grazing light keeps a dark suit from disappearing in the shade. Use the
// smooth normal, before the fabric grain, so moving edges don't sparkle. Stay
// inside the existing physical material and its depth, fog and smoke passes.
const rim = `
  {
    vec3 luminanceWeights=vec3(.2126,.7152,.0722);
    float night=0.;
    #ifdef USE_FOG
      night=1.-smoothstep(.22,.6,dot(fogColor,luminanceWeights));
    #endif
    float edge=1.-smoothstep(.09,.58+.13*night,abs(dot(normalize(vViewPosition),nonPerturbedNormal)));
    float fill=mix(.021,.057+night*.087,smoothstep(2.5,15.,length(vViewPosition)));
    float sheen=1.-smoothstep(.04,.44,dot(outgoingLight,luminanceWeights));
    float sky=.68+.32*smoothstep(-.62,.42,nonPerturbedNormal.y);
    outgoingLight+=vec3(.79,.9,1.)*edge*fill*sheen*sky;
  }
  #include <opaque_fragment>
`

export function rimLight(material) {
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey() + '-rim'
  material.customProgramCacheKey = () => key
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', rim)
  }
}

const finishes = new Map()
function material(suit) {
  if (finishes.has(suit)) return finishes.get(suit)
  const [low, main, accent, lens] = dyes[suit]
  const palette = [0x111921, low, main, accent, 0xe5e1d8, 0x818f96, lens, 0x283036].map(
    (n) => new T.Color(n),
  )
  const m = new T.MeshStandardMaterial({ name: 'Hardware · ' + suit, side: T.DoubleSide })
  m.customProgramCacheKey = () => 'field-gear-1'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.gearPalette = { value: palette }
    shader.uniforms.gearSurface = { value: (wear ??= equipmentSurface()) }
    const vary = 'varying vec3 plateDye, platePosition, plateNormal; varying float layer;\n'
    shader.vertexShader =
      vary +
      'attribute float dye; uniform vec3 gearPalette[8];\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        plateDye=gearPalette[int(dye)];
        platePosition=position;
        plateNormal=normal;
        layer=dye;
      `,
      )
    shader.fragmentShader =
      vary +
      'uniform sampler2D gearSurface;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        // Broad enamel reflections, sanded fasteners, raised fabric weave
        // and anti-aliased edge highlights on the mirrored lenses.
        float cloth=step(6.5,layer);
        float metal=1.-step(.5,abs(layer-5.));
        vec3 q=platePosition*4.2;
        vec3 w=pow(abs(plateNormal),vec3(5.));
        w/=max(.001,dot(w,vec3(1.)));
        vec4 grain=texture2D(gearSurface,q.zy)*w.x+texture2D(gearSurface,q.xz)*w.y+
          texture2D(gearSurface,q.xy)*w.z;
        float wear=grain.b*(1.-cloth)*.31;
        float grit=grain.r-.5;
        float twill=grain.g-.5;
        float fade=grain.a-.5;
        diffuseColor.rgb=plateDye*(.61+.24*grit+.30*fade+(.09+cloth*.61)*twill);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.46,.5),wear*.82);
        roughnessFactor=.48+cloth*.25-metal*.14+grit*.16+twill*.14-wear*.22;
        metalnessFactor=.21+.51*metal-cloth*.2;
        normal=normalize(normal+vec3(grit,twill+fade*.43,0.)*(.094+cloth*.13));
        if(abs(layer-2.)<.5 && abs(platePosition.x)>.064 && platePosition.y>1.70) {
          // Stencilled unit bars on the sides of the shell.
          vec2 badge=platePosition.zy-vec2(-.091,1.739);
          badge.x-=.38*badge.y;
          float ink=abs(fract(badge.x/.019)-.5);
          float cut=max(abs(badge.x)-.028,abs(badge.y)-.012);
          float stamp=(1.-smoothstep(0.,.001+fwidth(cut),cut))*smoothstep(.22,.32,ink);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.71,.58),stamp*(.89-.31*grit));
        }
        if(abs(layer-6.) < .45) {
          vec3 mirror=reflect(-normalize(vViewPosition),normal);
          float band=mirror.y+.28*mirror.x+.09*mirror.z;
          float line=1.-smoothstep(.003,.037+fwidth(band),abs(band-.23));
          vec3 reflection=mix(vec3(.007,.012,.019),plateDye,smoothstep(-.48,.34,band));
          reflection+=line*vec3(.54,.63,.74)+plateDye*.035;
          reflection+=vec3(.058,.078,.11)*(1.-smoothstep(.008,.032,abs(band+.26)));
          diffuseColor.rgb=reflection*.15;
          totalEmissiveRadiance+=reflection*.42;
          roughnessFactor=.17; metalnessFactor=.35;
        }
      `,
      )
  }
  rimLight(m)
  finishes.set(suit, m)
  return m
}

export function attachment(part, name, suit, flint) {
  if (name === 'Standard') return null
  const head = part === 'head',
    cache = head ? headCache : vestCache
  const key = name + (head && name !== 'Comms' ? '' : Number(flint))
  if (!cache.has(key)) {
    const g = builder()
    if (head) helmet(g, name, flint)
    else carrier(g, name, flint)
    cache.set(key, g.finish())
  }
  const mesh = new T.Mesh(cache.get(key), material(suit))
  mesh.name = (head ? 'Headgear · ' : 'Carrier · ') + name
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(head ? (flint ? 0.015 : 0.029) : 0, -0.916, 0)
  return mesh
}
